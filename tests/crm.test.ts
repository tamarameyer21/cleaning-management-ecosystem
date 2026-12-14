import assert from "node:assert/strict";
import test from "node:test";
import {
  actionLabels,
  adminAlerts,
  assignedIds,
  completeVisit,
  activeEntryFor,
  clockIn,
  clockOut,
  comparableAverageSeconds,
  demoWorkspace,
  emptyWorkspace,
  groupId,
  normalizeWorkspace,
  plusDays,
  recurrenceDates,
  recurrenceDatesThrough,
  today,
  updateVisit,
  type Job,
} from "../src/data.ts";

test("legacy records migrate to separate properties without losing records or IDs", () => {
  const w = demoWorkspace();
  const legacy = {
    company: w.company,
    clients: w.clients,
    jobs: w.jobs.map(({ propertyId, memberIds, number, seriesId, ...job }) => job),
    team: w.team,
    invoices: w.invoices,
  };
  const migrated = normalizeWorkspace(legacy);
  assert.equal(migrated.clients.length, w.clients.length);
  assert.equal(migrated.jobs.length, w.jobs.length);
  assert.equal(migrated.properties.length, w.clients.length);
  assert.equal(migrated.jobs[0].id, w.jobs[0].id);
  assert.equal(
    migrated.properties.find((p) => p.id === migrated.jobs[0].propertyId)?.clientId,
    migrated.jobs[0].clientId,
  );
  assert.deepEqual(assignedIds(migrated.jobs[0]), [w.jobs[0].memberId]);
  assert.deepEqual(normalizeWorkspace(migrated), migrated);
});
test("multiple properties and multiple assigned cleaners survive normalization", () => {
  const w = demoWorkspace();
  w.jobs[0].memberIds = ["t1", "t2"];
  const migrated = normalizeWorkspace(w);
  assert.equal(migrated.properties.filter((p) => p.clientId === "c2").length, 2);
  assert.deepEqual(assignedIds(migrated.jobs[0]), ["t1", "t2"]);
  assert.equal(emptyWorkspace().properties.length, 0);
});
test("two cleaners keep separate timers and duplicate active clocks are prevented", () => {
  let workspace = demoWorkspace();
  const job = { ...workspace.jobs[0], memberIds: ["t1", "t2"], memberId: "t1" };
  workspace = { ...workspace, jobs: workspace.jobs.map((item) => item.id === job.id ? job : item) };
  const start = new Date("2026-01-02T09:00:00.000Z");
  workspace = clockIn(workspace, job.id, "t1", start);
  workspace = clockIn(workspace, job.id, "t2", new Date("2026-01-02T09:05:00.000Z"));
  const entryCount = workspace.timeEntries.length;
  workspace = clockIn(workspace, job.id, "t1", new Date("2026-01-02T09:10:00.000Z"));
  assert.equal(workspace.timeEntries.length, entryCount);
  assert.ok(activeEntryFor(workspace, "t1", job.id));
  assert.ok(activeEntryFor(workspace, "t2", job.id));
  workspace = clockOut(workspace, job.id, "t1", new Date("2026-01-02T11:00:00.000Z"));
  workspace = clockOut(workspace, job.id, "t2", new Date("2026-01-02T11:35:00.000Z"));
  assert.equal(activeEntryFor(workspace, "t1", job.id), undefined);
  assert.equal(workspace.timeEntries[0].clockOut, "2026-01-02T11:00:00.000Z");
  assert.equal(workspace.timeEntries[1].clockOut, "2026-01-02T11:35:00.000Z");
});
test("historical benchmarks use comparable completed timed jobs and report sample size", () => {
  let workspace = demoWorkspace();
  const comparable = workspace.jobs[0];
  const target = { ...workspace.jobs[6], type: comparable.type, duration: comparable.duration };
  workspace = {
    ...workspace,
    jobs: workspace.jobs.map((job) =>
      job.id === comparable.id
        ? { ...job, status: "Completed" }
        : job.id === target.id
          ? target
          : job,
    ),
    timeEntries: [
      {
        id: "time-1",
        jobId: comparable.id,
        memberId: comparable.memberId,
        clockIn: "2026-01-02T09:00:00.000Z",
        clockOut: "2026-01-02T11:30:00.000Z",
        adjustments: [],
      },
    ],
  };
  assert.deepEqual(comparableAverageSeconds(workspace, target), {
    seconds: 9000,
    sampleSize: 1,
  });
});
test("role-preview and pipeline records survive workspace normalization", () => {
  const w = demoWorkspace();
  const normalized = normalizeWorkspace({
    ...w,
    messages: [
      {
        id: "m1",
        threadType: "visit",
        threadId: "j1",
        sender: "Admin",
        body: "On the way",
        createdAt: new Date(0).toISOString(),
      },
    ],
  });
  assert.equal(normalized.requests.length, 2);
  assert.equal(normalized.tasks.length, 1);
  assert.equal(normalized.talent.length, 2);
  assert.equal(normalized.messages[0].body, "On the way");
  const blank = normalizeWorkspace({
    company: "Blank",
    clients: [],
    jobs: [],
    team: [],
    invoices: [],
    properties: [],
    quotes: [],
    preferences: emptyWorkspace().preferences,
  });
  assert.deepEqual([blank.requests, blank.tasks, blank.talent, blank.messages], [[], [], [], []]);
  assert.deepEqual(blank.payments, []);
  assert.equal(normalized.payments[0].reference, "•••• 4242");
});
test("recurrence supports weekly, biweekly, monthly clamping, and custom intervals", () => {
  assert.deepEqual(recurrenceDates("2026-01-31", "Monthly", 4), [
    "2026-01-31",
    "2026-02-28",
    "2026-03-31",
    "2026-04-30",
  ]);
  assert.deepEqual(recurrenceDates("2028-01-31", "Monthly", 2), ["2028-01-31", "2028-02-29"]);
  assert.deepEqual(recurrenceDates("2026-03-01", "Weekly", 3), [
    "2026-03-01",
    "2026-03-08",
    "2026-03-15",
  ]);
  assert.deepEqual(recurrenceDates("2026-03-01", "Bi-weekly", 2), ["2026-03-01", "2026-03-15"]);
  assert.deepEqual(recurrenceDates("2026-03-01", "Custom", 3, 3, "days"), [
    "2026-03-01",
    "2026-03-04",
    "2026-03-07",
  ]);
  assert.equal(recurrenceDates("2026-01-01", "Weekly", 100).length, 52);
  assert.deepEqual(recurrenceDates("", "Weekly", 8), [""]);
});
test("recurrence through an end date supports daily, biweekly, monthly, and as-needed jobs", () => {
  assert.deepEqual(recurrenceDatesThrough("2026-03-01", "2026-03-04", "Daily"), [
    "2026-03-01",
    "2026-03-02",
    "2026-03-03",
    "2026-03-04",
  ]);
  assert.deepEqual(recurrenceDatesThrough("2026-03-01", "2026-03-31", "Every 2 weeks"), [
    "2026-03-01",
    "2026-03-15",
    "2026-03-29",
  ]);
  assert.deepEqual(recurrenceDatesThrough("2026-01-31", "2026-04-30", "Monthly"), [
    "2026-01-31",
    "2026-02-28",
    "2026-03-31",
    "2026-04-30",
  ]);
  assert.deepEqual(recurrenceDatesThrough("2026-03-01", "2026-12-01", "As needed"), ["2026-03-01"]);
});
function series() {
  const w = demoWorkspace(),
    first = {
      ...w.jobs[0],
      date: plusDays(today, 2),
      status: "Scheduled",
      seriesId: "series",
      startedAt: undefined,
      scheduleEndDate: undefined,
    };
  w.jobs = [
    first,
    { ...first, id: "future", date: plusDays(today, 9) },
    { ...first, id: "past", date: plusDays(today, -2) },
    { ...first, id: "complete", date: plusDays(today, 16), status: "Completed" },
    { ...first, id: "cancelled", date: plusDays(today, 23), status: "Cancelled" },
  ];
  return w;
}
test("visit-only editing does not change sibling visits", () => {
  const w = series(),
    original = w.jobs[0];
  const edited = {
    ...original,
    notes: "Only this visit",
    memberIds: ["t1", "t2"],
    date: plusDays(original.date, 1),
  };
  const next = updateVisit(w, original, edited, "visit");
  assert.equal(next.jobs[0].notes, "Only this visit");
  assert.deepEqual(next.jobs.slice(1), w.jobs.slice(1));
  assert.equal(w.jobs[0].notes, "");
});
test("future edits shift dates, preserve visit-specific tasks, and skip historical/completed/cancelled visits", () => {
  const w = series(),
    original = w.jobs[0];
  const edited = {
    ...original,
    notes: "Future notes",
    date: plusDays(original.date, 1),
    task: "Only this task",
    memberIds: ["t1", "t3"],
  };
  const next = updateVisit(w, original, edited, "future");
  assert.equal(next.jobs[1].date, plusDays(w.jobs[1].date, 1));
  assert.equal(next.jobs[1].notes, "Future notes");
  assert.notEqual(next.jobs[1].task, "Only this task");
  assert.deepEqual(next.jobs.slice(2), w.jobs.slice(2));
});
test("completion stops and accumulates timer, auto-drafts once, and does not send an invoice", () => {
  const w = series(),
    now = Date.now();
  w.jobs[0] = {
    ...w.jobs[0],
    billingMode: "Auto draft",
    startedAt: now - 120000,
    elapsedSeconds: 30,
  };
  const done = completeVisit(w, w.jobs[0].id, now);
  assert.equal(done.jobs[0].status, "Completed");
  assert.equal(done.jobs[0].startedAt, undefined);
  assert.equal(done.jobs[0].elapsedSeconds, 150);
  const invoice = done.invoices.find((i) => i.jobId === w.jobs[0].id)!;
  assert.equal(invoice.status, "Draft");
  assert.equal(completeVisit(done, w.jobs[0].id, now).invoices.length, done.invoices.length);
});
test("manual billing flags completed visits and unscheduled jobs remain actionable", () => {
  const w = series();
  w.jobs[0].billingMode = "Manual";
  const done = completeVisit(w, w.jobs[0].id);
  assert(actionLabels(done, done.jobs[0]).includes("Needs invoice"));
  const unscheduled: Job = {
    ...done.jobs[0],
    date: "",
    status: "Unscheduled",
    task: "Buy supplies",
    taskDone: false,
    request: "Use no fragrance",
  };
  assert.deepEqual(actionLabels(done, unscheduled), [
    "Task due",
    "Client request",
    "Needs scheduling",
  ]);
  assert.equal(groupId(unscheduled), "series");
});
test("in-app alerts identify overdue timers and missed confirmations", () => {
  const w = series(),
    now = Date.now();
  const current = new Date(now);
  w.jobs = [
    {
      ...w.jobs[0],
      date: today,
      time: `${String(current.getHours()).padStart(2, "0")}:${String(current.getMinutes()).padStart(2, "0")}`,
      duration: 1,
      startedAt: now - 7200000,
      memberIds: ["t1"],
      confirmedMemberIds: [],
    },
  ];
  w.team[0] = { ...w.team[0], morningConfirmation: true, confirmMinutes: 60 };
  assert.equal(adminAlerts(w, now).length, 2);
  w.jobs[0].confirmedMemberIds = ["t1"];
  assert.equal(adminAlerts(w, now).length, 1);
});
test("in-app alerts warn once when a job schedule ends within 30 days", () => {
  const w = series();
  w.jobs = w.jobs.map((job) => ({ ...job, scheduleEndDate: plusDays(today, 30) }));
  const noon = new Date(`${today}T12:00:00`).getTime();
  const ending = adminAlerts(w, noon).filter((alert) => alert.message.includes("scheduled to end"));
  assert.equal(ending.length, 1);
  assert.match(ending[0].message, /30 days/);
  w.jobs = w.jobs.map((job) => ({ ...job, scheduleEndDate: plusDays(today, 31) }));
  assert.equal(
    adminAlerts(w, noon).filter((alert) => alert.message.includes("scheduled to end")).length,
    0,
  );
});