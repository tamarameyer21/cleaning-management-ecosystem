import { useState } from "react";
import { Icon } from "./Icons";
import { Avatar, Badge, Empty } from "./ui";
import { BillingSelect, type Save } from "./CRMForms";
import {
  actionLabels,
  assignedIds,
  dateKey,
  groupId,
  money,
  propertyFor,
  readableDate,
  today,
  type Job,
  type Workspace,
} from "./data";

export function Schedule({
  workspace,
  openJob,
  newJob,
  selectedMember,
  setSelectedMember,
}: {
  workspace: Workspace;
  openJob: (id: string) => void;
  newJob: (date: string) => void;
  selectedMember: string;
  setSelectedMember: (id: string) => void;
}) {
  const [view, setView] = useState("Month");
  const [anchor, setAnchor] = useState(today);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const d = new Date(`${anchor}T12:00:00`);
  const first = new Date(d.getFullYear(), d.getMonth(), 1, 12);
  const start = new Date(view === "Month" ? first : d);
  if (view !== "Day") start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const days = Array.from({ length: view === "Month" ? 42 : view === "Day" ? 1 : 7 }, (_, i) => {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    return day;
  });
  const move = (by: number) => {
    const next = new Date(d);
    if (view === "Month") {
      next.setDate(1);
      next.setMonth(next.getMonth() + by);
    } else next.setDate(next.getDate() + by * (view === "Day" ? 1 : 7));
    setAnchor(dateKey(next));
  };
  const jobsFor = (day: Date) =>
    workspace.jobs
      .filter(
        (j) =>
          j.date === dateKey(day) &&
          (selectedMember === "all" || assignedIds(j).includes(selectedMember)),
      )
      .sort((a, b) => a.time.localeCompare(b.time));
  const unavailableFor = (day: Date) =>
    workspace.team.filter(
      (m) =>
        (selectedMember === "all" || m.id === selectedMember) &&
        m.unavailable?.some((u) => u.start <= dateKey(day) && u.end >= dateKey(day)),
    );
  const renderJob = (job: Job, mini = false) => {
    const members = workspace.team.filter((m) => assignedIds(job).includes(m.id));
    return (
      <button
        className={`calendar-job ${mini ? "mini-calendar-job" : ""} ${job.type === "Vacation rental" ? "sand" : job.type === "Commercial" ? "lavender" : "green"} ${job.startedAt ? "running-job" : ""}`}
        key={job.id}
        onClick={() => openJob(job.id)}
        title={`${job.title} · ${propertyFor(workspace, job)?.name} · ${members.map((m) => m.name).join(", ")}`}
      >
        <small>
          {job.time}
          {job.startedAt && <span className="live-dot" />}
          {job.status === "Completed" && <Icon name="check" size={10} />}
        </small>
        <strong>{job.title}</strong>
        <span>
          {propertyFor(workspace, job)?.name ||
            workspace.clients.find((c) => c.id === job.clientId)?.name}
        </span>
        {!mini && (
          <>
            <span>
              {workspace.clients.find((c) => c.id === job.clientId)?.name} · {job.number}
            </span>
            <div>
              {members.map((m) => (
                <Avatar key={m.id} name={m.name} color={m.color} small />
              ))}
              <small>
                {members.length
                  ? members.map((m) => m.name.split(" ")[0]).join(", ")
                  : "Unassigned"}
              </small>
            </div>
          </>
        )}
      </button>
    );
  };
  return (
    <section className="card calendar-card">
      <div className="calendar-toolbar">
        <div className="calendar-navigation">
          <button className="button secondary" onClick={() => setAnchor(today)}>
            Today
          </button>
          <button
            className="icon-button previous"
            aria-label={`Previous ${view.toLowerCase()}`}
            onClick={() => move(-1)}
          >
            <Icon name="chevron" size={17} />
          </button>
          <button
            className="icon-button"
            aria-label={`Next ${view.toLowerCase()}`}
            onClick={() => move(1)}
          >
            <Icon name="chevron" size={17} />
          </button>
          <h2>
            {view === "Month"
              ? d.toLocaleDateString("en-US", { month: "long", year: "numeric" })
              : view === "Day"
                ? d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })
                : `${readableDate(dateKey(days[0]))} – ${readableDate(dateKey(days[6]))}, ${d.getFullYear()}`}
          </h2>
        </div>
        <div className="calendar-controls">
          <select
            aria-label="Filter calendar by cleaner"
            value={selectedMember}
            onChange={(e) => setSelectedMember(e.target.value)}
          >
            <option value="all">All team members</option>
            {workspace.team.map((m) => (
              <option value={m.id} key={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <div className="segmented">
            {["Day", "Week", "Month", "List"].map((v) => (
              <button className={view === v ? "selected" : ""} onClick={() => setView(v)} key={v}>
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="availability-toolbar">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={showUnavailable}
            onChange={(e) => setShowUnavailable(e.target.checked)}
          />
          Show cleaner unavailability
        </label>
        <span>
          {workspace.jobs.filter((j) => !j.date).length} unscheduled visits · open Jobs to schedule
        </span>
      </div>
      {view === "List" ? (
        <div className="calendar-agenda">
          {days.map((day) => {
            const jobs = jobsFor(day),
              unavailable = showUnavailable ? unavailableFor(day) : [];
            return (
              <section className="agenda-day" key={dateKey(day)}>
                <h3>
                  {day.toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  })}
                </h3>
                <div>
                  {unavailable.map((m) => (
                    <span key={m.id} className="unavailable-label">
                      {m.name} · unavailable
                    </span>
                  ))}
                  {jobs.map((j) => renderJob(j))}
                  {!jobs.length && <p className="form-hint">No visits scheduled</p>}
                </div>
                <button
                  className="icon-button"
                  aria-label={`Add visit on ${dateKey(day)}`}
                  onClick={() => newJob(dateKey(day))}
                >
                  <Icon name="plus" size={17} />
                </button>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="calendar-scroll">
          <div
            className={`${view === "Month" ? "month-calendar" : view === "Day" ? "single-day-calendar" : "week-calendar"}`}
          >
            {view === "Month" &&
              ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((v) => (
                <div className="month-weekday" key={v}>
                  {v}
                </div>
              ))}
            {days.map((day) => {
              const key = dateKey(day),
                jobs = jobsFor(day);
              return (
                <div
                  className={`calendar-day ${view === "Month" ? "month-day" : ""} ${key === today ? "today-column" : ""} ${day.getMonth() !== d.getMonth() && view === "Month" ? "outside-month" : ""}`}
                  key={key}
                >
                  <div className="day-heading">
                    {view !== "Month" && (
                      <span>{day.toLocaleDateString("en-US", { weekday: "short" })}</span>
                    )}
                    <strong>{day.getDate()}</strong>
                    {view !== "Month" && <small>{jobs.length} visits</small>}
                    <button
                      className="day-add icon-button"
                      aria-label={`Add visit on ${key}`}
                      onClick={() => newJob(key)}
                    >
                      <Icon name="plus" size={13} />
                    </button>
                  </div>
                  <div className="day-jobs">
                    {showUnavailable &&
                      unavailableFor(day).map((m) => (
                        <div className="unavailable-label" key={m.id}>
                          <Icon name="users" size={11} />
                          {m.name.split(" ")[0]} · unavailable
                        </div>
                      ))}
                    {jobs.map((j) => renderJob(j, view === "Month"))}
                    {view !== "Month" && (
                      <button className="add-calendar-job" onClick={() => newJob(key)}>
                        <Icon name="plus" size={14} />
                        Add visit
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div className="calendar-legend">
        <span>
          <i className="green" />
          Residential
        </span>
        <span>
          <i className="sand" />
          Vacation rental
        </span>
        <span>
          <i className="lavender" />
          Commercial
        </span>
        <small>Click any clean to view or edit its visit.</small>
      </div>
    </section>
  );
}

export function JobsRegister({
  workspace,
  openJob,
  openClient,
  query,
  setQuery,
}: {
  workspace: Workspace;
  openJob: (id: string) => void;
  openClient: (id: string) => void;
  query: string;
  setQuery: (s: string) => void;
}) {
  const [filter, setFilter] = useState("All jobs");
  const groups = [...new Set(workspace.jobs.map(groupId))]
    .map((id) => {
      const visits = workspace.jobs.filter((j) => groupId(j) === id);
      const next = visits
        .filter((j) => j.date >= today && !["Completed", "Cancelled"].includes(j.status))
        .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0];
      const representative =
        next ||
        visits.find((j) => !j.date) ||
        [...visits].sort((a, b) => b.date.localeCompare(a.date))[0];
      const flags = [...new Set(visits.flatMap((j) => actionLabels(workspace, j)))];
      const status = visits.some((j) => j.status === "In progress")
        ? "In progress"
        : visits.every((j) => j.status === "Completed")
          ? "Completed"
          : visits.every((j) => j.status === "Cancelled")
            ? "Cancelled"
            : next
              ? "Scheduled"
              : "Unscheduled";
      return { id, visits, next, job: representative, flags, status };
    })
    .filter(({ job, flags, status }) => {
      const p = propertyFor(workspace, job),
        c = workspace.clients.find((c) => c.id === job.clientId);
      return (
        `${job.title} ${job.number} ${p?.address} ${p?.name} ${c?.name}`
          .toLowerCase()
          .includes(query.toLowerCase()) &&
        (filter === "All jobs" ||
          (filter === "Action required" ? flags.some((f) => f !== "Notes") : status === filter))
      );
    });
  return (
    <section className="card">
      <div className="list-toolbar">
        <div className="tabs">
          {["All jobs", "Action required", "Scheduled", "Unscheduled", "Completed"].map((t) => (
            <button className={filter === t ? "selected" : ""} onClick={() => setFilter(t)} key={t}>
              {t}
            </button>
          ))}
        </div>
        <label className="search-field">
          <Icon name="search" size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Job #, client, or property…"
          />
        </label>
      </div>
      {groups.length ? (
        <div className="table-scroll">
          <table className="data-table job-register">
            <thead>
              <tr>
                <th>Job / client</th>
                <th>Property</th>
                <th>Next clean</th>
                <th>Visits</th>
                <th>Status</th>
                <th>Needs your attention</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {groups.map(({ id, visits, next, job, flags, status }) => {
                const client = workspace.clients.find((c) => c.id === job.clientId),
                  p = propertyFor(workspace, job);
                return (
                  <tr
                    key={id}
                    tabIndex={0}
                    onClick={() => openJob(job.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") openJob(job.id);
                    }}
                  >
                    <td>
                      <strong>{job.title}</strong>
                      <small>
                        {job.number}
                        <span className="dot-separator">·</span>
                        <button
                          className="table-client-link"
                          onClick={(e) => {
                            e.stopPropagation();
                            openClient(job.clientId);
                          }}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          {client?.name}
                        </button>
                      </small>
                    </td>
                    <td>
                      <strong>{p?.name || "Not selected"}</strong>
                      <small className="property-address">{p?.address}</small>
                    </td>
                    <td>
                      <span className={`next-clean ${next ? "has-next" : ""}`}>
                        {next
                          ? next.date === today
                            ? "Today"
                            : readableDate(next.date)
                          : status === "Completed"
                            ? "Completed"
                            : "Unscheduled"}
                      </span>
                      {next && (
                        <small>
                          Arrival {next.time}
                          {next.arrivalEnd && next.arrivalEnd !== next.time
                            ? ` – ${next.arrivalEnd}`
                            : ""}
                        </small>
                      )}
                    </td>
                    <td>
                      <strong>{visits.length} visits</strong>
                      <small>
                        {visits.filter((v) => v.status === "Completed").length} completed
                      </small>
                    </td>
                    <td>
                      <Badge status={status} />
                    </td>
                    <td>
                      <div className="action-chips">
                        {flags.length ? (
                          flags.map((f) => (
                            <span
                              className={`action-chip ${f === "Notes" ? "neutral" : ""}`}
                              key={f}
                            >
                              <Icon
                                name={
                                  f === "Notes"
                                    ? "message"
                                    : f === "Needs invoice"
                                      ? "file"
                                      : "clock"
                                }
                                size={10}
                              />
                              {f}
                            </span>
                          ))
                        ) : (
                          <span className="muted">All clear</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <Icon name="chevron" size={15} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="No jobs in this view" text="Try a different filter, or create a new job." />
      )}
    </section>
  );
}

export function AutomationSettings({
  workspace,
  save,
  saving,
}: {
  workspace: Workspace;
  save: Save;
  saving: boolean;
}) {
  const [billing, setBilling] = useState(workspace.preferences.billingMode);
  return (
    <>
      <section className="card settings-card">
        <h2>A workspace that knows you</h2>
        <p>Your greeting and default invoicing preferences.</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            await save(
              {
                ...workspace,
                preferences: {
                  ...workspace.preferences,
                  displayName: String(f.get("displayName")).trim(),
                  billingMode: billing,
                  saveCard: f.get("saveCard") === "on",
                  reminder24h: f.get("reminder24h") === "on",
                  weeklyDigestDay: String(f.get("weeklyDigestDay")),
                  morningTextTime: String(f.get("morningTextTime")),
                  escalationTime: String(f.get("escalationTime")),
                  automaticPayments: String(f.get("automaticPayments")) as Workspace["preferences"]["automaticPayments"],
                  reviewRequestsEnabled: f.get("reviewRequestsEnabled") === "on",
                  reviewRequestDelayHours: Number(f.get("reviewRequestDelayHours")) || 24,
                  reviewRequestMessage: String(f.get("reviewRequestMessage")),
                  tippingMode: String(f.get("tippingMode")) as Workspace["preferences"]["tippingMode"],
                  cleanerProfilesVisible: f.get("cleanerProfilesVisible") === "on",
                  jobChangeNotifications: f.get("jobChangeNotifications") === "on",
                },
              },
              "Workspace preferences saved",
            );
          }}
        >
          <label>
            Your display name
            <input
              name="displayName"
              defaultValue={workspace.preferences.displayName}
              maxLength={80}
              placeholder="Your first name"
            />
          </label>
          <label>
            After a visit is completed
            <BillingSelect value={billing} onChange={setBilling} />
          </label>
          <label className="checkbox-label">
            <input
              name="reminder24h"
              type="checkbox"
              defaultChecked={workspace.preferences.reminder24h}
            />
            Request 24-hour reminders for every visit
          </label>
          <div className="section-caption">
            <Icon name="dollar" size={15} />
            Client billing & tipping
          </div>
          <label>
            Automatic payment policy
            <select name="automaticPayments" defaultValue={workspace.preferences.automaticPayments || "Disabled"}>
              <option>Disabled</option>
              <option>Optional</option>
              <option>Required</option>
            </select>
          </label>
          <label>
            Tipping options
            <select name="tippingMode" defaultValue={workspace.preferences.tippingMode || "Disabled"}>
              <option>Disabled</option>
              <option>Invoice</option>
              <option>Direct</option>
              <option>Invoice and direct</option>
            </select>
          </label>
          <label className="checkbox-label">
            <input name="cleanerProfilesVisible" type="checkbox" defaultChecked={workspace.preferences.cleanerProfilesVisible !== false} />
            Show cleaner profiles to clients
          </label>
          <p className="integration-hint">
            <Icon name="shield" size={15} />
            Saved payment methods require provider-hosted setup and explicit authorization. No raw card or bank details are stored in this workspace.
          </p>
          <div className="section-caption">
            <Icon name="spark" size={15} />
            Reviews & visit changes
          </div>
          <label className="checkbox-label">
            <input name="reviewRequestsEnabled" type="checkbox" defaultChecked={workspace.preferences.reviewRequestsEnabled} />
            Enable Google review requests after completed visits
          </label>
          <label>
            Review request delay (hours)
            <input name="reviewRequestDelayHours" type="number" min="0" max="720" defaultValue={workspace.preferences.reviewRequestDelayHours || 24} />
          </label>
          <label>
            Review request message
            <textarea name="reviewRequestMessage" rows={3} maxLength={500} defaultValue={workspace.preferences.reviewRequestMessage} />
          </label>
          <label className="checkbox-label">
            <input name="jobChangeNotifications" type="checkbox" defaultChecked={workspace.preferences.jobChangeNotifications !== false} />
            Create in-app notifications when assigned visits change
          </label>
          <p className="integration-hint">
            Review requests and change notices are recorded in-app. Email, SMS, and scheduled delivery require connected providers and a background scheduler.
          </p>
          <div className="section-caption">
            <Icon name="bell" size={15} />
            Neat Freak readiness schedule
          </div>
          <label>
            Weekly schedule digest day
            <select
              name="weeklyDigestDay"
              defaultValue={workspace.preferences.weeklyDigestDay || "Sunday"}
            >
              {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map(
                (day) => (
                  <option key={day}>{day}</option>
                ),
              )}
            </select>
          </label>
          <div className="form-row">
            <label>
              Morning confirmation text (CST)
              <input
                name="morningTextTime"
                type="time"
                defaultValue={workspace.preferences.morningTextTime || "07:00"}
              />
            </label>
            <label>
              Escalate unconfirmed cleaner (CST)
              <input
                name="escalationTime"
                type="time"
                defaultValue={workspace.preferences.escalationTime || "09:15"}
              />
            </label>
          </div>
          <p className="integration-hint">
            <Icon name="help" size={14} />
            These times control the portal preview and future automation rules. Actual SMS replies,
            scheduled delivery, and escalation require a messaging provider and server-side
            scheduler.
          </p>
          <label className="checkbox-label">
            <input
              name="saveCard"
              type="checkbox"
              defaultChecked={workspace.preferences.saveCard}
            />
            Offer clients the option to save their card securely
          </label>
          <p className="integration-hint">
            <Icon name="shield" size={15} />
            Card storage and charging are not active. A payment provider must collect card details
            with client consent; no card data is collected or stored here. Email and background
            delivery are not connected.
          </p>
          <button className="button primary" disabled={saving}>
            Save preferences
          </button>
        </form>
      </section>
      <section className="card settings-card tier-settings">
        <div className="section-caption">
          <Icon name="spark" size={16} />
          Platform access
        </div>
        <h2>All access. Room to explore.</h2>
        <p>
          This test workspace has no tier restrictions. These are plan definitions—not active
          subscriptions or trials.
        </p>
        <div className="plan-definition">
          <strong>
            Basic <span>Free · solo</span>
          </strong>
          <p>
            Client tracking, individual visits, manual invoices, reputation profile, pay-per-lead.
            Google Calendar connection planned. No cleaner assignments, branding, recurring visits,
            or automations. Optional 7-day full-platform trial.
          </p>
        </div>
        <div className="plan-definition">
          <strong>
            Professional <span>30-day trial planned</span>
          </strong>
          <p>
            Full CRM, team scheduling, recurring visits, company branding, reminders, and payment
            processing when the required services are connected. Price not set.
          </p>
        </div>
        <div className="plan-definition">
          <strong>
            Third tier <span>To be defined</span>
          </strong>
          <p>Name, price, and entitlements need your direction before implementation.</p>
        </div>
      </section>
      <BillableTemplateSettings workspace={workspace} save={save} />
    </>
  );
}

function BillableTemplateSettings({ workspace, save }: { workspace: Workspace; save: Save }) {
  return (
    <section className="card settings-card billable-template-settings">
      <div className="section-caption"><Icon name="list" size={15} /> Saved billable items</div>
      <h2>Build quotes and jobs faster</h2>
      <p>Templates populate a line item without changing the saved default when that job is edited.</p>
      <form
        className="template-create-form"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          if (
            await save(
              {
                ...workspace,
                billableTemplates: [
                  ...workspace.billableTemplates,
                  {
                    id: crypto.randomUUID(),
                    title: String(form.get("title")).trim(),
                    description: String(form.get("description")).trim(),
                    price: Number(form.get("price")),
                    quantity: Number(form.get("quantity")) || 1,
                    optional: form.get("optional") === "on",
                    cleaningType: String(form.get("cleaningType")),
                    category: String(form.get("category")).trim(),
                  },
                ],
              },
              "Billable item template saved",
            )
          )
            event.currentTarget.reset();
        }}
      >
        <input name="title" required placeholder="Item name" />
        <input name="description" placeholder="Default description" />
        <input name="price" type="number" min="0" step=".01" required placeholder="Price" />
        <input name="quantity" type="number" min=".01" step=".01" defaultValue="1" />
        <select name="cleaningType">
          <option value="">All cleaning types</option>
          {["Residential", "Deep cleaning", "Move-in / move-out", "Vacation rental", "Commercial", "Post-construction"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <input name="category" placeholder="Category (optional)" />
        <label className="checkbox-label"><input name="optional" type="checkbox" /> Optional add-on</label>
        <button className="button primary">Save item template</button>
      </form>
      <div className="template-list">
        {workspace.billableTemplates.map((template) => (
          <div key={template.id}>
            <span><strong>{template.title}</strong><small>{template.description || "No description"} · {money(template.price)} × {template.quantity}{template.cleaningType ? ` · ${template.cleaningType}` : ""}</small></span>
            <Badge status={template.optional ? "Optional" : "Required"} />
            <button
              className="icon-button"
              aria-label={`Delete ${template.title}`}
              onClick={() => save({ ...workspace, billableTemplates: workspace.billableTemplates.filter((item) => item.id !== template.id) }, "Billable item template deleted")}
            ><Icon name="close" size={13} /></button>
          </div>
        ))}
        {!workspace.billableTemplates.length && <p className="form-hint">No saved billable items yet.</p>}
      </div>
    </section>
  );
}