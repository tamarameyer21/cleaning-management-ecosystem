import { useEffect, useMemo, useState } from "react";
import { Icon } from "./Icons";
import { Avatar, Badge, Empty } from "./ui";
import {
  assignedIds,
  activeEntryFor,
  clockIn,
  clockOut,
  completeVisit,
  comparableAverageSeconds,
  formatDuration,
  invoiceBalance,
  invoiceStatus,
  jobLaborSeconds,
  money,
  propertyFor,
  readableDate,
  timeEntrySeconds,
  today,
  type Message,
  type RequestLead,
  type Talent,
  type Task,
  type Workspace,
} from "./data";
import type { Save } from "./CRMForms";

export type PreviewRole = "Admin" | "Cleaner" | "Client";

function TeamPhoto({
  member,
  size = "medium",
}: {
  member?: Workspace["team"][number];
  size?: "small" | "medium" | "large";
}) {
  return (
    <span
      className={`team-photo team-photo-${member?.photoIndex ?? 0} team-photo-${size}`}
      role="img"
      aria-label={member?.name || "Cleaner"}
    />
  );
}

export function RoleSwitcher({
  role,
  setRole,
  compact = false,
}: {
  role: PreviewRole;
  setRole: (role: PreviewRole) => void;
  compact?: boolean;
}) {
  return (
    <div
      className={`role-switcher ${compact ? "compact-role-switcher" : ""}`}
      aria-label="Preview as"
    >
      <span>Preview as</span>
      {(["Admin", "Cleaner", "Client"] as PreviewRole[]).map((item) => (
        <button
          key={item}
          className={role === item ? "selected" : ""}
          onClick={() => setRole(item)}
        >
          {item === "Cleaner" && <Icon name="users" size={14} />}
          {item}
        </button>
      ))}
    </div>
  );
}

export function PortalPreview({
  role,
  setRole,
  workspace,
  save,
}: {
  role: Exclude<PreviewRole, "Admin">;
  setRole: (role: PreviewRole) => void;
  workspace: Workspace;
  save: Save;
}) {
  const [tab, setTab] = useState("Home");
  const cleaner = workspace.team[0];
  const client = workspace.clients[1] || workspace.clients[0];
  const relevantJobs = useMemo(
    () =>
      workspace.jobs
        .filter((job) =>
          role === "Cleaner" ? assignedIds(job).includes(cleaner?.id) : job.clientId === client?.id,
        )
        .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)),
    [workspace, role, cleaner?.id, client?.id],
  );
  const upcoming = relevantJobs.filter(
    (job) => job.date >= today && !["Completed", "Cancelled"].includes(job.status),
  );
  const todayJobs = relevantJobs.filter((job) => job.date === today);
  const unread = workspace.messages.filter(
    (message) =>
      message.sender !== (role === "Cleaner" ? cleaner?.name : client?.name) &&
      relevantJobs.some((job) => job.id === message.threadId),
  ).length;
  const sendMessage = async (jobId: string, body: string) => {
    if (!body.trim()) return;
    const message: Message = {
      id: crypto.randomUUID(),
      threadType: "visit",
      threadId: jobId,
      sender: role === "Cleaner" ? cleaner?.name || "Cleaner" : client?.name || "Client",
      body: body.trim(),
      createdAt: new Date().toISOString(),
    };
    await save({ ...workspace, messages: [...workspace.messages, message] }, "Message added");
  };
  const tabs =
    role === "Cleaner"
      ? ["Home", "Schedule", "Performance", "Messages", "Availability"]
      : ["Home", "Cleaning history", "Invoices"];

  return (
    <div className={`portal-shell ${role.toLowerCase()}-portal`}>
      <header className="portal-header">
        <button className="portal-brand" onClick={() => setTab("Home")}>
          <span className="brand-symbol">
            <Icon name="spark" size={22} />
          </span>
          tidy<span>.</span>
        </button>
        <RoleSwitcher role={role} setRole={setRole} />
        <div className="portal-person">
          {role === "Cleaner" ? (
            <>
              <TeamPhoto member={cleaner} />
              <span>
                <strong>{cleaner?.name}</strong>
                <small>Neat Freak · cleaner view</small>
              </span>
            </>
          ) : (
            <>
              <Avatar name={client?.name || "Client"} color="sand" />
              <span>
                <strong>{client?.name}</strong>
                <small>Client portal preview</small>
              </span>
            </>
          )}
        </div>
      </header>
      <nav className="portal-nav">
        {tabs.map((item) => (
          <button className={tab === item ? "active" : ""} key={item} onClick={() => setTab(item)}>
            <Icon
              name={
                item === "Home"
                  ? "grid"
                  : item === "Messages"
                    ? "message"
                    : item === "Invoices"
                      ? "file"
                      : item === "Availability"
                        ? "users"
                        : "calendar"
              }
              size={17}
            />
            {item}
            {item === "Messages" && unread > 0 && <span>{unread}</span>}
          </button>
        ))}
      </nav>
      <main className="portal-main">
        <div className="portal-preview-note">
          <Icon name="shield" size={16} />
          <span>
            You are previewing the <strong>{role}</strong> experience. This does not change your
            account permissions.
          </span>
          <button onClick={() => setRole("Admin")}>Return to admin</button>
        </div>
        {tab === "Home" &&
          (role === "Cleaner" ? (
            <CleanerHome
              workspace={workspace}
              cleanerId={cleaner?.id || ""}
              jobs={todayJobs}
              save={save}
              goSchedule={() => setTab("Schedule")}
            />
          ) : (
            <ClientHome
              workspace={workspace}
              clientId={client?.id || ""}
              jobs={relevantJobs}
              save={save}
            />
          ))}
        {tab === "Schedule" && (
          <PortalSchedule role="Cleaner" workspace={workspace} jobs={upcoming} save={save} />
        )}
        {tab === "Performance" && role === "Cleaner" && (
          <CleanerPerformance workspace={workspace} cleanerId={cleaner?.id || ""} />
        )}
        {tab === "Cleaning history" && (
          <ClientAppointments
            workspace={workspace}
            jobs={relevantJobs}
            clientId={client?.id || ""}
            save={save}
          />
        )}
        {tab === "Messages" && role === "Cleaner" && (
          <PortalMessages
            role={role}
            workspace={workspace}
            jobs={relevantJobs}
            send={sendMessage}
          />
        )}
        {tab === "Availability" && (
          <CleanerAvailability workspace={workspace} cleanerId={cleaner?.id || ""} save={save} />
        )}
        {tab === "Invoices" && <ClientInvoices workspace={workspace} clientId={client?.id || ""} />}
      </main>
    </div>
  );
}

