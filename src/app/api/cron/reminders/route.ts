import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { generateReminderJobs } from "@/lib/reminders/generator";
import { getWhatsAppProvider } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // Optional protection for Vercel Cron
  const auth = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const until = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  // 1) Generate missing jobs for upcoming assignments
  const [assignments, rules] = await Promise.all([
    prisma.assignment.findMany({
      where: { service: { startsAt: { gte: now, lte: until } } },
      include: { member: true, role: true, service: { include: { serviceType: true } } },
    }),
    prisma.reminderRule.findMany({ where: { active: true } }),
  ]);

  const candidates = generateReminderJobs({
    assignments: assignments.map((a) => ({
      assignmentId: a.id,
      memberName: a.member.name,
      memberPhone: a.member.phone,
      roleName: a.role.name,
      serviceName: a.service.serviceType.name,
      serviceStartsAt: a.service.startsAt,
    })),
    rules: rules.map((r) => ({ id: r.id, offsetMinutes: r.offsetMinutes, template: r.template })),
    timeZone: "America/Bogota",
    now,
  });

  let created = 0;
  for (const job of candidates) {
    try {
      await prisma.messageJob.create({
        data: {
          assignmentId: job.assignmentId,
          reminderRuleId: job.reminderRuleId,
          scheduledFor: job.scheduledFor,
          messageBody: job.messageBody,
          status: "PENDING",
          channel: "whatsapp",
        },
      });
      created++;
    } catch {
      // duplicate
    }
  }

  // 2) Send due pending jobs
  const due = await prisma.messageJob.findMany({
    where: { status: "PENDING", scheduledFor: { lte: now } },
    include: { assignment: { include: { member: true } } },
    orderBy: [{ scheduledFor: "asc" }],
    take: 100,
  });

  const provider = getWhatsAppProvider();
  let sent = 0;
  let failed = 0;
  for (const job of due) {
    const res = await provider.sendText({ to: job.assignment.member.phone, body: job.messageBody });
    await prisma.messageJob.update({
      where: { id: job.id },
      data: {
        status: res.ok ? "SENT" : "FAILED",
        providerMessageId: res.providerMessageId ?? null,
        error: res.error ?? null,
        sentAt: res.ok ? new Date() : null,
      },
    });
    if (res.ok) sent++; else failed++;
  }

  return NextResponse.json({ ok: true, created, processed: due.length, sent, failed, provider: provider.name, at: now.toISOString() });
}