import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateReminderJobs } from "./generator";

describe("generateReminderJobs", () => {
  const assignment = {
    assignmentId: "a1",
    memberName: "Juan",
    memberPhone: "+573001112233",
    roleName: "Ujieres",
    serviceName: "Culto Dominical",
    serviceStartsAt: new Date("2026-03-01T14:00:00Z"), // 09:00 Bogota
  };
  const rule = { id: "r1", offsetMinutes: 1440, template: "Hola {nombre}, te toca {rol} el {fecha} a las {hora} ({servicio})." };

  it("creates a job scheduled 24h before", () => {
    const jobs = generateReminderJobs({
      assignments: [assignment],
      rules: [rule],
      now: new Date("2026-02-20T00:00:00Z"),
      timeZone: "America/Bogota",
    });
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].assignmentId, "a1");
    assert.equal(jobs[0].reminderRuleId, "r1");
    assert.equal(jobs[0].scheduledFor.toISOString(), "2026-02-28T14:00:00.000Z");
    assert.match(jobs[0].messageBody, /Hola Juan/);
    assert.match(jobs[0].messageBody, /Ujieres/);
    assert.match(jobs[0].messageBody, /Culto Dominical/);
  });

  it("skips jobs scheduled in the past", () => {
    const jobs = generateReminderJobs({
      assignments: [assignment],
      rules: [rule],
      now: new Date("2026-03-05T00:00:00Z"),
      timeZone: "America/Bogota",
    });
    assert.equal(jobs.length, 0);
  });
});