function CleanerHome({
  workspace,
  cleanerId,
  jobs,
  save,
  goSchedule,
}: {
  workspace: Workspace;
  cleanerId: string;
  jobs: Workspace["jobs"];
  save: Save;
  goSchedule: () => void;
}) {
  const cleaner = workspace.team.find((member) => member.id === cleanerId);
  const confirmed = jobs.every((job) => job.confirmedMemberIds?.includes(cleanerId));
  return (
    <>
      <div className="portal-hero">
        <div>
          <span className="eyebrow">YOUR DAY, READY TO GO</span>
          <h1>
            Good {new Date().getHours() < 12 ? "morning" : "afternoon"},{" "}
            {cleaner?.name.split(" ")[0]}
            <span>.</span>
          </h1>
          <p>
            {jobs.length
              ? `${jobs.length} ${jobs.length === 1 ? "visit" : "visits"} on your route today`
              : "No visits on your schedule today."}
          </p>
        </div>
        <button
          className={`readiness-card ${confirmed && jobs.length ? "ready" : ""}`}
          disabled={!jobs.length}
          onClick={() =>
            save(
              {
                ...workspace,
                jobs: workspace.jobs.map((job) =>
                  job.date === today && assignedIds(job).includes(cleanerId)
                    ? {
                        ...job,
                        confirmedMemberIds: [
                          ...new Set([...(job.confirmedMemberIds || []), cleanerId]),
                        ],
                      }
                    : job,
                ),
              },
              "Morning attendance confirmed",
            )
          }
        >
          <Icon name={confirmed && jobs.length ? "circleCheck" : "clock"} size={21} />
          <span>
            <strong>{confirmed && jobs.length ? "Ready to go" : "Confirm today’s visits"}</strong>
            <small>
              {workspace.preferences.morningTextTime || "07:00"} CST check-in · admin alerted at{" "}
              {workspace.preferences.escalationTime || "09:15"}
            </small>
          </span>
        </button>
      </div>
      <div className="portal-metrics">
        <div>
          <span>Visits today</span>
          <strong>{jobs.length}</strong>
        </div>
        <div>
          <span>Confirmed</span>
          <strong>
            {jobs.filter((job) => job.confirmedMemberIds?.includes(cleanerId)).length}
          </strong>
        </div>
        <div>
          <span>This week</span>
          <strong>
            {
              workspace.jobs.filter(
                (job) => assignedIds(job).includes(cleanerId) && job.date >= today,
              ).length
            }
          </strong>
        </div>
      </div>
      <section className="portal-card">
        <div className="portal-card-heading">
          <div>
            <h2>Today’s visits</h2>
            <p>Client contact details and admin-only pricing controls stay hidden.</p>
          </div>
          <button onClick={goSchedule}>
            Full schedule
            <Icon name="arrow" size={14} />
          </button>
        </div>
        <PortalVisitList
          role="Cleaner"
          workspace={workspace}
          jobs={jobs}
          save={save}
          cleanerId={cleanerId}
        />
      </section>
      <div className="portal-integration-note">
        <Icon name="bell" size={18} />
        <div>
          <strong>Automatic phone notifications</strong>
          <p>
            Job reminders, changes, and same-day alerts will appear here. Push/SMS delivery requires
            a notification provider and background scheduler; neither is connected.
          </p>
        </div>
        <span>Provider required</span>
      </div>
    </>
  );
}

function ClientHome({
  workspace,
  clientId,
  jobs,
  save,
}: {
  workspace: Workspace;
  clientId: string;
  jobs: Workspace["jobs"];
  save: Save;
}) {
  const client = workspace.clients.find((item) => item.id === clientId);
  const next = jobs.find((job) => job.date >= today && !["Completed", "Cancelled"].includes(job.status));
  const property = next ? propertyFor(workspace, next) : undefined;
  const team = next ? workspace.team.filter((member) => assignedIds(next).includes(member.id)) : [];
  return (
    <>
      <div className="portal-hero client-hero">
        <div>
          <span className="eyebrow">WELCOME HOME</span>
          <h1>
            Hello, {client?.name.split(" ")[0]}
            <span>.</span>
          </h1>
          <p>Everything about your clean, in one calm place.</p>
        </div>
        <span className="client-service-badge">
          <Icon name="shield" size={18} />
          Service updates enabled
        </span>
      </div>
      {next ? (
        <section className="next-appointment">
          <div className="appointment-date">
            <span>
              {new Date(`${next.date}T12:00:00`).toLocaleDateString("en-US", { month: "short" })}
            </span>
            <strong>{new Date(`${next.date}T12:00:00`).getDate()}</strong>
          </div>
          <div>
            <span className="eyebrow">YOUR NEXT CLEAN</span>
            <h2>{next.title}</h2>
            <p>
              {property?.name} · {property?.address}
            </p>
            <div className="appointment-team">
              {team.map((member) => (
                <span key={member.id}>
                  <TeamPhoto member={member} size="small" />
                  {member.name}
                </span>
              ))}
            </div>
          </div>
          <div className="appointment-status">
            <Badge status={next.status} />
            <strong>
              {next.arrivalWindow
                ? `${next.time} – ${next.arrivalEnd || next.time}`
                : `Arrive at ${next.time}`}
            </strong>
            <small>
              {next.startedAt
                ? "Your cleaner has arrived"
                : "We’ll update you when your cleaner clocks in"}
            </small>
          </div>
        </section>
      ) : (
        <Empty
          title="Nothing scheduled yet"
          text="When your next clean is booked, it will appear here."
        />
      )}
      {workspace.preferences.automaticPayments !== "Disabled" &&
        !workspace.paymentMethods.some(
          (method) => method.clientId === clientId && method.authorization === "Active",
        ) && (
          <section className="portal-card payment-action-card">
            <div>
              <span className="eyebrow">AUTOMATIC BILLING</span>
              <h2>Add a secure payment method</h2>
              <p>
                {workspace.preferences.automaticPayments === "Required" ? "A payment method is required" : "You can optionally add a payment method"} for automatic billing under {workspace.company}’s billing settings.
              </p>
            </div>
            <button
              className="button primary"
              onClick={() => window.alert("A hosted setup session requires a connected payment processor. No card details are collected by Clenova.")}
            >
              Add payment method securely
            </button>
          </section>
        )}
      <ClientAppointments
        workspace={workspace}
        jobs={jobs}
        compact
        clientId={clientId}
        save={save}
      />
      <section className="portal-card client-automation-card">
        <h2>A thoughtful follow-up</h2>
        <p>
          After the first completed clean, this portal will show the Google review request. Invoice
          emails and reminders remain labeled until email automation is connected.
        </p>
      </section>
      <ClientTeam workspace={workspace} clientId={clientId} />
    </>
  );
}

