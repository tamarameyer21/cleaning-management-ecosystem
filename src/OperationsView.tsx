import { useMemo, useState } from "react";
import { Icon } from "./Icons";
import { Avatar, Badge, Empty } from "./ui";
import type { Save } from "./CRMForms";
import {
  assignedIds,
  comparableAverageSeconds,
  formatDuration,
  jobLaborSeconds,
  readableDate,
  timeEntrySeconds,
  type Workspace,
} from "./data";

export function OperationsView({
  workspace,
  save,
}: {
  workspace: Workspace;
  save: Save;
}) {
  const [tab, setTab] = useState("Timesheets");
  return (
    <section className="card operations-card">
      <div className="list-toolbar">
        <div>
          <h2>Team operations</h2>
          <p className="muted">Individual labor records, quality feedback, approvals, and change notifications.</p>
        </div>
        <div className="tabs">
          {["Timesheets", "Performance", "Feedback", "Availability", "Notifications"].map((item) => (
            <button key={item} className={tab === item ? "selected" : ""} onClick={() => setTab(item)}>
              {item}
              {item === "Availability" && workspace.availabilityRequests.some((request) => request.status === "Pending") && (
                <span>{workspace.availabilityRequests.filter((request) => request.status === "Pending").length}</span>
              )}
            </button>
          ))}
        </div>
      </div>
      {tab === "Timesheets" && <Timesheets workspace={workspace} />}
      {tab === "Performance" && <Performance workspace={workspace} />}
      {tab === "Feedback" && <Feedback workspace={workspace} />}
      {tab === "Availability" && <Availability workspace={workspace} save={save} />}
      {tab === "Notifications" && <Notifications workspace={workspace} />}
    </section>
  );
}

