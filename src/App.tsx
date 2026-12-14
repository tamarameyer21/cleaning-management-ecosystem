import { useEffect, useState } from "react";
import { Icon } from "./Icons";
import { Avatar, Badge, Empty, Modal } from "./ui";
import { ClientEditor, JobEditor, MemberEditor, VisitEditor, DocumentEditor } from "./CRMForms";
import { Schedule, JobsRegister, AutomationSettings } from "./CRMViews";
import { PipelineView, PortalPreview, RoleSwitcher, type PreviewRole } from "./PortalViews";
import { OperationsView } from "./OperationsView";
import {
  dateKey,
  demoWorkspace,
  emptyWorkspace,
  money,
  readableDate,
  today,
  type Client,
  type Job,
  assignedIds,
  propertyFor,
  actionLabels,
  groupId,
  adminAlerts,
  type Workspace,
} from "./data";
import {
  authenticate,
  getSession,
  loadWorkspace,
  saveWorkspace,
  storeSession,
  type Session,
} from "./api";

const navigation = [
  { name: "Overview", icon: "grid" },
  { name: "Schedule", icon: "calendar" },
  { name: "Clients", icon: "users" },
  { name: "Jobs", icon: "bag" },
  { name: "Quotes", icon: "file" },
  { name: "Invoices", icon: "file" },
  { name: "Team", icon: "users" },
  { name: "Operations", icon: "clock" },
  { name: "Tasks", icon: "check" },
  { name: "Pipeline", icon: "message" },
  { name: "Talent", icon: "spark" },
];
const timeLabel = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};
export default function App() {
  const [workspace, setWorkspace] = useState<Workspace>(demoWorkspace);
  const [session, setSession] = useState<Session | null>(getSession);
  const [page, setPage] = useState("Overview");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All jobs");
  const [modal, setModal] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<string | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!!session);
  const [loadError, setLoadError] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [teamFilter, setTeamFilter] = useState("all");
  const [quoteDate, setQuoteDate] = useState("");
  const [previewRole, setPreviewRole] = useState<PreviewRole>("Admin");
  const [quickMenu, setQuickMenu] = useState(false);
  const [company, setCompany] = useState(workspace.company);
  const [alertClock, setAlertClock] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setAlertClock(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);
  const alerts = adminAlerts(workspace, alertClock);
  useEffect(() => {
    setCompany(workspace.company);
  }, [workspace.company]);
  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setLoadError("");
    loadWorkspace()
      .then((data) => {
        if (active) setWorkspace(data || emptyWorkspace());
      })
      .catch((err) => {
        if (active) setLoadError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 5500);
    return () => clearTimeout(timeout);
  }, [notice]);
  const closeModal = () => {
    setModal(null);
    setSelectedJob(null);
    setSelectedClient(null);
  };
  async function commit(next: Workspace, message: string) {
    if (saving || loading || loadError) return false;
    if (!session) {
      setWorkspace(next);
      setNotice(`${message} · preview only`);
      return true;
    }
    setSaving(true);
    try {
      await saveWorkspace(next);
      setWorkspace(next);
      setNotice(message);
      return true;
    } catch (err) {
      setNotice(`Not saved: ${(err as Error).message}`);
      return false;
    } finally {
      setSaving(false);
    }
  }
  const navigate = (name: string) => {
    setPage(name);
    setQuery("");
    setFilter("All jobs");
    setMobileMenu(false);
  };
  const clientFor = (job: Job) => workspace.clients.find((c) => c.id === job.clientId);
  const memberFor = (job: Job) => workspace.team.find((m) => assignedIds(job).includes(m.id));
  const openClient = (id: string) => {
    setSelectedJob(null);
    setSelectedClient(workspace.clients.find((c) => c.id === id) || null);
    setModal("client");
  };
  const jobsToday = workspace.jobs
    .filter((j) => j.date === today)
    .sort((a, b) => a.time.localeCompare(b.time));
  const completedToday = jobsToday.filter((j) => j.status === "Completed").length;
  const matches = (job: Job) =>
    `${job.title} ${clientFor(job)?.name} ${propertyFor(workspace, job)?.address} ${memberFor(job)?.name}`
      .toLowerCase()
      .includes(query.toLowerCase()) &&
    (filter === "All jobs" || job.status === filter);
  const visibleJobs = (page === "Overview" ? jobsToday : workspace.jobs)
    .filter(matches)
    .sort((a, b) =>
      page === "Overview"
        ? a.time.localeCompare(b.time)
        : `${b.date}${a.time}`.localeCompare(`${a.date}${b.time}`),
    );
  const now = new Date();
  const currentMonday = new Date(now);
  currentMonday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const revenueDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(currentMonday);
    d.setDate(d.getDate() + i);
    return {
      label: d.toLocaleDateString("en", { weekday: "narrow" }),
      value: workspace.jobs.filter((j) => j.date === dateKey(d)).reduce((a, j) => a + j.price, 0),
      today: dateKey(d) === today,
    };
  });
  const booked = revenueDays.reduce((a, d) => a + d.value, 0);
  const detailJob = workspace.jobs.find((j) => j.id === selectedJob);
  if (previewRole !== "Admin") {
    return (
      <PortalPreview
        role={previewRole}
        setRole={(role) => {
          setPreviewRole(role);
          setPage("Overview");
        }}
        workspace={workspace}
        save={commit}
      />
    );
  }

  function jobTable(jobs: Job[], compact = false) {
    return jobs.length ? (
      <div className="table-scroll">
        <table className={`data-table jobs-table ${compact ? "compact" : ""}`}>
          <thead>
            <tr>
              <th>Job / project</th>
              {!compact && <th>Date</th>}
              <th>Arrival</th>
              <th>Assigned to</th>
              <th>Status</th>
              <th className="text-right">Amount</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => {
              const client = clientFor(job),
                member = memberFor(job);
              return (
                <tr
                  key={job.id}
                  onClick={() => setSelectedJob(job.id)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setSelectedJob(job.id);
                  }}
                  aria-label={`View ${job.title}`}
                >
                  <td>
                    <div className="job-name">
                      <span
                        className={`property-icon ${job.type === "Vacation rental" ? "sand" : job.type === "Commercial" ? "purple" : ""}`}
                      >
                        <Icon name={job.type === "Commercial" ? "building" : "home"} size={19} />
                      </span>
                      <span>
                        <strong>{job.title}</strong>
                        <small>
                          <button
                            className="table-client-link"
                            onClick={(e) => {
                              e.stopPropagation();
                              openClient(job.clientId);
                            }}
                            onKeyDown={(e) => e.stopPropagation()}
                          >
                            {client?.name || "Unknown client"}
                          </button>
                          <span className="dot-separator">·</span>
                          {job.type}
                        </small>
                      </span>
                    </div>
                  </td>
                  {!compact && <td className="nowrap">{readableDate(job.date)}</td>}
                  <td className="nowrap time-cell">
                    {timeLabel(job.time)}
                    <small>
                      {job.duration} hr{job.duration !== 1 ? "s" : ""}
                    </small>
                  </td>
                  <td>
                    <span className="assigned">
                      {member ? (
                        <>
                          <Avatar name={member.name} color={member.color} small />
                          <span>
                            {assignedIds(job).length > 1
                              ? `${member.name.split(" ")[0]} +${assignedIds(job).length - 1}`
                              : `${member.name.split(" ")[0]} ${member.name.split(" ")[1]?.[0] || ""}.`}
                          </span>
                        </>
                      ) : (
                        <span className="muted">Unassigned</span>
                      )}
                    </span>
                  </td>
                  <td>
                    <Badge status={job.status} />
                  </td>
                  <td className="text-right amount">{money(job.price)}</td>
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
      <Empty
        title="A little breathing room"
        text={
          query || filter !== "All jobs"
            ? "No jobs match these filters. Try a different search."
            : "No jobs scheduled here yet. Add a job to get started."
        }
        action={
          <button className="button secondary" onClick={() => setModal("job")}>
            <Icon name="plus" size={16} />
            New job
          </button>
        }
      />
    );
  }

  return (
    <div className="app-shell">
      {mobileMenu && <div className="sidebar-backdrop" onClick={() => setMobileMenu(false)} />}
      <aside className={`sidebar ${mobileMenu ? "open" : ""}`}>
        <button className="brand" onClick={() => navigate("Overview")} aria-label="Tidy home">
          <span className="brand-symbol">
            <Icon name="spark" size={25} />
          </span>
          tidy<span className="brand-period">.</span>
        </button>
        <button
          className="workspace-switch"
          onClick={() => (session ? navigate("Settings") : setModal("auth"))}
        >
          <span className="workspace-logo">
            fs
            <span />
          </span>
          <span>
            <strong>{workspace.company}</strong>
            <small>{session ? "Your workspace" : "Preview workspace"}</small>
          </span>
          <Icon name="down" size={15} />
        </button>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          {navigation.map((item) => (
            <button
              key={item.name}
              className={`nav-item ${page === item.name ? "active" : ""}`}
              onClick={() => navigate(item.name)}
            >
              <Icon name={item.icon} size={19} />
              <span>{item.name}</span>
              {item.name === "Jobs" && (
                <span className="nav-count">
                  {workspace.jobs.filter((j) => j.status !== "Completed").length}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="nav-label growth-label">GROW YOUR BUSINESS</div>
        <button
          className={`nav-item ${page === "Marketplace" ? "active" : ""}`}
          onClick={() => navigate("Marketplace")}
        >
          <Icon name="spark" size={19} />
          <span>Lead marketplace</span>
          <span className="soon">SOON</span>
        </button>
        <div className="sidebar-bottom">
          {!session && (
            <div className="workspace-promo">
              <span className="promo-icon">
                <Icon name="leaf" size={22} />
              </span>
              <strong>Good work. Less busywork.</strong>
              <p>
                A little more organized.
                <br />A lot more room to grow.
              </p>
              <button onClick={() => setModal("auth")}>
                Set up your workspace
                <Icon name="arrow" size={15} />
              </button>
            </div>
          )}
          <button
            className={`nav-item ${page === "Settings" ? "active" : ""}`}
            onClick={() => navigate("Settings")}
          >
            <Icon name="settings" size={19} />
            <span>Settings</span>
          </button>
          <button className="nav-item" onClick={() => setModal("help")}>
            <Icon name="help" size={19} />
            <span>Help & getting started</span>
            <Icon name="up" size={14} />
          </button>
          <div className="profile">
            <Avatar name={session?.user.email || "Jamie Davis"} color="sand" />
            <span>
              <strong>{session ? session.user.email.split("@")[0] : "Jamie Davis"}</strong>
              <small>{session ? "Workspace owner" : "Sample business owner"}</small>
            </span>
            <button
              className="icon-button"
              aria-label={session ? "Sign out" : "Sign in"}
              onClick={() => {
                if (session) {
                  storeSession(null);
                  setSession(null);
                  setWorkspace(demoWorkspace());
                  setLoadError("");
                } else setModal("auth");
              }}
            >
              <Icon name={session ? "logout" : "down"} size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Open menu"
              onClick={() => setMobileMenu(true)}
            >
              <Icon name="menu" />
            </button>
            <span>Workspace</span>
            <Icon name="chevron" size={13} />
            <strong>{page}</strong>
          </div>
          <div className="topbar-right">
            <RoleSwitcher role={previewRole} setRole={setPreviewRole} compact />
            <span className="connection">
              <i />
              {session ? "Connected workspace" : "Sample workspace"}
            </span>
            <button
              className="icon-button notification-button"
              aria-label="View schedule reminders"
              onClick={() => setModal("notifications")}
            >
              <Icon name="bell" />
              {(alerts.length > 0 || jobsToday.some((j) => j.status === "Scheduled")) && <i />}
            </button>
            <span className="topbar-divider" />
            <button
              className="profile-button"
              aria-label="Account settings"
              onClick={() => (session ? navigate("Settings") : setModal("auth"))}
            >
              <Avatar name={session?.user.email || "Jamie Davis"} color="sand" small />
            </button>
          </div>
        </header>
        <main>
          {loading ? (
            <div className="loading">
              <span className="spinner" />
              Loading your workspace…
            </div>
          ) : loadError ? (
            <Empty
              title="We couldn’t open your workspace"
              text={loadError}
              action={
                <button className="button primary" onClick={() => setSession({ ...session! })}>
                  Try again
                </button>
              }
            />
          ) : (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">
                    {page === "Overview"
                      ? new Date().toLocaleDateString("en-US", {
                          weekday: "long",
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "YOUR BUSINESS, IN SYNC"}
                  </div>
                  <h1>
                    {page === "Overview" ? (
                      <>
                        {new Date().getHours() < 12
                          ? "Good morning"
                          : new Date().getHours() < 17
                            ? "Good afternoon"
                            : "Good evening"}
                        ,{" "}
                        {workspace.preferences.displayName ||
                          session?.user.email.split("@")[0] ||
                          "Jamie"}
                        <span className="heading-period">.</span>
                      </>
                    ) : page === "Schedule" ? (
                      "Your schedule. A little clearer."
                    ) : page === "Marketplace" ? (
                      "Your next opportunity awaits."
                    ) : page === "Settings" ? (
                      "Make yourself at home."
                    ) : (
                      `${page}, all in one place.`
                    )}
                  </h1>
                  <p>
                    {page === "Overview" ? (
                      <>Here’s what’s happening at {workspace.company} today.</>
                    ) : (
                      {
                        Schedule: "Every property. Every cleaner. One shared schedule.",
                        Clients: "Great relationships start with the little details.",
                        Jobs: "From the first booking to the final walkthrough.",
                        Quotes: "A confident first step toward your next job.",
                        Invoices: "Keep track of the work you’ve done and what it’s worth.",
                        Team: "Good people make a clean difference.",
                        Operations: "Accurate time, thoughtful feedback, and a clear team record.",
                        Marketplace: "Built for your next chapter. Coming in Phase 3.",
                        Settings: "The details that make this workspace yours.",
                      }[page]
                    )}
                  </p>
                </div>
                <div className="heading-actions">
                  {page === "Overview" && (
                    <>
                      <button
                        className="button secondary date-button"
                        onClick={() => navigate("Schedule")}
                      >
                        <Icon name="calendar" size={16} />
                        {new Date().toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </button>
                      <div
                        className="quick-add-wrap header-create-menu"
                        onMouseEnter={() => setQuickMenu(true)}
                        onMouseLeave={(event) => {
                          if (!event.currentTarget.contains(document.activeElement)) setQuickMenu(false);
                        }}
                        onBlur={(event) => {
                          if (!event.currentTarget.contains(event.relatedTarget)) setQuickMenu(false);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            event.currentTarget.querySelector("button")?.focus();
                            setQuickMenu(false);
                          }
                        }}
                      >
                        <button
                          className="button primary header-plus-button"
                          aria-label="Create something"
                          aria-expanded={quickMenu}
                          onClick={() => setQuickMenu(true)}
                        >
                          <Icon name="plus" size={18} />
                        </button>
                        {quickMenu && (
                          <div className="quick-add-menu">
                            {[
                              ["job", "bag", "Job / project"],
                              ["quote", "file", "Quote"],
                              ["invoice", "dollar", "Invoice"],
                              ["pickVisitJob", "calendar", "Visit for an existing job"],
                            ].map(([key, icon, label]) => (
                              <button
                                key={key}
                                onClick={() => {
                                  setQuickMenu(false);
                                  setSelectedClient(null);
                                  setModal(key);
                                }}
                              >
                                <Icon name={icon} size={15} />
                                {label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                  {!["Overview", "Marketplace", "Settings", "Operations"].includes(page) && (
                    <button
                      className="button primary"
                      onClick={() =>
                        setModal(
                          page === "Clients"
                            ? "client"
                            : page === "Team"
                              ? "member"
                              : page === "Quotes"
                                ? "quote"
                                : page === "Invoices"
                                  ? "invoice"
                                  : "job",
                        )
                      }
                    >
                      <Icon name="plus" size={17} />
                      {page === "Clients"
                        ? "Add client"
                        : page === "Team"
                          ? "Add team member"
                          : page === "Quotes"
                            ? "New quote"
                            : page === "Invoices"
                              ? "Create invoice"
                              : "New job"}
                    </button>
                  )}
                </div>
              </div>
              {page === "Overview" && (
                <>
                  <div className="metrics">
                    {[
                      {
                        name: "Visits today",
                        value: jobsToday.length,
                        icon: "bag",
                        note: `${jobsToday.filter((j) => j.status === "Scheduled").length} upcoming`,
                        tint: "green",
                        detail: "View schedule",
                        go: "Schedule",
                      },
                      {
                        name: "Booked this week",
                        value: money(booked),
                        icon: "dollar",
                        note: "Scheduled job value",
                        tint: "sand",
                        detail: "View jobs",
                        go: "Jobs",
                      },
                      {
                        name: "Draft invoices",
                        value: money(workspace.invoices.reduce((a, i) => a + i.amount, 0)),
                        icon: "file",
                        note: `${workspace.invoices.length} awaiting payment setup`,
                        tint: "lavender",
                        detail: "View invoices",
                        go: "Invoices",
                      },
                      {
                        name: "Team on the move",
                        value: new Set(jobsToday.flatMap(assignedIds)).size
                          .toString()
                          .padStart(2, "0"),
                        icon: "users",
                        note: `of ${workspace.team.length} team members assigned`,
                        tint: "blue",
                        detail: "View team",
                        go: "Team",
                      },
                    ].map((metric) => (
                      <button
                        className="metric-card"
                        key={metric.name}
                        onClick={() => navigate(metric.go)}
                      >
                        <div className="metric-top">
                          <span>{metric.name}</span>
                          <span className={`metric-icon ${metric.tint}`}>
                            <Icon name={metric.icon} size={18} />
                          </span>
                        </div>
                        <strong className="metric-value">{metric.value}</strong>
                        <div className="metric-bottom">
                          <span>
                            {metric.name === "Visits today" && <i className="status-dot" />}
                            {metric.note}
                          </span>
                          <Icon name="arrow" size={16} />
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="dashboard-grid">
                    <section className="card schedule-card">
                      <div className="card-heading">
                        <div>
                          <h2>
                            Today’s schedule <span className="count">{jobsToday.length}</span>
                          </h2>
                          <p>A good day starts with a clear plan.</p>
                        </div>
                        <button className="text-button" onClick={() => navigate("Schedule")}>
                          View calendar
                          <Icon name="arrow" size={15} />
                        </button>
                      </div>
                      <div className="table-toolbar">
                        <div className="tabs">
                          {["All jobs", "Scheduled", "In progress", "Completed"].map((tab) => (
                            <button
                              className={filter === tab ? "selected" : ""}
                              key={tab}
                              onClick={() => setFilter(tab)}
                            >
                              {tab}
                              {tab === "All jobs" && <span>{jobsToday.length}</span>}
                            </button>
                          ))}
                        </div>
                        <button
                          className="icon-button"
                          aria-label="Search jobs"
                          onClick={() => {
                            navigate("Jobs");
                          }}
                        >
                          <Icon name="search" size={18} />
                        </button>
                      </div>
                      {jobTable(visibleJobs, true)}
                      <div className="card-footer">
                        <span>
                          <span className="status-dot" />
                          {completedToday} of {jobsToday.length} jobs completed
                        </span>
                        <div className="mini-progress">
                          <span
                            style={{
                              width: `${jobsToday.length ? (completedToday / jobsToday.length) * 100 : 0}%`,
                            }}
                          />
                        </div>
                        <span className="completion-note">One clean at a time.</span>
                      </div>
                    </section>
                    <section className="card revenue-card">
                      <div className="card-heading">
                        <div>
                          <h2>Your week at a glance</h2>
                          <p>Booked revenue · this week</p>
                        </div>
                        <span className="subtle-icon">
                          <Icon name="dollar" size={18} />
                        </span>
                      </div>
                      <div className="revenue-value">
                        {money(booked)}
                        <span>
                          across{" "}
                          {
                            workspace.jobs.filter(
                              (j) =>
                                j.date >= dateKey(currentMonday) &&
                                j.date <=
                                  dateKey(
                                    new Date(
                                      currentMonday.getFullYear(),
                                      currentMonday.getMonth(),
                                      currentMonday.getDate() + 6,
                                    ),
                                  ),
                            ).length
                          }{" "}
                          jobs
                        </span>
                      </div>
                      <div className="chart">
                        {revenueDays.map((day, i) => (
                          <div className={`chart-column ${day.today ? "is-today" : ""}`} key={i}>
                            <div className="bar-track" title={`${day.label}: ${money(day.value)}`}>
                              <div
                                style={{
                                  height: `${day.value ? Math.max(8, (day.value / Math.max(...revenueDays.map((d) => d.value), 1)) * 100) : 3}%`,
                                }}
                              />
                            </div>
                            <span>{day.label}</span>
                            {day.today && <i />}
                          </div>
                        ))}
                      </div>
                      <div className="chart-legend">
                        <span />
                        <span>Scheduled job value</span>
                        <span className="legend-today" />
                        Today
                      </div>
                      <div className="revenue-tip">
                        <span className="tip-icon">
                          <Icon name="spark" size={18} />
                        </span>
                        <p>
                          A full calendar starts with a plan.
                          <br />
                          <strong>You’ve got this week covered.</strong>
                        </p>
                      </div>
                    </section>
                    <section className="card team-card">
                      <div className="card-heading">
                        <div>
                          <h2>Your people, in the loop</h2>
                          <p>A quick look at today’s team.</p>
                        </div>
                        <button className="text-button" onClick={() => navigate("Team")}>
                          View team
                          <Icon name="arrow" size={15} />
                        </button>
                      </div>
                      <div className="team-strip">
                        {workspace.team.slice(0, 4).map((member) => {
                          const jobs = jobsToday.filter((j) => assignedIds(j).includes(member.id));
                          return (
                            <button
                              className="team-summary"
                              key={member.id}
                              onClick={() => {
                                navigate("Schedule");
                                setTeamFilter(member.id);
                              }}
                            >
                              <Avatar name={member.name} color={member.color} />
                              <strong>{member.name}</strong>
                              <small>{member.role}</small>
                              <span>
                                <i className={`status-dot ${jobs.length ? "" : "gray"}`} />
                                {jobs.length ? `${jobs.length} jobs today` : "No jobs today"}
                              </span>
                            </button>
                          );
                        })}
                        {!workspace.team.length && (
                          <Empty
                            title="Better together"
                            text="Add your first team member to start assigning jobs."
                          />
                        )}
                      </div>
                    </section>
                    <section className="card dashboard-calendar">
                      <div className="card-heading">
                        <div>
                          <h2>This week, at a glance</h2>
                          <p>Click any visit to view or edit every detail.</p>
                        </div>
                        <button className="text-button" onClick={() => navigate("Schedule")}>
                          Full calendar <Icon name="arrow" size={14} />
                        </button>
                      </div>
                      <div className="dashboard-week">
                        {Array.from({ length: 7 }, (_, index) => {
                          const day = new Date(currentMonday);
                          day.setDate(day.getDate() + index);
                          const key = dateKey(day);
                          const visits = workspace.jobs
                            .filter((job) => job.date === key)
                            .sort((a, b) => a.time.localeCompare(b.time));
                          return (
                            <div className={key === today ? "today" : ""} key={key}>
                              <header>
                                <span>{day.toLocaleDateString("en-US", { weekday: "short" })}</span>
                                <strong>{day.getDate()}</strong>
                              </header>
                              {visits.slice(0, 3).map((visit) => (
                                <button
                                  key={visit.id}
                                  className={
                                    visit.type === "Vacation rental"
                                      ? "sand"
                                      : visit.type === "Commercial"
                                        ? "lavender"
                                        : "green"
                                  }
                                  onClick={() => setSelectedJob(visit.id)}
                                >
                                  <small>{visit.time}</small>
                                  <strong>{visit.title}</strong>
                                  <span>
                                    {workspace.team
                                      .filter((member) => assignedIds(visit).includes(member.id))
                                      .map((member) => `🐸 ${member.name.split(" ")[0]}`)
                                      .join(", ") || "Unassigned"}
                                  </span>
                                </button>
                              ))}
                              {visits.length > 3 && <small>+{visits.length - 3} more</small>}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  </div>
                  <section className="card workflow-section">
                    <div className="card-heading">
                      <div>
                        <h2>Your workflow, moving forward</h2>
                        <p>The next little thing that needs your attention.</p>
                      </div>
                    </div>
                    <div className="workflow-items">
                      <div>
                        <span className="subtle-icon">
                          <Icon name="message" size={18} />
                        </span>
                        <strong>Online inquiries</strong>
                        <small>Not connected</small>
                        <p>Online inquiry capture needs a form and routing setup.</p>
                      </div>
                      <button onClick={() => navigate("Quotes")}>
                        <span className="subtle-icon">
                          <Icon name="file" size={18} />
                        </span>
                        <strong>{workspace.quotes.length} quote drafts</strong>
                        <small>Ready to review</small>
                        <Icon name="arrow" size={16} />
                      </button>
                      <button onClick={() => navigate("Jobs")}>
                        <span className="subtle-icon">
                          <Icon name="bag" size={18} />
                        </span>
                        <strong>
                          {
                            workspace.jobs.filter((j) =>
                              actionLabels(workspace, j).some((f) => f !== "Notes"),
                            ).length
                          }{" "}
                          visits need attention
                        </strong>
                        <small>Tasks, requests & scheduling</small>
                        <Icon name="arrow" size={16} />
                      </button>
                      <button onClick={() => navigate("Invoices")}>
                        <span className="subtle-icon">
                          <Icon name="dollar" size={18} />
                        </span>
                        <strong>
                          {
                            workspace.jobs.filter(
                              (j) =>
                                j.status === "Completed" &&
                                !workspace.invoices.some((i) => i.jobId === j.id),
                            ).length
                          }{" "}
                          visits to invoice
                        </strong>
                        <small>Keep your billing moving</small>
                        <Icon name="arrow" size={16} />
                      </button>
                    </div>
                  </section>
                  <div className="bottom-note">
                    <Icon name="shield" size={14} />
                    {session
                      ? "Your workspace is saved securely to your account."
                      : "You’re exploring sample data. Create a workspace to save your own clients and jobs."}
                    {!session && (
                      <button onClick={() => setModal("auth")}>
                        Let’s make it yours
                        <Icon name="arrow" size={13} />
                      </button>
                    )}
                  </div>
                </>
              )}
              {page === "Jobs" && (
                <JobsRegister
                  workspace={workspace}
                  openJob={setSelectedJob}
                  openClient={openClient}
                  query={query}
                  setQuery={setQuery}
                />
              )}
              {page === "Schedule" && (
                <Schedule
                  workspace={workspace}
                  openJob={setSelectedJob}
                  newJob={(date) => setModal(`job:${date}`)}
                  selectedMember={teamFilter}
                  setSelectedMember={setTeamFilter}
                />
              )}
              {page === "Clients" && (
                <section className="card">
                  <div className="list-toolbar">
                    <h2>
                      All clients <span className="count">{workspace.clients.length}</span>
                    </h2>
                    <label className="search-field">
                      <Icon name="search" size={17} />
                      <input
                        placeholder="Search clients…"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </label>
                  </div>
                  {workspace.clients.length ? (
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Client</th>
                            <th>Property</th>
                            <th>Service type</th>
                            <th>Jobs</th>
                            <th>Contact</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {workspace.clients
                            .filter((c) =>
                              `${c.name} ${c.email} ${workspace.properties
                                .filter((p) => p.clientId === c.id)
                                .map((p) => p.address + " " + p.name)
                                .join(" ")}`
                                .toLowerCase()
                                .includes(query.toLowerCase()),
                            )
                            .map((client) => (
                              <tr
                                key={client.id}
                                onClick={() => {
                                  setSelectedClient(client);
                                  setModal("client");
                                }}
                                tabIndex={0}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    setSelectedClient(client);
                                    setModal("client");
                                  }
                                }}
                              >
                                <td>
                                  <div className="assigned">
                                    <Avatar name={client.name} />
                                    <strong>{client.name}</strong>
                                  </div>
                                </td>
                                <td>
                                  <span className="property-address">
                                    {
                                      workspace.properties.filter((p) => p.clientId === client.id)
                                        .length
                                    }{" "}
                                    properties
                                  </span>
                                  <small>
                                    {workspace.properties.find((p) => p.clientId === client.id)
                                      ?.address || "Add a property"}
                                  </small>
                                </td>
                                <td>
                                  <span className="type-label">
                                    {[
                                      ...new Set(
                                        workspace.properties
                                          .filter((p) => p.clientId === client.id)
                                          .map((p) => p.type),
                                      ),
                                    ].join(", ") || "Not set"}
                                  </span>
                                </td>
                                <td>
                                  {workspace.jobs.filter((j) => j.clientId === client.id).length}
                                </td>
                                <td>
                                  <span className="muted">
                                    {client.email || client.phone || "Not added"}
                                  </span>
                                </td>
                                <td>
                                  <Icon name="chevron" size={15} />
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                      {query &&
                        !workspace.clients.some((c) =>
                          `${c.name} ${c.email} ${workspace.properties
                            .filter((p) => p.clientId === c.id)
                            .map((p) => p.address + " " + p.name)
                            .join(" ")}`
                            .toLowerCase()
                            .includes(query.toLowerCase()),
                        ) && (
                          <Empty
                            title="No matching clients"
                            text="Try searching for a different name or property."
                          />
                        )}
                    </div>
                  ) : (
                    <Empty
                      title="Your first client is a fresh start"
                      text="Keep contacts, property details, and cleaning notes together."
                      action={
                        <button className="button primary" onClick={() => setModal("client")}>
                          Add your first client
                        </button>
                      }
                    />
                  )}
                </section>
              )}
              {page === "Team" && (
                <>
                  <div className="info-strip">
                    <Icon name="users" size={19} />
                    <div>
                      <strong>A place for everyone on your team.</strong>
                      <span>
                        These are assignment profiles. Team invitations and shared account access
                        are not enabled yet.
                      </span>
                    </div>
                  </div>
                  <div className="team-grid">
                    {workspace.team.map((member) => (
                      <section className="card member-card" key={member.id}>
                        <div className="member-top">
                          <Avatar name={member.name} color={member.color} />
                          <span className="type-label">🐸 Neat Freak</span>
                        </div>
                        <button
                          className="member-profile-title"
                          onClick={() => setModal(`member:${member.id}`)}
                        >
                          <h2>{member.name}</h2>
                          <Icon name="chevron" size={14} />
                        </button>
                        <p>{member.role}</p>
                        <button
                          className="text-button member-edit-link"
                          onClick={() => setModal(`member:${member.id}`)}
                        >
                          Edit profile & availability
                          <Icon name="calendar" size={12} />
                        </button>
                        {!!member.unavailable?.length && (
                          <span className="unavailable-label">
                            {member.unavailable.length} unavailable date ranges
                          </span>
                        )}
                        <div className="member-stats">
                          <span>
                            <strong>
                              {
                                workspace.jobs.filter(
                                  (j) => assignedIds(j).includes(member.id) && j.date === today,
                                ).length
                              }
                            </strong>
                            Visits today
                          </span>
                          <span>
                            <strong>
                              {
                                workspace.jobs.filter(
                                  (j) =>
                                    assignedIds(j).includes(member.id) && j.status === "Completed",
                                ).length
                              }
                            </strong>
                            Completed jobs
                          </span>
                        </div>
                        <button
                          className="button secondary"
                          onClick={() => {
                            navigate("Schedule");
                            setTeamFilter(member.id);
                          }}
                        >
                          View schedule
                          <Icon name="arrow" size={15} />
                        </button>
                      </section>
                    ))}
                    {!workspace.team.length && (
                      <section className="card">
                        <Empty
                          title="Meet your future team"
                          text="Add cleaner profiles and give every job a clear owner."
                          action={
                            <button className="button primary" onClick={() => setModal("member")}>
                              Add team member
                            </button>
                          }
                        />
                      </section>
                    )}
                  </div>
                </>
              )}
              {page === "Operations" && (
                <OperationsView workspace={workspace} save={commit} />
              )}
              {page === "Tasks" && (
                <PipelineView type="Tasks" workspace={workspace} save={commit} />
              )}
              {page === "Pipeline" && (
                <PipelineView type="Pipeline" workspace={workspace} save={commit} />
              )}
              {page === "Talent" && (
                <PipelineView type="Talent" workspace={workspace} save={commit} />
              )}
              {page === "Quotes" && (
                <section className="card">
                  <div className="list-toolbar">
                    <h2>
                      Quote drafts <span className="count">{workspace.quotes.length}</span>
                    </h2>
                    <div className="quote-filters">
                      <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                        <option value="All jobs">All statuses</option>
                        {["Draft", "Sent", "Viewed", "Approved", "Declined"].map((value) => (
                          <option key={value}>{value}</option>
                        ))}
                      </select>
                      <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
                        <option value="all">All salespeople</option>
                        {workspace.team.map((member) => (
                          <option value={member.id} key={member.id}>
                            {member.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={quoteDate}
                        onChange={(e) => setQuoteDate(e.target.value)}
                        aria-label="Filter quotes by date"
                      />
                    </div>
                  </div>
                  {workspace.quotes.length ? (
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Quote</th>
                            <th>Client</th>
                            <th>Date</th>
                            <th>Amount</th>
                            <th>Status</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {workspace.quotes
                            .filter(
                              (q) =>
                                (filter === "All jobs" || q.status === filter) &&
                                (teamFilter === "all" || q.salespersonId === teamFilter) &&
                                (!quoteDate || q.date === quoteDate),
                            )
                            .map((q) => (
                              <tr key={q.id}>
                                <td>
                                  <strong>{q.title}</strong>
                                  <small>{q.id}</small>
                                </td>
                                <td>
                                  <button
                                    className="table-client-link"
                                    onClick={() => openClient(q.clientId)}
                                  >
                                    {workspace.clients.find((c) => c.id === q.clientId)?.name}
                                  </button>
                                </td>
                                <td>{readableDate(q.date)}</td>
                                <td>{money(q.amount)}</td>
                                <td>
                                  <Badge status={q.status} />
                                </td>
                                <td>
                                  <button
                                    className="button secondary small-button"
                                    onClick={() => setModal(`quote:${q.id}`)}
                                  >
                                    Edit quote
                                  </button>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <Empty
                      title="Your next great relationship starts with a quote"
                      text="Create a quote draft with a clear service description and price."
                      action={
                        <button className="button primary" onClick={() => setModal("quote")}>
                          New quote
                        </button>
                      }
                    />
                  )}
                </section>
              )}
              {page === "Invoices" && (
                <>
                  <div className="info-strip">
                    <Icon name="file" size={19} />
                    <div>
                      <strong>Your billing foundation, without the guesswork.</strong>
                      <span>
                        Create and download invoice drafts. Sending invoices and collecting payments
                        require a payment-provider integration.
                      </span>
                    </div>
                  </div>
                  <section className="card">
                    <div className="list-toolbar">
                      <h2>
                        Invoice drafts <span className="count">{workspace.invoices.length}</span>
                      </h2>
                      <span className="muted">
                        Total {money(workspace.invoices.reduce((a, i) => a + i.amount, 0))}
                      </span>
                    </div>
                    {workspace.invoices.length ? (
                      <div className="table-scroll">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Invoice</th>
                              <th>Client & job</th>
                              <th>Created</th>
                              <th>Status</th>
                              <th className="text-right">Amount</th>
                              <th />
                            </tr>
                          </thead>
                          <tbody>
                            {workspace.invoices.map((invoice) => {
                              const job = workspace.jobs.find((j) => j.id === invoice.jobId);
                              return (
                                <tr key={invoice.id}>
                                  <td>
                                    <strong>{invoice.id}</strong>
                                  </td>
                                  <td>
                                    <button
                                      className="table-client-link"
                                      onClick={() =>
                                        openClient(invoice.clientId || job?.clientId || "")
                                      }
                                    >
                                      {workspace.clients.find(
                                        (c) => c.id === (invoice.clientId || job?.clientId),
                                      )?.name || "Client"}
                                    </button>
                                    <small>{invoice.description || job?.title}</small>
                                  </td>
                                  <td>{readableDate(invoice.date)}</td>
                                  <td>
                                    <Badge status="Draft" />
                                  </td>
                                  <td className="amount text-right">{money(invoice.amount)}</td>
                                  <td>
                                    <button
                                      className="button secondary small-button"
                                      onClick={() => setModal(`invoice:${invoice.id}`)}
                                    >
                                      Edit
                                    </button>{" "}
                                    <button
                                      className="button secondary small-button"
                                      onClick={() => {
                                        const content = `${workspace.company}\nINVOICE DRAFT — ${invoice.id}\nNot sent. No payment requested.\n\nDate: ${readableDate(invoice.date)}\nClient: ${workspace.clients.find((c) => c.id === (invoice.clientId || job?.clientId))?.name || ""}\nService: ${invoice.description || job?.title || ""}\nService date: ${job?.date}\n\nTotal: ${money(invoice.amount)}\n`;
                                        const url = URL.createObjectURL(
                                          new Blob([content], { type: "text/plain" }),
                                        );
                                        const a = document.createElement("a");
                                        a.href = url;
                                        a.download = `${invoice.id}-draft.txt`;
                                        a.click();
                                        URL.revokeObjectURL(url);
                                      }}
                                    >
                                      Download
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <Empty
                        title="Good work deserves a clear invoice"
                        text="Complete a job, then turn it into an invoice draft."
                      />
                    )}
                  </section>
                </>
              )}
              {page === "Marketplace" && (
                <section className="card roadmap-card">
                  <span className="roadmap-icon">
                    <Icon name="spark" size={32} />
                  </span>
                  <span className="little-label">PHASE 3 · COMING LATER</span>
                  <h2>
                    More of the right jobs.
                    <br />
                    Less chasing them.
                  </h2>
                  <p>
                    A future marketplace for residential, vacation rental, commercial, and
                    post-construction work—with service areas, eligibility tiers, and verification.
                  </p>
                  <div className="roadmap-features">
                    {[
                      [
                        "shield",
                        "Verified businesses",
                        "Document review and background-check integrations.",
                      ],
                      [
                        "pin",
                        "Local opportunities",
                        "Leads matched to your services and coverage area.",
                      ],
                      [
                        "spark",
                        "A reputation you earn",
                        "Ratings tied to completed, in-app paid jobs.",
                      ],
                    ].map(([icon, title, text]) => (
                      <div key={title}>
                        <Icon name={icon} size={23} />
                        <h3>{title}</h3>
                        <p>{text}</p>
                      </div>
                    ))}
                  </div>
                  <span className="roadmap-note">
                    No subscriptions, verification checks, or lead fees are active.
                  </span>
                </section>
              )}
              {page === "Settings" && (
                <div className="settings-grid">
                  <AutomationSettings
                    key={workspace.preferences.displayName + workspace.preferences.billingMode}
                    workspace={workspace}
                    save={commit}
                    saving={saving}
                  />
                  <section className="card settings-card">
                    <h2>Your business</h2>
                    <p>The name your workspace runs on.</p>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await commit(
                          { ...workspace, company: company.trim() },
                          "Business details updated",
                        );
                      }}
                    >
                      <label>
                        Business name
                        <input
                          required
                          value={company}
                          maxLength={80}
                          onChange={(e) => setCompany(e.target.value)}
                        />
                      </label>
                      <button className="button primary" disabled={saving}>
                        Save changes
                      </button>
                    </form>
                  </section>
                  <section className="card settings-card">
                    <h2>Workspace & account</h2>
                    <p>
                      {session
                        ? `Signed in as ${session.user.email}`
                        : "You’re in the sample workspace. Changes here are temporary."}
                    </p>
                    <span className="connection">
                      <i />
                      Supabase backend connected
                    </span>
                    {!session ? (
                      <button className="button primary" onClick={() => setModal("auth")}>
                        Create your workspace
                        <Icon name="arrow" size={16} />
                      </button>
                    ) : (
                      <p className="settings-detail">
                        Client, job, team, and invoice records are saved to your account. Multi-user
                        access and team invitations are next—not active yet.
                      </p>
                    )}
                  </section>
                  <section className="card settings-card integrations-card">
                    <h2>What’s next</h2>
                    <p>A focused foundation, with room to grow.</p>
                    {[
                      ["Payments", "Not connected · provider setup required"],
                      [
                        "Airbnb, Vrbo & Hospitable",
                        "Not connected · manual turnover fields available",
                      ],
                      [
                        "Email, SMS & masked calling",
                        "Not connected · provider and scheduled workers required",
                      ],
                      [
                        "Cleaner login & self-service",
                        "Not active · server-enforced roles and invitations required",
                      ],
                      ["Background checks & ID verification", "Phase 3 · not connected"],
                    ].map(([name, detail]) => (
                      <div className="integration-row" key={name}>
                        <span className="subtle-icon">
                          <Icon
                            name={
                              name === "Payments"
                                ? "dollar"
                                : name.startsWith("Airbnb")
                                  ? "home"
                                  : "shield"
                            }
                            size={19}
                          />
                        </span>
                        <span>
                          <strong>{name}</strong>
                          <small>{detail}</small>
                        </span>
                        <span className="type-label">Planned</span>
                      </div>
                    ))}
                    <small className="privacy-note">
                      Do not upload IDs, tax identifiers, insurance, or other sensitive documents in
                      this prototype.
                    </small>
                  </section>
                </div>
              )}
            </>
          )}
          <footer className="app-footer">
            <span className="footer-brand">tidy.</span>
            <span>A little more organized. A lot more possible.</span>
            <span>Made for the people who make it shine.</span>
          </footer>
        </main>
      </div>
      {notice && (
        <div className={`toast ${notice.startsWith("Not saved") ? "error" : ""}`} role="status">
          <Icon name={notice.startsWith("Not saved") ? "help" : "circleCheck"} size={19} />
          {notice}
          <button
            className="icon-button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      {modal === "auth" && (
        <AuthModal
          close={closeModal}
          signedIn={(value) => {
            setSession(value);
            closeModal();
          }}
        />
      )}
      {modal === "pickVisitJob" && (
        <Modal title="Add a job visit" subtitle="Choose the job this visit belongs to." close={closeModal}>
          <form className="form" onSubmit={(event) => {
            event.preventDefault();
            const id = new FormData(event.currentTarget).get("job");
            if (id) setModal(`visit:${id}`);
          }}>
            <label>
              Existing job
              <select name="job" required defaultValue="">
                <option value="" disabled>Choose a job</option>
                {[...new Map(workspace.jobs
                  .filter((job) => !["Closed", "Cancelled"].includes(job.status))
                  .map((job) => [groupId(job), job])).values()].map((job) => (
                  <option value={job.id} key={job.id}>
                    {job.number} · {job.title} · {clientFor(job)?.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="button primary">Continue to visit details</button>
          </form>
        </Modal>
      )}
      {(modal?.startsWith("job") || modal?.startsWith("edit:") || modal?.startsWith("visit:")) && (
        <JobEditor
          workspace={workspace}
          job={
            modal.startsWith("edit:")
              ? workspace.jobs.find((j) => j.id === modal.split(":")[1])
              : undefined
          }
          template={
            modal.startsWith("visit:")
              ? (() => {
                  const selected = workspace.jobs.find((j) => j.id === modal.split(":")[1]);
                  if (!selected) return undefined;
                  return workspace.jobs
                    .filter((j) => groupId(j) === groupId(selected) && j.date &&
                      !["Cancelled", "Closed", "Skipped"].includes(j.status))
                    .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`))[0] || selected;
                })()
              : undefined
          }
          date={modal.startsWith("job:") ? modal.slice(4) : today}
          saving={saving}
          close={closeModal}
          save={commit}
          onClient={() => setModal("client")}
        />
      )}
      {modal === "client" && (
        <ClientEditor
          workspace={workspace}
          client={
            selectedClient ? workspace.clients.find((c) => c.id === selectedClient.id) : undefined
          }
          close={closeModal}
          saving={saving}
          save={commit}
          openJob={(id) => {
            closeModal();
            setSelectedJob(id);
          }}
          openDocument={(kind, id) => setModal(`${kind}:${id}`)}
          createInvoice={(clientId) => setModal(`invoiceClient:${clientId}`)}
        />
      )}
      {modal?.startsWith("member") && (
        <MemberEditor
          workspace={workspace}
          member={workspace.team.find((m) => m.id === modal.split(":")[1])}
          close={closeModal}
          saving={saving}
          save={commit}
        />
      )}
      {(modal?.startsWith("invoice") || modal?.startsWith("quote")) && (
        <DocumentEditor
          workspace={workspace}
          kind={modal.startsWith("quote") ? "quote" : "invoice"}
          initialJobId={modal.startsWith("invoiceFor:") ? modal.split(":")[1] : undefined}
          initialClientId={modal.startsWith("invoiceClient:") ? modal.split(":")[1] : undefined}
          existing={
            modal.startsWith("quote")
              ? workspace.quotes.find((q) => q.id === modal.split(":")[1])
              : workspace.invoices.find((i) => i.id === modal.split(":")[1])
          }
          save={commit}
          saving={saving}
          close={closeModal}
        />
      )}
      {detailJob && (
        <VisitEditor
          job={detailJob}
          workspace={workspace}
          save={commit}
          saving={saving}
          close={closeModal}
          openClient={openClient}
          invoice={() => {
            setSelectedJob(null);
            setModal(`invoiceFor:${detailJob.id}`);
          }}
        />
      )}
      {modal === "help" && (
        <Modal
          title="A fresh start, in a few steps."
          subtitle="Your cleaner CRM · Phase 1 foundation"
          close={closeModal}
        >
          <div className="help-content">
            {[
              [
                "01",
                "Make it yours",
                "Create an account to start a private, saved workspace. Sample data won’t be copied.",
              ],
              [
                "02",
                "Bring your people together",
                "Add clients with property notes, then add your cleaner assignment profiles.",
              ],
              [
                "03",
                "Put your first clean on the calendar",
                "Schedule a job, choose a cleaner, and set the price.",
              ],
              [
                "04",
                "Keep the work moving",
                "Start the timer, complete the visit, and create an invoice draft.",
              ],
            ].map(([n, title, text]) => (
              <div className="help-step" key={n}>
                <span>{n}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </div>
            ))}
            <div className="info-strip">
              <Icon name="shield" size={18} />
              <span>
                This is a working CRM foundation, not a production-ready system for sensitive
                documents, payments, or multi-user team access.
              </span>
            </div>
          </div>
        </Modal>
      )}
      {modal === "notifications" && (
        <Modal
          title="On your radar"
          subtitle="In-app alerts & today’s upcoming visits · no email or push delivery"
          close={closeModal}
        >
          <div className="reminders">
            {alerts.map((alert, index) => (
              <button
                key={`${alert.jobId}-${index}`}
                onClick={() => {
                  setModal(null);
                  setSelectedJob(alert.jobId);
                }}
              >
                <span className="subtle-icon">
                  <Icon name="bell" size={18} />
                </span>
                <span>
                  <strong>{alert.message}</strong>
                  <small>Needs admin attention</small>
                </span>
                <Icon name="chevron" size={15} />
              </button>
            ))}
            {jobsToday
              .filter((j) => j.status === "Scheduled")
              .map((job) => (
                <button
                  key={job.id}
                  onClick={() => {
                    setModal(null);
                    setSelectedJob(job.id);
                  }}
                >
                  <span className="subtle-icon">
                    <Icon name="calendar" size={19} />
                  </span>
                  <span>
                    <strong>{job.title}</strong>
                    <small>
                      {timeLabel(job.time)} · {clientFor(job)?.name}
                    </small>
                  </span>
                  <Icon name="chevron" size={16} />
                </button>
              ))}
            {!jobsToday.some((j) => j.status === "Scheduled") && (
              <Empty title="You’re all caught up" text="No more scheduled jobs today." />
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

function AuthModal({ close, signedIn }: { close: () => void; signedIn: (s: Session) => void }) {
  const [signup, setSignup] = useState(true),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Modal
      title={signup ? "A fresh start for your business." : "Welcome back."}
      subtitle={
        signup
          ? "Create your own workspace. Keep your clients and jobs in sync."
          : "Sign in to open your saved workspace."
      }
      close={close}
    >
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          setBusy(true);
          setError("");
          setMessage("");
          try {
            const session = await authenticate(
              String(data.get("email")),
              String(data.get("password")),
              signup,
            );
            if (session) signedIn(session);
            else
              setMessage("Check your email to confirm your account, then come back and sign in.");
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Email address
          <input
            name="email"
            type="email"
            placeholder="you@yourcompany.com"
            required
            autoComplete="email"
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={8}
            placeholder="At least 8 characters"
            required
            autoComplete={signup ? "new-password" : "current-password"}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="form-success" role="status">
            {message}
          </p>
        )}
        <button className="button primary full-width" disabled={busy}>
          {busy ? "Please wait…" : signup ? "Create workspace" : "Sign in"}
          <Icon name="arrow" size={17} />
        </button>
        <p className="auth-switch">
          {signup ? "Already have an account?" : "New around here?"}{" "}
          <button
            type="button"
            onClick={() => {
              setSignup(!signup);
              setError("");
              setMessage("");
            }}
          >
            {signup ? "Sign in" : "Create a workspace"}
          </button>
        </p>
        <p className="form-hint">
          Your account starts with a blank workspace. Do not enter sensitive identity or financial
          information.
        </p>
      </form>
    </Modal>
  );
}