function ClientAppointments({
  workspace,
  jobs,
  compact = false,
  clientId,
  save,
}: {
  workspace: Workspace;
  jobs: Workspace["jobs"];
  compact?: boolean;
  clientId: string;
  save: Save;
}) {
  if (!jobs.length) {
    return compact ? null : (
      <Empty title="Nothing scheduled yet" text="Your upcoming visits will appear here." />
    );
  }
  return (
    <section className={`portal-card client-appointments ${compact ? "compact" : ""}`}>
      <div className="portal-card-heading">
        <div>
          <h2>Upcoming visits</h2>
          <p>Date, arrival time, assigned cleaners, and billing progress for every visit.</p>
        </div>
      </div>
      <div className="client-history-sections">
        {[
          ["Upcoming cleans", jobs.filter((job) => job.date >= today && !["Completed", "Cancelled"].includes(job.status))],
          ["Completed cleans", jobs.filter((job) => job.status === "Completed").sort((a, b) => b.date.localeCompare(a.date))],
        ].map(([heading, sectionJobs]) => (
          <div key={String(heading)}>
            <h3>{String(heading)}</h3>
            <div className="client-appointment-list">
        {(sectionJobs as Workspace["jobs"]).map((job) => {
          const crew = workspace.team.filter((member) => assignedIds(job).includes(member.id));
          const invoice = workspace.invoices.find((item) => item.jobId === job.id);
          const payment = workspace.payments.find((item) => item.jobId === job.id);
          const paid = invoice ? invoiceStatus(invoice, workspace.payments) === "Paid" : payment?.status === "Paid";
          const current = paid
            ? 4
            : invoice
              ? 3
              : job.status === "Completed"
                ? 2
                : job.startedAt || job.status === "In progress"
                  ? 1
                  : 0;
          return (
            <article key={job.id}>
              <div className="client-appointment-summary">
                <div>
                  <span className="eyebrow">{readableDate(job.date)}</span>
                  <h3>
                    {job.arrivalWindow
                      ? `${job.time} – ${job.arrivalEnd || job.time}`
                      : `Arrive at ${job.time}`}
                  </h3>
                </div>
                <div className="appointment-team">
                  {crew.map((member) => (
                    <span key={member.id}>
                      <TeamPhoto member={member} size="small" />
                      {member.name}
                    </span>
                  ))}
                </div>
                {invoice && !paid && (
                  <strong className="amount-owed">{money(invoice.amount)} owed</strong>
                )}
              </div>
              <div
                className="visit-progress"
                aria-label={`Visit status: ${["Booked", "Clean in progress", "Clean complete", "Invoiced", "Paid"][current]}`}
              >
                {["Booked", "Clean in progress", "Clean complete", "Invoiced", "Paid"].map(
                  (step, index) => (
                    <div className={index <= current ? "complete" : ""} key={step}>
                      <span>{index < current ? <Icon name="check" size={12} /> : index + 1}</span>
                      <small>{step}</small>
                    </div>
                  ),
                )}
              </div>
              {job.status === "Completed" && (
                <ClientRating
                  workspace={workspace}
                  clientId={clientId}
                  jobId={job.id}
                  save={save}
                />
              )}
            </article>
          );
        })}
        {!(sectionJobs as Workspace["jobs"]).length && <p className="form-hint">No {String(heading).toLowerCase()} yet.</p>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function PortalSchedule({
  role,
  workspace,
  jobs,
  save,
}: {
  role: PreviewRole;
  workspace: Workspace;
  jobs: Workspace["jobs"];
  save: Save;
}) {
  const cleanerId = workspace.team[0]?.id || "";
  const [monthCursor, setMonthCursor] = useState(() => {
    const base = jobs[0]?.date || today;
    return new Date(`${base.slice(0, 7)}-01T12:00:00`);
  });
  const monthStart = new Date(monthCursor.getFullYear(), monthCursor.getMonth(), 1);
  const leading = monthStart.getDay();
  const days = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: 42 }, (_, index) => index - leading + 1);
  return (
    <>
      <section className="portal-card cleaner-month-card">
        <div className="portal-card-heading">
          <div>
            <h2>{monthCursor.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2>
            <p>Select a scheduled day, then open a visit below for full instructions.</p>
          </div>
          <div className="month-nav">
            <button
              aria-label="Previous month"
              onClick={() =>
                setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1))
              }
            >
              <Icon name="chevron" size={16} className="reverse-icon" />
            </button>
            <button onClick={() => setMonthCursor(new Date())}>Today</button>
            <button
              aria-label="Next month"
              onClick={() =>
                setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1))
              }
            >
              <Icon name="chevron" size={16} />
            </button>
          </div>
        </div>
        <div className="cleaner-month-grid">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <strong className="month-weekday" key={day}>
              {day}
            </strong>
          ))}
          {cells.map((day, index) => {
            const inMonth = day > 0 && day <= days;
            const date = inMonth
              ? `${monthCursor.getFullYear()}-${String(monthCursor.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
              : "";
            const dayJobs = jobs.filter((job) => job.date === date);
            return (
              <div className={`cleaner-month-day ${date === today ? "today" : ""}`} key={index}>
                {inMonth && <span>{day}</span>}
                {dayJobs.slice(0, 2).map((job) => (
                  <a href={`#portal-visit-${job.id}`} key={job.id}>
                    {job.time} · {job.title}
                  </a>
                ))}
                {dayJobs.length > 2 && <small>+{dayJobs.length - 2} more</small>}
              </div>
            );
          })}
        </div>
      </section>
      <section className="portal-card">
        <div className="portal-card-heading">
          <div>
            <h2>{role === "Cleaner" ? "My upcoming schedule" : "Upcoming appointments"}</h2>
            <p>
              {role === "Cleaner"
                ? `Weekly digest: ${workspace.preferences.weeklyDigestDay || "Sunday"} · last-minute changes appear here.`
                : "Booking, arrival, and completion status in one place."}
            </p>
          </div>
        </div>
        <PortalVisitList
          role={role}
          workspace={workspace}
          jobs={jobs}
          save={save}
          cleanerId={cleanerId}
        />
      </section>
    </>
  );
}