function Timesheets({ workspace }: { workspace: Workspace }) {
  const [memberId, setMemberId] = useState("all");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const entries = workspace.timeEntries.filter((entry) => {
    const day = entry.clockIn.slice(0, 10);
    return (
      (memberId === "all" || entry.memberId === memberId) &&
      (!start || day >= start) &&
      (!end || day <= end)
    );
  });
  const total = entries.reduce((sum, entry) => sum + timeEntrySeconds(entry), 0);
  const exportCsv = () => {
    const rows = [
      ["Cleaner", "Visit", "Clock in", "Clock out", "Hours", "Adjusted"],
      ...entries.map((entry) => [
        workspace.team.find((member) => member.id === entry.memberId)?.name || "",
        workspace.jobs.find((job) => job.id === entry.jobId)?.title || "",
        entry.clockIn,
        entry.clockOut || "MISSING",
        (timeEntrySeconds(entry) / 3600).toFixed(2),
        entry.adjustments.length ? "Yes" : "No",
      ]),
    ];
    const blob = new Blob(
      [rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\n")],
      { type: "text/csv" },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "clenova-timesheets.csv";
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <div className="operations-filters">
        <select value={memberId} onChange={(event) => setMemberId(event.target.value)}>
          <option value="all">All cleaners</option>
          {workspace.team.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}
        </select>
        <label>From <input type="date" value={start} onChange={(event) => setStart(event.target.value)} /></label>
        <label>Through <input type="date" value={end} onChange={(event) => setEnd(event.target.value)} /></label>
        <button className="button secondary" onClick={exportCsv}><Icon name="file" size={14} /> Export CSV</button>
      </div>
      <div className="operations-summary">
        <span><small>Total labor</small><strong>{formatDuration(total)}</strong></span>
        <span><small>Entries</small><strong>{entries.length}</strong></span>
        <span><small>Missing clock-outs</small><strong>{entries.filter((entry) => !entry.clockOut).length}</strong></span>
        <span><small>Adjusted entries</small><strong>{entries.filter((entry) => entry.adjustments.length).length}</strong></span>
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <thead><tr><th>Cleaner</th><th>Job / visit</th><th>Clock in</th><th>Clock out</th><th>Time</th><th>Audit</th></tr></thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td><strong>{workspace.team.find((member) => member.id === entry.memberId)?.name}</strong></td>
                <td><strong>{workspace.jobs.find((job) => job.id === entry.jobId)?.title}</strong><small>{workspace.jobs.find((job) => job.id === entry.jobId)?.number}</small></td>
                <td>{new Date(entry.clockIn).toLocaleString()}</td>
                <td>{entry.clockOut ? new Date(entry.clockOut).toLocaleString() : <Badge status="Missing" />}</td>
                <td>{formatDuration(timeEntrySeconds(entry))}</td>
                <td>{entry.adjustments.length ? `${entry.adjustments.length} adjustments` : "Original"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!entries.length && <Empty title="No time entries in this range" text="Cleaner clock-ins will appear here." />}
    </>
  );
}

function Performance({ workspace }: { workspace: Workspace }) {
  const rows = useMemo(
    () =>
      workspace.team.map((member) => {
        const entries = workspace.timeEntries.filter((entry) => entry.memberId === member.id && entry.clockOut);
        const jobs = workspace.jobs.filter((job) => entries.some((entry) => entry.jobId === job.id));
        const seconds = entries.reduce((sum, entry) => sum + timeEntrySeconds(entry), 0);
        return { member, entries, jobs, seconds };
      }),
    [workspace],
  );
  return (
    <div className="performance-admin-list">
      {rows.map(({ member, entries, jobs, seconds }) => (
        <article key={member.id}>
          <Avatar name={member.name} color={member.color} />
          <span><strong>{member.name}</strong><small>{jobs.length} completed timed jobs · {formatDuration(seconds)} total</small></span>
          <span><small>Average per job</small><strong>{jobs.length ? formatDuration(seconds / jobs.length) : "Not enough data"}</strong></span>
          <span><small>Quality feedback</small><strong>{workspace.feedback.filter((item) => item.memberId === member.id).length} ratings</strong></span>
          <details>
            <summary>Comparable benchmarks</summary>
            {jobs.slice(0, 5).map((job) => {
              const benchmark = comparableAverageSeconds(workspace, job);
              return <small key={job.id}>{job.title}: {formatDuration(jobLaborSeconds(workspace, job.id))} actual · {benchmark.sampleSize ? formatDuration(benchmark.seconds) : "No benchmark"} ({benchmark.sampleSize} jobs)</small>;
            })}
          </details>
        </article>
      ))}
    </div>
  );
}

function Feedback({ workspace }: { workspace: Workspace }) {
  const [memberId, setMemberId] = useState("all");
  const [clientId, setClientId] = useState("all");
  const items = workspace.feedback.filter(
    (item) =>
      (memberId === "all" || item.memberId === memberId) &&
      (clientId === "all" || item.clientId === clientId),
  );
  return (
    <>
      <div className="operations-filters">
        <select value={memberId} onChange={(event) => setMemberId(event.target.value)}><option value="all">All cleaners</option>{workspace.team.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}</select>
        <select value={clientId} onChange={(event) => setClientId(event.target.value)}><option value="all">All clients</option>{workspace.clients.map((client) => <option value={client.id} key={client.id}>{client.name}</option>)}</select>
      </div>
      <div className="feedback-list">
        {items.map((item) => (
          <div key={item.id}>
            <Badge status={item.rating} />
            <span>
              <strong>{workspace.team.find((member) => member.id === item.memberId)?.name} · {workspace.clients.find((client) => client.id === item.clientId)?.name}</strong>
              <small>{workspace.jobs.find((job) => job.id === item.jobId)?.title} · {new Date(item.createdAt).toLocaleDateString()}</small>
              <p>{item.note || "No written note"}</p>
            </span>
          </div>
        ))}
        {!items.length && <Empty title="No feedback in this view" text="Completed-visit ratings will appear here." />}
      </div>
    </>
  );
}

function Availability({ workspace, save }: { workspace: Workspace; save: Save }) {
  const decide = (id: string, status: "Approved" | "Denied" | "Clarification requested") => {
    const request = workspace.availabilityRequests.find((item) => item.id === id);
    if (!request) return;
    const approvedTimeOff = status === "Approved" && request.kind === "Unavailable";
    save(
      {
        ...workspace,
        availabilityRequests: workspace.availabilityRequests.map((item) =>
          item.id === id
            ? { ...item, status, reviewedAt: new Date().toISOString(), reviewedBy: "Workspace owner" }
            : item,
        ),
        team: approvedTimeOff
          ? workspace.team.map((member) =>
              member.id === request.memberId
                ? { ...member, unavailable: [...(member.unavailable || []), { id: request.id, start: request.start, end: request.end, reason: request.reason }] }
                : member,
            )
          : workspace.team,
        notifications: [
          ...workspace.notifications,
          {
            id: crypto.randomUUID(),
            userType: "Cleaner",
            recipientId: request.memberId,
            type: "Availability decision",
            title: `Availability request ${status.toLowerCase()}`,
            body: `${readableDate(request.start)} – ${readableDate(request.end)}`,
            createdAt: new Date().toISOString(),
            delivery: "In app",
            dedupeKey: `availability:${request.id}:${status}`,
          },
        ],
      },
      `Availability request ${status.toLowerCase()}`,
    );
  };
  return (
    <div className="approval-list">
      {workspace.availabilityRequests.map((request) => (
        <article key={request.id}>
          <span>
            <strong>{workspace.team.find((member) => member.id === request.memberId)?.name}</strong>
            <small>{request.kind} · {readableDate(request.start)} – {readableDate(request.end)}</small>
            <p>{request.reason || "No reason provided"}</p>
          </span>
          <Badge status={request.status} />
          {request.status === "Pending" && (
            <div>
              <button className="button primary" onClick={() => decide(request.id, "Approved")}>Approve</button>
              <button className="button secondary" onClick={() => decide(request.id, "Clarification requested")}>Ask for details</button>
              <button className="button secondary" onClick={() => decide(request.id, "Denied")}>Deny</button>
            </div>
          )}
        </article>
      ))}
      {!workspace.availabilityRequests.length && <Empty title="No availability requests" text="Cleaner submissions will appear here for approval." />}
    </div>
  );
}

function Notifications({ workspace }: { workspace: Workspace }) {
  return (
    <div className="notification-history">
      {workspace.notifications.map((item) => (
        <div key={item.id}>
          <span className="subtle-icon"><Icon name="bell" size={15} /></span>
          <span><strong>{item.title}</strong><small>{item.body}</small><small>{new Date(item.createdAt).toLocaleString()} · {item.delivery}</small></span>
          <Badge status={item.delivery} />
        </div>
      ))}
      {!workspace.notifications.length && <Empty title="No notification history" text="In-app assignment, visit-change, and approval notices will appear here." />}
    </div>
  );
}