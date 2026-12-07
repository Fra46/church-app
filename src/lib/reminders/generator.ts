import { renderTemplate, type ReminderTemplateVars } from "./templates";
import { formatServiceDateTime } from "../schedule/rules";

export type AssignmentForReminder = {
  assignmentId: string;
  memberName: string;
  memberPhone: string;
  roleName: string;
  serviceName: string;
  serviceStartsAt: Date;
};

export type ReminderRuleForGeneration = {
  id: string;
  offsetMinutes: number;
  template: string;
};

export type GeneratedMessageJob = {
  assignmentId: string;
  reminderRuleId: string;
  scheduledFor: Date;
  messageBody: string;
  to: string;
};

export function generateReminderJobs(params: {
  assignments: AssignmentForReminder[];
  rules: ReminderRuleForGeneration[];
  timeZone?: string;
  now?: Date;
}): GeneratedMessageJob[] {
  const now = params.now ?? new Date();
  const timeZone = params.timeZone ?? "America/Bogota";
  const jobs: GeneratedMessageJob[] = [];

  for (const a of params.assignments) {
    const { fecha, hora } = formatServiceDateTime(a.serviceStartsAt, timeZone);
    const vars: ReminderTemplateVars = {
      nombre: a.memberName,
      rol: a.roleName,
      fecha,
      hora,
      servicio: a.serviceName,
    };

    for (const rule of params.rules) {
      const scheduledFor = new Date(a.serviceStartsAt.getTime() - rule.offsetMinutes * 60 * 1000);
      // Skip reminders that would be scheduled in the past relative to "now" (but keep if within 5 min grace)
      if (scheduledFor.getTime() < now.getTime() - 5 * 60 * 1000) continue;

      jobs.push({
        assignmentId: a.assignmentId,
        reminderRuleId: rule.id,
        scheduledFor,
        messageBody: renderTemplate(rule.template, vars),
        to: a.memberPhone,
      });
    }
  }

  return jobs;
}