function PortalVisitList({
  role,
  workspace,
  jobs,
  save,
  cleanerId,
}: {
  role: PreviewRole;
  workspace: Workspace;
  jobs: Workspace["jobs"];
  save: Save;
  cleanerId?: string;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [clock, setClock] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!jobs.length)
    return <Empty title="A clear schedule" text="There are no visits in this view." />;
  return (
    <div className="portal-visits">
      {jobs.map((job) => {
        const property = propertyFor(workspace, job);
        const members = workspace.team.filter((m) => assignedIds(job).includes(m.id));
        const activeEntry = cleanerId ? activeEntryFor(workspace, cleanerId, job.id) : undefined;
        return (
          <article
            id={`portal-visit-${job.id}`}
            key={job.id}
            className={activeEntry ? "live" : ""}
          >
            <div className="visit-date-block">
              <span>
                {job.date === today
                  ? "TODAY"
                  : new Date(`${job.date}T12:00:00`).toLocaleDateString("en-US", {
                      weekday: "short",
                    })}
              </span>
              <strong>{new Date(`${job.date}T12:00:00`).getDate()}</strong>
            </div>
            <div className="visit-main">
              <span className="eyebrow">
                {job.number} · {job.type}
              </span>
              <h3>{job.title}</h3>
              <p>
                <Icon name="pin" size={13} />
                {property?.name} · {property?.address}
              </p>
              <div className="portal-crew">
                {members.map((m) => (
                  <span key={m.id}>
                    <TeamPhoto member={m} size="small" />
                    {m.name}
                  </span>
                ))}
              </div>
              {job.type === "Vacation rental" && (
                <small>
                  Checkout {job.checkout || property?.checkout || "—"} · Check-in{" "}
                  {job.checkin || property?.checkin || "—"} · {job.guests || "—"} guests
                </small>
              )}
            </div>
            <div className="visit-actions">
              <Badge status={job.status} />
              <strong>
                {job.arrivalWindow
                  ? `${job.time} – ${job.arrivalEnd || job.time}`
                  : `Arrive at ${job.time}`}
              </strong>
              {role === "Cleaner" && (
                <button
                  className="button secondary"
                  onClick={() => setExpandedId(expandedId === job.id ? null : job.id)}
                >
                  {expandedId === job.id ? "Hide details" : "View visit"}
                </button>
              )}
              {role === "Cleaner" && job.date === today && job.status !== "Completed" && (
                <button
                  className="button primary"
                  onClick={() =>
                    {
                      if (!cleanerId) return;
                      if (!activeEntry) {
                        const next = clockIn(workspace, job.id, cleanerId);
                        save(next, next === workspace ? "You already have an active timer" : "Timer started");
                        return;
                      }
                      let next = clockOut(workspace, job.id, cleanerId);
                      const allFinished = assignedIds(job).every((memberId) =>
                        next.timeEntries.some(
                          (entry) => entry.jobId === job.id && entry.memberId === memberId && entry.clockOut,
                        ),
                      );
                      if (allFinished) next = completeVisit(next, job.id);
                      save(next, allFinished ? "Timer stopped and visit completed" : "Timer stopped");
                    }
                  }
                >
                  {activeEntry ? `Clock out · ${formatDuration(timeEntrySeconds(activeEntry, clock))}` : "Clock in"}
                </button>
              )}
              {role === "Client" && (
                <small>
                  {job.startedAt
                    ? "Cleaner is on site"
                    : job.status === "Completed"
                      ? "Clean complete"
                      : "Scheduled"}
                </small>
              )}
            </div>
            {role === "Cleaner" && expandedId === job.id && (
              <div className="cleaner-visit-detail">
                <div className="visit-detail-grid">
                  <div>
                    <span className="eyebrow">CLIENT & PROPERTY</span>
                    <strong>
                      {workspace.clients.find((client) => client.id === job.clientId)?.name}
                    </strong>
                    <p>{property?.address}</p>
                    <small>Client phone and email remain hidden.</small>
                  </div>
                  <div>
                    <span className="eyebrow">CLEAN TYPE</span>
                    <strong>{job.type}</strong>
                    <p>{job.request || "Standard service expectations apply."}</p>
                  </div>
                  <div>
                    <span className="eyebrow">DIRECTIONS & EXPECTATIONS</span>
                    <p>{job.jobInstructions || job.notes || "No additional directions."}</p>
                  </div>
                </div>
                <div className="visit-checklist">
                  <strong>Visit checklist</strong>
                  {(job.customChecklist?.length
                    ? job.customChecklist
                    : ["Complete scheduled clean"]
                  ).map((item) => (
                    <label key={item}>
                      <input type="checkbox" /> {item}
                    </label>
                  ))}
                </div>
                <div className="internal-note-warning">
                  <strong>SPECIAL JOB INSTRUCTIONS</strong>
                  <p>{job.jobInstructions || "No ongoing property instructions have been added."}</p>
                </div>
                <div className="secure-client-actions">
                  <button
                    className="button secondary"
                    onClick={() =>
                      window.alert("Secure call relay requires a connected telephony provider.")
                    }
                  >
                    <Icon name="phone" size={15} /> Call client securely
                  </button>
                  <button
                    className="button secondary"
                    onClick={() =>
                      window.alert("Message opens in-app only; SMS relay is not connected.")
                    }
                  >
                    <Icon name="message" size={15} /> Message client
                  </button>
                  <small>Contact details are never exposed. External relay is not connected.</small>
                </div>
                {members.filter((member) => member.id !== cleanerId).length > 0 && (
                  <div className="coworker-contact-list">
                    <strong>Coworkers on this visit</strong>
                    {members
                      .filter((member) => member.id !== cleanerId)
                      .map((member) => (
                        <div key={member.id}>
                          <TeamPhoto member={member} />
                          <span>
                            <strong>{member.name}</strong>
                            <small>
                              {member.phone || "No phone added"} · {member.email}
                            </small>
                          </span>
                          {member.phone && <a href={`tel:${member.phone}`}>Call</a>}
                          <a href={`mailto:${member.email}`}>Email</a>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function PortalMessages({
  role,
  workspace,
  jobs,
  send,
}: {
  role: PreviewRole;
  workspace: Workspace;
  jobs: Workspace["jobs"];
  send: (jobId: string, body: string) => void;
}) {
  const [jobId, setJobId] = useState(jobs[0]?.id || "");
  const [body, setBody] = useState("");
  const visibleJobs = role === "Cleaner" ? jobs.filter((job) => job.date === today) : jobs;
  const messages = workspace.messages.filter((message) => message.threadId === jobId);
  return (
    <div className="messaging-layout">
      <aside>
        <h2>Visit conversations</h2>
        {visibleJobs.map((job) => (
          <button
            className={job.id === jobId ? "active" : ""}
            onClick={() => setJobId(job.id)}
            key={job.id}
          >
            <strong>{job.title}</strong>
            <small>{job.date ? readableDate(job.date) : "Unscheduled"} · Shared with admin</small>
          </button>
        ))}
        {!visibleJobs.length && <p>No conversations available.</p>}
      </aside>
      <section className="portal-card message-thread">
        <div className="message-privacy">
          <Icon name="shield" size={15} />
          {role === "Cleaner"
            ? "You can message clients only for visits scheduled today. Client phone and email are hidden."
            : "Your cleaner and the admin can see this visit conversation."}
        </div>
        <div className="message-list">
          {messages.length ? (
            messages.map((message) => (
              <div
                className={`message-bubble ${message.sender === "Admin" ? "admin-message" : ""}`}
                key={message.id}
              >
                <strong>{message.sender}</strong>
                <p>{message.body}</p>
                <small>
                  {new Date(message.createdAt).toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </small>
              </div>
            ))
          ) : (
            <Empty
              title="A shared conversation"
              text="Messages for this visit will appear here for the client, assigned cleaner, and admin."
            />
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(jobId, body);
            setBody("");
          }}
        >
          <input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write a message…"
            disabled={!jobId}
          />
          <button className="button primary" disabled={!jobId || !body.trim()}>
            Send
          </button>
        </form>
        <p className="form-hint">
          Test workspace: messages save in-app only. SMS, email, notifications, and masked phone
          relay are not connected.
        </p>
      </section>
    </div>
  );
}

function CleanerPerformance({
  workspace,
  cleanerId,
}: {
  workspace: Workspace;
  cleanerId: string;
}) {
  const completedEntries = workspace.timeEntries.filter(
    (entry) => entry.memberId === cleanerId && entry.clockOut,
  );
  const jobs = workspace.jobs.filter(
    (job) =>
      assignedIds(job).includes(cleanerId) &&
      workspace.timeEntries.some(
        (entry) => entry.jobId === job.id && entry.memberId === cleanerId && entry.clockOut,
      ),
  );
  const totalSeconds = completedEntries.reduce((sum, entry) => sum + timeEntrySeconds(entry), 0);
  const ratings = workspace.feedback.filter((item) => item.memberId === cleanerId);
  return (
    <>
      <div className="portal-hero">
        <div>
          <span className="eyebrow">PERFORMANCE & QUALITY</span>
          <h1>Your work, in context<span>.</span></h1>
          <p>Time benchmarks use comparable completed work and always show their sample size.</p>
        </div>
      </div>
      <div className="portal-metrics">
        <div><span>Jobs timed</span><strong>{jobs.length}</strong></div>
        <div><span>Total hours</span><strong>{formatDuration(totalSeconds)}</strong></div>
        <div><span>Client feedback</span><strong>{ratings.length}</strong></div>
      </div>
      <section className="portal-card">
        <div className="portal-card-heading">
          <div>
            <h2>Comparable visit times</h2>
            <p>Speed is one signal only. Quality ratings and job scope should be reviewed together.</p>
          </div>
        </div>
        <div className="performance-list">
          {jobs.map((job) => {
            const own = workspace.timeEntries
              .filter((entry) => entry.jobId === job.id && entry.memberId === cleanerId && entry.clockOut)
              .reduce((sum, entry) => sum + timeEntrySeconds(entry), 0);
            const benchmark = comparableAverageSeconds(workspace, job);
            return (
              <div key={job.id}>
                <span><strong>{job.title}</strong><small>{job.type} · {readableDate(job.date)}</small></span>
                <span><small>Your time</small><strong>{formatDuration(own)}</strong></span>
                <span>
                  <small>Historical benchmark</small>
                  <strong>{benchmark.sampleSize ? formatDuration(benchmark.seconds) : "Not enough data"}</strong>
                  <small>{benchmark.sampleSize} comparable jobs</small>
                </span>
              </div>
            );
          })}
          {!jobs.length && <Empty title="No completed time entries yet" text="Your timed visits will appear here after clock-out." />}
        </div>
      </section>
      <section className="portal-card">
        <div className="portal-card-heading"><div><h2>Team feedback</h2><p>Client identities are minimized in this team view.</p></div></div>
        <div className="feedback-list">
          {workspace.feedback.map((item) => (
            <div key={item.id}>
              <Badge status={item.rating} />
              <span>
                <strong>{workspace.team.find((member) => member.id === item.memberId)?.name || "Cleaner"}</strong>
                <small>{new Date(item.createdAt).toLocaleDateString()} · {item.note || "No written note"}</small>
              </span>
            </div>
          ))}
          {!workspace.feedback.length && <p className="form-hint">No client feedback has been submitted.</p>}
        </div>
      </section>
    </>
  );
}

function ClientRating({
  workspace,
  clientId,
  jobId,
  save,
}: {
  workspace: Workspace;
  clientId: string;
  jobId: string;
  save: Save;
}) {
  const job = workspace.jobs.find((item) => item.id === jobId);
  const crew = workspace.team.filter((member) => job && assignedIds(job).includes(member.id));
  const existing = workspace.feedback.filter(
    (item) => item.clientId === clientId && item.jobId === jobId,
  );
  const [rating, setRating] = useState<"Unhappy" | "Neutral" | "Happy" | "">("");
  const [note, setNote] = useState("");
  if (existing.length) {
    return (
      <div className="submitted-rating">
        <strong>Your feedback</strong>
        {existing.map((item) => (
          <span key={item.id}>{item.rating} · {workspace.team.find((member) => member.id === item.memberId)?.name}{item.note ? ` — ${item.note}` : ""}</span>
        ))}
      </div>
    );
  }
  return (
    <form
      className="client-rating"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!rating || !crew.length) return;
        await save(
          {
            ...workspace,
            feedback: [
              ...workspace.feedback,
              ...crew.map((member) => ({
                id: crypto.randomUUID(),
                clientId,
                jobId,
                memberId: member.id,
                rating,
                note: note.trim(),
                createdAt: new Date().toISOString(),
              })),
            ],
          },
          "Thank you for your feedback",
        );
      }}
    >
      <strong>How did your clean go?</strong>
      <div className="rating-options">
        {[
          ["Unhappy", "☹️"],
          ["Neutral", "😐"],
          ["Happy", "😊"],
        ].map(([value, face]) => (
          <button
            type="button"
            className={rating === value ? "selected" : ""}
            onClick={() => setRating(value as typeof rating)}
            key={value}
          >
            <span>{face}</span>{value}
          </button>
        ))}
      </div>
      <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Optional note about your experience" />
      <button className="button secondary" disabled={!rating}>Submit feedback</button>
    </form>
  );
}

function ClientTeam({ workspace, clientId }: { workspace: Workspace; clientId: string }) {
  const [openId, setOpenId] = useState("");
  if (!workspace.preferences.cleanerProfilesVisible) return null;
  const memberIds = new Set(
    workspace.jobs.filter((job) => job.clientId === clientId).flatMap(assignedIds),
  );
  const team = workspace.team.filter((member) => memberIds.has(member.id));
  return (
    <section className="portal-card">
      <div className="portal-card-heading">
        <div><h2>Cleaners who have served you</h2><p>Meet your cleaning team and view available tipping options.</p></div>
      </div>
      <div className="client-team-list">
        {team.map((member) => (
          <article key={member.id}>
            <TeamPhoto member={member} size="large" />
            <span><strong>{member.name}</strong><small>{member.bio || member.role}</small></span>
            <button className="button secondary" onClick={() => setOpenId(openId === member.id ? "" : member.id)}>View profile</button>
            {openId === member.id && (
              <div>
                <p>{member.bio || "This cleaner has not added a biography yet."}</p>
                <small>{workspace.jobs.filter((job) => job.clientId === clientId && assignedIds(job).includes(member.id) && job.status === "Completed").length} completed visits for you</small>
                {workspace.preferences.tippingMode?.includes("Direct") && member.tipMethods?.map((method) => (
                  <a href={method.value.startsWith("http") ? method.value : undefined} target="_blank" rel="noreferrer" key={method.id}>
                    Tip via {method.provider} · {method.label}
                  </a>
                ))}
                {workspace.preferences.tippingMode?.includes("Direct") && (
                  <small>Direct tips are paid outside Clenova and are not marked paid here.</small>
                )}
              </div>
            )}
          </article>
        ))}
        {!team.length && <p className="form-hint">Your cleaning team will appear after a cleaner is assigned.</p>}
      </div>
    </section>
  );
}

function CleanerAvailability({
  workspace,
  cleanerId,
  save,
}: {
  workspace: Workspace;
  cleanerId: string;
  save: Save;
}) {
  const member = workspace.team.find((item) => item.id === cleanerId);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const min = new Date(Date.now() + 7 * 86400000);
  const minDate = min.toISOString().slice(0, 10);
  return (
    <section className="portal-card availability-request">
      <div className="portal-card-heading">
        <div>
          <h2>Request time off</h2>
          <p>
            Cleaner requests must begin more than 7 days ahead. Admin can override closer dates.
          </p>
        </div>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!member || start < minDate || end < start) return;
          const requestId = crypto.randomUUID();
          await save(
            {
              ...workspace,
              availabilityRequests: [
                ...workspace.availabilityRequests,
                {
                  id: requestId,
                  memberId: member.id,
                  kind: "Unavailable",
                  start,
                  end,
                  reason,
                  status: "Pending",
                  createdAt: new Date().toISOString(),
                },
              ],
              tasks: [
                ...workspace.tasks,
                {
                  id: crypto.randomUUID(),
                  title: `Review availability request from ${member.name}`,
                  assigneeId: "",
                  dueDate: today,
                  status: "Open",
                  notes: `${readableDate(start)} – ${readableDate(end)}${reason ? ` · ${reason}` : ""}`,
                  relatedType: "availability",
                  relatedId: requestId,
                },
              ],
            },
            "Time-off request submitted for approval",
          );
          setStart("");
          setEnd("");
          setReason("");
        }}
      >
        <label>
          From
          <input
            type="date"
            min={minDate}
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required
          />
        </label>
        <label>
          Through
          <input
            type="date"
            min={start || minDate}
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            required
          />
        </label>
        <label>
          Reason
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional"
          />
        </label>
        <button className="button primary">Request dates</button>
      </form>
      <div className="timeoff-list">
        {workspace.availabilityRequests.filter((request) => request.memberId === cleanerId).map((range) => (
          <div key={range.id}>
            <Icon name="calendar" size={16} />
            <span>
              <strong>
                {readableDate(range.start)} – {readableDate(range.end)}
              </strong>
              <small>{range.reason || "No reason added"} · Visible to admin</small>
            </span>
            <Badge status={range.status} />
          </div>
        ))}
      </div>
    </section>
  );
}

function ClientInvoices({ workspace, clientId }: { workspace: Workspace; clientId: string }) {
  const [openId, setOpenId] = useState("");
  const invoices = workspace.invoices.filter(
    (invoice) =>
      invoice.clientId === clientId ||
      workspace.jobs.find((job) => job.id === invoice.jobId)?.clientId === clientId,
  );
  return (
    <section className="portal-card">
      <div className="portal-card-heading">
        <div>
          <h2>Invoices & payments</h2>
          <p>Payment choices will appear when a payment provider is connected.</p>
        </div>
      </div>
      <div className="portal-invoices">
        {invoices.map((invoice) => {
          const status = invoiceStatus(invoice, workspace.payments);
          const payments = workspace.payments.filter((payment) => payment.invoiceId === invoice.id);
          return <div key={invoice.id} className="portal-invoice-record">
            <span>
              <strong>{invoice.id}</strong>
              <small>
                {readableDate(invoice.date)} ·{" "}
                {invoice.description ||
                  workspace.jobs.find((job) => job.id === invoice.jobId)?.title}
              </small>
            </span>
            <Badge status={status} />
            <strong>{money(invoice.amount)}</strong>
            <button className="button secondary" onClick={() => setOpenId(openId === invoice.id ? "" : invoice.id)}>
              {openId === invoice.id ? "Hide details" : "View invoice"}
            </button>
            {openId === invoice.id && (
              <div className="portal-invoice-detail">
                <p>{invoice.description || "Cleaning service"}</p>
                <strong>Balance {money(invoiceBalance(invoice, workspace.payments))}</strong>
                {payments.map((payment) => (
                  <small key={payment.id}>{readableDate(payment.date)} · {money(payment.amount)} · {payment.method} · {payment.status}</small>
                ))}
                {status !== "Paid" && (
                  <button
                    className="button primary"
                    onClick={() => window.alert("Online payment requires a connected processor and hosted checkout. No payment was attempted.")}
                  >
                    Pay securely
                  </button>
                )}
              </div>
            )}
          </div>
        })}
        {!invoices.length && (
          <Empty title="Nothing due" text="Invoices for your completed visits will appear here." />
        )}
      </div>
      <div className="payment-method-preview">
        {["Card", "ACH", "Check", "Venmo / Zelle"].map((method) => (
          <span key={method}>
            <Icon name={method === "Check" ? "file" : "dollar"} size={15} />
            {method}
          </span>
        ))}
      </div>
      <p className="form-hint">
        Card saving requires explicit client consent and provider-hosted fields. No card information
        is collected in this test.
      </p>
    </section>
  );
}

export function PipelineView({
  type,
  workspace,
  save,
}: {
  type: "Pipeline" | "Talent" | "Tasks";
  workspace: Workspace;
  save: Save;
}) {
  const [showAdd, setShowAdd] = useState(false);
  if (type === "Pipeline")
    return (
      <section className="card pipeline-page">
        <div className="list-toolbar">
          <div>
            <h2>
              Client pipeline <span className="count">{workspace.requests.length}</span>
            </h2>
            <p className="muted">Request → Quote → Job → Invoice → Closed</p>
          </div>
          <button className="button primary" onClick={() => setShowAdd(!showAdd)}>
            <Icon name="plus" size={15} />
            New request
          </button>
        </div>
        {showAdd && (
          <RequestForm workspace={workspace} save={save} done={() => setShowAdd(false)} />
        )}
        <div className="pipeline-board">
          {["Request", "Quote", "Job", "Invoice", "Closed"].map((status) => (
            <section key={status}>
              <header>
                <strong>{status}</strong>
                <span>{workspace.requests.filter((r) => r.status === status).length}</span>
              </header>
              {workspace.requests
                .filter((r) => r.status === status)
                .map((request) => (
                  <article key={request.id}>
                    <span className="source-tag">{request.source}</span>
                    <h3>{request.clientName}</h3>
                    <p>{request.service}</p>
                    <small>
                      {workspace.team.find((m) => m.id === request.assigneeId)?.name ||
                        "Unassigned"}{" "}
                      · {readableDate(request.createdAt)}
                    </small>
                    <select
                      value={request.status}
                      onChange={(e) =>
                        save(
                          {
                            ...workspace,
                            requests: workspace.requests.map((r) =>
                              r.id === request.id ? { ...r, status: e.target.value } : r,
                            ),
                          },
                          "Request moved",
                        )
                      }
                    >
                      {["Request", "Quote", "Job", "Invoice", "Closed"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </article>
                ))}
            </section>
          ))}
        </div>
        <div className="post-sale-tracking">
          <h3>After the sale</h3>
          {["5-star Google review received", "Thank-you letter mailed", "6-month happy call"].map(
            (item) => (
              <span key={item}>
                <input type="checkbox" />
                {item}
              </span>
            ),
          )}
        </div>
      </section>
    );
  if (type === "Tasks")
    return (
      <section className="card pipeline-page">
        <div className="list-toolbar">
          <h2>
            Tasks <span className="count">{workspace.tasks.length}</span>
          </h2>
          <button className="button primary" onClick={() => setShowAdd(!showAdd)}>
            <Icon name="plus" size={15} />
            New task
          </button>
        </div>
        {showAdd && <TaskForm workspace={workspace} save={save} done={() => setShowAdd(false)} />}
        <div className="task-register">
          {workspace.tasks.map((task) => (
            <label key={task.id}>
              <input
                type="checkbox"
                checked={task.status === "Completed"}
                onChange={(e) =>
                  save(
                    {
                      ...workspace,
                      tasks: workspace.tasks.map((t) =>
                        t.id === task.id
                          ? { ...t, status: e.target.checked ? "Completed" : "Open" }
                          : t,
                      ),
                    },
                    "Task updated",
                  )
                }
              />
              <span>
                <strong>{task.title}</strong>
                <small>
                  {task.dueDate ? `Due ${readableDate(task.dueDate)}` : "No due date"} ·{" "}
                  {workspace.team.find((m) => m.id === task.assigneeId)?.name || "Admin"}
                </small>
              </span>
              <Badge status={task.status} />
            </label>
          ))}
        </div>
      </section>
    );
  return (
    <section className="card pipeline-page">
      <div className="list-toolbar">
        <div>
          <h2>
            Talent pool <span className="count">{workspace.talent.length}</span>
          </h2>
          <p className="muted">Google Forms, Indeed, and manual entry · imports not connected</p>
        </div>
        <button className="button primary" onClick={() => setShowAdd(!showAdd)}>
          <Icon name="plus" size={15} />
          Add talent
        </button>
      </div>
      {showAdd && <TalentForm workspace={workspace} save={save} done={() => setShowAdd(false)} />}
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Candidate</th>
              <th>Source</th>
              <th>Status</th>
              <th>Outcome / notes</th>
            </tr>
          </thead>
          <tbody>
            {workspace.talent.map((person) => (
              <tr key={person.id}>
                <td>
                  <strong>{person.name}</strong>
                  <small>
                    {person.email} · {person.phone}
                  </small>
                </td>
                <td>
                  <a
                    className="table-client-link"
                    href={person.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {person.source}
                    <Icon name="up" size={11} />
                  </a>
                </td>
                <td>
                  <select
                    value={person.status}
                    onChange={(e) =>
                      save(
                        {
                          ...workspace,
                          talent: workspace.talent.map((t) =>
                            t.id === person.id ? { ...t, status: e.target.value } : t,
                          ),
                        },
                        "Talent status updated",
                      )
                    }
                  >
                    {[
                      "New Talent",
                      "Under review",
                      "Interviewed",
                      "Not selected",
                      "Keep in touch",
                      "Hired",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    value={person.reason || person.notes}
                    onChange={(e) =>
                      save(
                        {
                          ...workspace,
                          talent: workspace.talent.map((t) =>
                            t.id === person.id ? { ...t, reason: e.target.value } : t,
                          ),
                        },
                        "Talent notes updated",
                      )
                    }
                    placeholder="Reason or special notes"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function RequestForm({
  workspace,
  save,
  done,
}: {
  workspace: Workspace;
  save: Save;
  done: () => void;
}) {
  return (
    <form
      className="inline-create-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const request: RequestLead = {
          id: crypto.randomUUID(),
          clientName: String(f.get("name")),
          email: String(f.get("email")),
          phone: String(f.get("phone")),
          source: String(f.get("source")),
          service: String(f.get("service")),
          status: "Request",
          assigneeId: String(f.get("assignee")),
          createdAt: today,
          notes: String(f.get("notes")),
        };
        const task: Task = {
          id: crypto.randomUUID(),
          title: `Follow up with ${request.clientName}`,
          assigneeId: request.assigneeId,
          dueDate: today,
          status: "Open",
          notes: "Automatically created from request",
          relatedType: "request",
          relatedId: request.id,
        };
        if (
          await save(
            {
              ...workspace,
              requests: [...workspace.requests, request],
              tasks: [...workspace.tasks, task],
            },
            "Request and follow-up task created",
          )
        )
          done();
      }}
    >
      <input name="name" required placeholder="Client name" />
      <input name="email" type="email" placeholder="Email" />
      <input name="phone" placeholder="Phone" />
      <select name="source">
        <option>Website form</option>
        <option>Thumbtack</option>
        <option>Manual</option>
      </select>
      <input name="service" required placeholder="Requested service" />
      <select name="assignee">
        <option value="">Admin</option>
        {workspace.team.map((m) => (
          <option value={m.id} key={m.id}>
            {m.name}
          </option>
        ))}
      </select>
      <input name="notes" placeholder="Notes" />
      <button className="button primary">Create request</button>
    </form>
  );
}
function TaskForm({
  workspace,
  save,
  done,
}: {
  workspace: Workspace;
  save: Save;
  done: () => void;
}) {
  return (
    <form
      className="inline-create-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const task: Task = {
          id: crypto.randomUUID(),
          title: String(f.get("title")),
          assigneeId: String(f.get("assignee")),
          dueDate: String(f.get("due")),
          status: "Open",
          notes: String(f.get("notes")),
        };
        if (await save({ ...workspace, tasks: [...workspace.tasks, task] }, "Task created")) done();
      }}
    >
      <input name="title" required placeholder="Task to complete" />
      <select name="assignee">
        <option value="">Admin</option>
        {workspace.team.map((m) => (
          <option value={m.id} key={m.id}>
            {m.name}
          </option>
        ))}
      </select>
      <input name="due" type="date" />
      <input name="notes" placeholder="Notes" />
      <button className="button primary">Create task</button>
    </form>
  );
}
function TalentForm({
  workspace,
  save,
  done,
}: {
  workspace: Workspace;
  save: Save;
  done: () => void;
}) {
  return (
    <form
      className="inline-create-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const person: Talent = {
          id: crypto.randomUUID(),
          name: String(f.get("name")),
          email: String(f.get("email")),
          phone: String(f.get("phone")),
          source: String(f.get("source")),
          sourceUrl: String(f.get("url")),
          status: "New Talent",
          reason: "",
          notes: String(f.get("notes")),
        };
        if (await save({ ...workspace, talent: [...workspace.talent, person] }, "Talent added"))
          done();
      }}
    >
      <input name="name" required placeholder="Full name" />
      <input name="email" type="email" placeholder="Email" />
      <input name="phone" placeholder="Phone" />
      <select name="source">
        <option>Website form</option>
        <option>Indeed</option>
        <option>Google Form</option>
        <option>Manual</option>
      </select>
      <input name="url" type="url" placeholder="Source link" />
      <input name="notes" placeholder="Notes" />
      <button className="button primary">Add talent</button>
    </form>
  );
}