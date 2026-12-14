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