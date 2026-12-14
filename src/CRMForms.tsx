import { useEffect, useState } from "react";
import { Icon } from "./Icons";
import { Avatar, Badge, Empty, Modal } from "./ui";
import {
  actionLabels,
  assignedIds,
  completeVisit,
  dateKey,
  groupId,
  invoiceBalance,
  invoiceStatus,
  money,
  nextJobNumber,
  plusDays,
  propertyFor,
  readableDate,
  recurrenceDatesThrough,
  today,
  updateVisit,
  type Client,
  type Invoice,
  type Job,
  type LineItem,
  type Member,
  type Property,
  type Quote,
  type Workspace,
} from "./data";

export type Save = (next: Workspace, message: string) => Promise<boolean>;
const types = ["Residential", "Vacation rental", "Commercial", "Post-construction"];
const billingOptions = ["Remind me", "Auto draft", "Manual"];
export function BillingSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {billingOptions.map((v) => (
        <option value={v} key={v}>
          {v === "Auto draft"
            ? "Automatically create a draft after completion"
            : v === "Remind me"
              ? "Flag completed visits for invoicing"
              : "Manual — invoice when I choose"}
        </option>
      ))}
    </select>
  );
}
export function JobEditor({
  workspace,
  job,
  template,
  date = today,
  saving,
  close,
  save,
  onClient,
}: {
  workspace: Workspace;
  job?: Job;
  template?: Job;
  date?: string;
  saving: boolean;
  close: () => void;
  save: Save;
  onClient: () => void;
}) {
  const source = job || template;
  const [clientId, setClientId] = useState(source?.clientId || workspace.clients[0]?.id || "");
  const [propertyId, setPropertyId] = useState(
    source?.propertyId || workspace.properties.find((p) => p.clientId === clientId)?.id || "",
  );
  const [members, setMembers] = useState<string[]>(source ? assignedIds(source) : []);
  const [later, setLater] = useState(job ? !job.date : false);
  const [visitDate, setVisitDate] = useState(job?.date || date);
  const [repeat, setRepeat] = useState(source?.recurrence || "One-time");
  const [arrivalWindow, setArrivalWindow] = useState(source?.arrivalWindow ?? false);
  const [createdJob, setCreatedJob] = useState<Job | null>(null);
  const [clientMessage, setClientMessage] = useState("");
  const [status, setStatus] = useState(
    job?.status === "Unscheduled" ? "Scheduled" : job?.status || "Scheduled",
  );
  const [billing, setBilling] = useState(source?.billingMode || workspace.preferences.billingMode);
  const [error, setError] = useState("");
  const [jobItems, setJobItems] = useState<LineItem[]>(
    source?.lineItems || [
      {
        id: crypto.randomUUID(),
        title: "",
        description: "",
        quantity: 1,
        price: source?.price || 0,
        optional: false,
      },
    ],
  );
  const property = workspace.properties.find((p) => p.id === propertyId);
  const busyMembers = workspace.team.filter(
    (m) =>
      members.includes(m.id) &&
      m.unavailable?.some((u) => !later && u.start <= visitDate && u.end >= visitDate),
  );
  if (createdJob) {
    const client = workspace.clients.find((item) => item.id === createdJob.clientId);
    return (
      <Modal
        title="Job created. Let’s tell the client."
        subtitle={`Review and edit this message before sending it to ${client?.name}. Nothing sends automatically.`}
        close={close}
        wide
      >
        <div className="form">
          <label>
            Client message
            <textarea
              rows={7}
              value={clientMessage}
              onChange={(event) => setClientMessage(event.target.value)}
            />
          </label>
          <p className="integration-hint">
            <Icon name="help" size={14} />
            “Send” saves this to the client conversation in the test workspace. Email and SMS
            delivery still require a connected provider.
          </p>
          <div className="form-footer">
            <button className="button secondary" onClick={close}>
              Skip for now
            </button>
            <button
              className="button primary"
              disabled={!clientMessage.trim() || saving}
              onClick={async () => {
                if (
                  await save(
                    {
                      ...workspace,
                      messages: [
                        ...workspace.messages,
                        {
                          id: crypto.randomUUID(),
                          threadType: "visit",
                          threadId: createdJob.id,
                          sender: "Admin",
                          body: clientMessage.trim(),
                          createdAt: new Date().toISOString(),
                        },
                      ],
                    },
                    "Client message saved",
                  )
                )
                  close();
              }}
            >
              Review complete · send
            </button>
          </div>
        </div>
      </Modal>
    );
  }
  return (
    <Modal
      title={
        job
          ? "Every detail, just right."
          : template
            ? "Add another visit."
            : "A little planning. A smoother day."
      }
      subtitle={
        job
          ? `${job.number} · Edit this visit or upcoming visits in the same job.`
          : "Choose a property, bring your team, and set the rhythm."
      }
      close={close}
      wide
    >
      {!workspace.clients.length ? (
        <Empty
          title="Start with a client"
          text="Add your first client and property before creating a job."
          action={
            <button className="button primary" onClick={onClient}>
              Add client
              <Icon name="plus" size={16} />
            </button>
          }
        />
      ) : (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            const f = new FormData(e.currentTarget);
            if (!property || property.clientId !== clientId) {
              setError(
                "Select a property for this client. Add one in their client profile if needed.",
              );
              return;
            }
            if (!String(f.get("title")).trim()) {
              setError("Enter a job name.");
              return;
            }
            const edited: Job = {
              ...source,
              id: job?.id || crypto.randomUUID(),
              number: String(f.get("number") || source?.number || nextJobNumber(workspace)).trim(),
              seriesId: source ? groupId(source) : crypto.randomUUID(),
              title: String(f.get("title")).trim(),
              clientId,
              propertyId,
              memberIds: members,
              memberId: members[0] || "",
              date: later ? "" : visitDate,
              time: String(f.get("time")),
              arrivalEnd: arrivalWindow ? String(f.get("arrivalEnd")) : String(f.get("time")),
              arrivalWindow,
              duration: Number(f.get("duration")),
              price: Number(f.get("price")),
              status: later ? "Unscheduled" : job ? status : "Scheduled",
              notes: String(f.get("notes")),
              type: property.type,
              notifyEmail: f.get("notifyEmail") === "on",
              billingMode: billing,
              task: String(f.get("task")),
              taskAssignee: String(f.get("taskAssignee")),
              taskDue: String(f.get("taskDue")),
              taskDone: f.get("taskDone") === "on",
              request: String(f.get("request")),
              checkout: String(f.get("checkout") || ""),
              checkin: String(f.get("checkin") || ""),
              guests: Number(f.get("guests")) || undefined,
              recurrence:
                job?.recurrence || (template ? template.recurrence || "One-time" : repeat),
              scheduleEndDate: String(f.get("scheduleEndDate") || source?.scheduleEndDate || ""),
              lineItems: jobItems.filter((item) => item.title.trim()),
              customChecklist: String(f.get("customChecklist") || "")
                .split("\n")
                .map((item) => item.trim())
                .filter(Boolean),
              requiredPhotoCount: Number(f.get("requiredPhotoCount")) || 0,
              photosVisibleToClient: f.get("photosVisibleToClient") === "on",
              billingBasis: String(f.get("billingBasis")),
              invoiceFrequency: String(f.get("invoiceFrequency")),
              jobInstructions: String(f.get("jobInstructions")),
              depositType: String(f.get("depositType") || source?.depositType || "None"),
              depositValue: Number(f.get("depositValue") ?? source?.depositValue) || 0,
              splitPaymentType: String(
                f.get("splitPaymentType") || source?.splitPaymentType || "None",
              ),
              splitPaymentValue: Number(f.get("splitPaymentValue") ?? source?.splitPaymentValue) || 0,
              taxRate: Number(f.get("taxRate")) || 0,
              discount: Number(f.get("discount")) || 0,
              automaticInvoice: f.get("automaticInvoice") === "on",
              customInvoiceDate: String(f.get("customInvoiceDate") || ""),
              closeReason: status === "Closed" ? String(f.get("closeReason")) : source?.closeReason,
              closedAt: status === "Closed" ? source?.closedAt || today : source?.closedAt,
              ...(job ? {} : {
                startedAt: undefined,
                elapsedSeconds: 0,
                confirmedMemberIds: [],
                checklist: source?.checklist?.map(() => false),
                taskDone: false,
                closedAt: undefined,
                closeReason: undefined,
              }),
            };
            if (edited.arrivalEnd && edited.arrivalEnd < edited.time) {
              setError("The arrival window must end after it starts.");
              return;
            }
            if (status === "Closed" && !edited.closeReason?.trim()) {
              setError("Add a reason before closing this job.");
              return;
            }
            let next: Workspace;
            if (job) {
              if (
                edited.status !== "In progress" &&
                edited.status !== "Completed" &&
                job.startedAt
              ) {
                edited.elapsedSeconds =
                  (job.elapsedSeconds || 0) +
                  Math.max(0, Math.floor((Date.now() - job.startedAt) / 1000));
                edited.startedAt = undefined;
              }
              next = updateVisit(workspace, job, edited, String(f.get("scope")));
              if (edited.status === "Completed" && job.status !== "Completed")
                next = completeVisit(next, job.id);
              if (
                edited.status === "Closed" &&
                f.get("createClosingInvoice") === "on" &&
                !workspace.invoices.some((invoice) => invoice.jobId === job.id)
              ) {
                next.invoices = [
                  ...next.invoices,
                  {
                    id: `INV-${crypto.randomUUID().slice(0, 8)}`,
                    jobId: job.id,
                    clientId: job.clientId,
                    date: today,
                    amount: Math.max(0, job.price - (job.discount || 0)),
                    status: "Draft",
                    description: `${job.title} · closing invoice`,
                  },
                ];
              }
            } else {
              const dates = template ? [edited.date] : recurrenceDatesThrough(
                edited.date,
                edited.scheduleEndDate || edited.date,
                later ? "One-time" : repeat,
                Number(f.get("interval")) || 1,
                String(f.get("unit") || "weeks"),
              );
              next = {
                ...workspace,
                jobs: [
                  ...workspace.jobs,
                  ...dates.map((d, i) => ({
                    ...edited,
                    id: i === 0 ? edited.id : crypto.randomUUID(),
                    date: d,
                  })),
                ],
              };
            }
            if (
              await save(
                next,
                job ? "Visit updated" : template ? "Visit added to job" : "Job and visits created",
              )
            ) {
              if (job || template) close();
              else {
                setClientMessage(
                  `Hi ${workspace.clients.find((item) => item.id === edited.clientId)?.name.split(" ")[0] || "there"}, your ${edited.title} has been scheduled${edited.date ? ` beginning ${readableDate(edited.date)} at ${edited.time}` : ""}. Please let us know if you have any questions.`,
                );
                setCreatedJob(edited);
              }
            }
          }}
        >
          <label>
            Job name
            <input
              name="title"
              required
              maxLength={100}
              defaultValue={source?.title}
              placeholder="e.g. Weekly home clean"
            />
          </label>
          <label>
            Start from a job template
            <select
              onChange={(e) => {
                if (e.target.value === "airbnb")
                  setJobItems([
                    {
                      id: crypto.randomUUID(),
                      title: "Vacation rental turnover",
                      description: "Guest-ready turnover",
                      quantity: 1,
                      price: 175,
                      optional: false,
                    },
                    {
                      id: crypto.randomUUID(),
                      title: "Linen service",
                      description: "Reset all linens",
                      quantity: 1,
                      price: 45,
                      optional: true,
                    },
                  ]);
                if (e.target.value === "office")
                  setJobItems([
                    {
                      id: crypto.randomUUID(),
                      title: "Office cleaning service",
                      description: "Recurring office service",
                      quantity: 1,
                      price: 280,
                      optional: false,
                    },
                  ]);
              }}
            >
              <option value="">No template</option>
              <option value="airbnb">Airbnb turnover</option>
              <option value="office">Office / commercial</option>
            </select>
          </label>
          {job && (
            <label>
              Job number
              <input name="number" required maxLength={40} defaultValue={job.number} />
            </label>
          )}
          <div className="form-row">
            <label>
              Client
              <select
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setPropertyId(
                    workspace.properties.find((p) => p.clientId === e.target.value)?.id || "",
                  );
                }}
              >
                {workspace.clients.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Property
              <select value={propertyId} required onChange={(e) => setPropertyId(e.target.value)}>
                <option value="">Choose a property</option>
                {workspace.properties
                  .filter((p) => p.clientId === clientId)
                  .map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name} — {p.address}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <label>
            General job / project instructions
            <textarea
              name="jobInstructions"
              rows={3}
              defaultValue={source?.jobInstructions}
              placeholder="Instructions that apply to every visit in this job"
            />
          </label>
          <div className="section-caption">
            <Icon name="list" size={16} />
            Products & services
          </div>
          <div className="job-items">
            {jobItems.map((item) => (
              <section className="line-item-editor" key={item.id}>
                <div className="line-item-heading">
                  <strong>Billable item</strong>
                  {jobItems.length > 1 && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => setJobItems(jobItems.filter((entry) => entry.id !== item.id))}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  value={item.title}
                  placeholder="Product or service name"
                  onChange={(e) =>
                    setJobItems(
                      jobItems.map((entry) =>
                        entry.id === item.id ? { ...entry, title: e.target.value } : entry,
                      ),
                    )
                  }
                />
                <textarea
                  rows={2}
                  value={item.description}
                  placeholder="Saved description"
                  onChange={(e) =>
                    setJobItems(
                      jobItems.map((entry) =>
                        entry.id === item.id ? { ...entry, description: e.target.value } : entry,
                      ),
                    )
                  }
                />
                <div className="form-row">
                  <label>
                    Quantity
                    <input
                      type="number"
                      min=".01"
                      step=".01"
                      value={item.quantity}
                      onChange={(e) =>
                        setJobItems(
                          jobItems.map((entry) =>
                            entry.id === item.id
                              ? { ...entry, quantity: Number(e.target.value) }
                              : entry,
                          ),
                        )
                      }
                    />
                  </label>
                  <label>
                    Price ($)
                    <input
                      type="number"
                      min="0"
                      step=".01"
                      value={item.price}
                      onChange={(e) =>
                        setJobItems(
                          jobItems.map((entry) =>
                            entry.id === item.id
                              ? { ...entry, price: Number(e.target.value) }
                              : entry,
                          ),
                        )
                      }
                    />
                  </label>
                </div>
              </section>
            ))}
            <button
              type="button"
              className="button secondary"
              onClick={() =>
                setJobItems([
                  ...jobItems,
                  {
                    id: crypto.randomUUID(),
                    title: "",
                    description: "",
                    quantity: 1,
                    price: 0,
                    optional: false,
                  },
                ])
              }
            >
              <Icon name="plus" size={15} />
              Add product or service
            </button>
          </div>
          <div className="section-caption">
            <Icon name="calendar" size={16} />
            Visit schedule
          </div>
          <label className="checkbox-label">
            <input type="checkbox" checked={later} onChange={(e) => setLater(e.target.checked)} />
            Schedule this visit later
          </label>
          {!later && (
            <>
              <div className="form-row">
                <label>
                  Visit date
                  <input
                    type="date"
                    required
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                  />
                </label>
                {job && (
                  <label>
                    Status
                    <select
                      name="status"
                      value={status}
                      onChange={(event) => setStatus(event.target.value)}
                    >
                      {["Scheduled", "In progress", "Completed", "Paused", "Closed"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {job && ["Paused", "Closed"].includes(status) && (
                <label>
                  {status} reason
                  <textarea
                    name="closeReason"
                    required
                    rows={2}
                    defaultValue={source?.closeReason}
                    placeholder={`Why was this job ${status.toLowerCase()}?`}
                  />
                  <span className="form-hint">
                    {status === "Closed"
                      ? "Choose below whether to create a final draft invoice for review."
                      : "The reason remains visible in the job history."}
                  </span>
                </label>
              )}
              {job &&
                status === "Closed" &&
                !workspace.invoices.some((invoice) => invoice.jobId === job.id) && (
                  <label className="checkbox-label">
                    <input type="checkbox" name="createClosingInvoice" defaultChecked />
                    Create a closing invoice draft for review
                  </label>
                )}
              {!job && !template && (
                <>
                  <div className="form-row">
                    <label>
                      Repeat
                      <select value={repeat} onChange={(e) => setRepeat(e.target.value)}>
                        {[
                          "One-time",
                          "Daily",
                          "Weekly",
                          "Every 2 weeks",
                          "Monthly",
                          "As needed",
                          "Custom",
                        ].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                    {!["One-time", "As needed"].includes(repeat) && (
                      <label>
                        Schedule through
                        <input
                          name="scheduleEndDate"
                          type="date"
                          min={visitDate}
                          defaultValue={source?.scheduleEndDate}
                          required
                        />
                      </label>
                    )}
                  </div>
                  {repeat === "Custom" && (
                    <div className="form-row">
                      <label>
                        Every
                        <input
                          name="interval"
                          type="number"
                          min="1"
                          max="365"
                          defaultValue="2"
                          required
                        />
                      </label>
                      <label>
                        Period
                        <select name="unit">
                          <option value="days">Days</option>
                          <option value="weeks">Weeks</option>
                          <option value="months">Months</option>
                        </select>
                      </label>
                    </div>
                  )}
                  {!["One-time", "As needed"].includes(repeat) && (
                    <p className="form-hint">
                      Visits are generated automatically from the start date through the selected
                      end date.
                    </p>
                  )}
                </>
              )}
            </>
          )}
          <div className="form-row">
            <label>
              Start time
              <input name="time" type="time" required defaultValue={source?.time || "09:00"} />
            </label>
            <label className="checkbox-label arrival-toggle">
              <input
                type="checkbox"
                checked={arrivalWindow}
                onChange={(event) => setArrivalWindow(event.target.checked)}
              />
              Use an arrival window / buffer
            </label>
          </div>
          {arrivalWindow && (
            <label>
              Arrival window ends
              <input
                name="arrivalEnd"
                type="time"
                defaultValue={source?.arrivalEnd || source?.time || "10:00"}
              />
            </label>
          )}
          <div className="form-row">
            <label>
              Estimated duration (hours)
              <input
                name="duration"
                type="number"
                min=".25"
                max="24"
                step=".25"
                defaultValue={source?.duration || 2}
                required
              />
            </label>
            <label>
              Price per visit ($)
              <input
                name="price"
                type="number"
                min="0"
                max="100000"
                step=".01"
                defaultValue={source?.price}
                required
              />
            </label>
          </div>
          <div className="section-caption">
            <Icon name="users" size={16} />
            Your cleaning team
          </div>
          <div className="cleaner-picker">
            {workspace.team.map((m) => (
              <label
                className={`cleaner-choice ${members.includes(m.id) ? "chosen" : ""}`}
                key={m.id}
              >
                <input
                  type="checkbox"
                  checked={members.includes(m.id)}
                  onChange={(e) =>
                    setMembers(
                      e.target.checked ? [...members, m.id] : members.filter((id) => id !== m.id),
                    )
                  }
                />
                <Avatar name={m.name} color={m.color} small />
                <span>{m.name}</span>
              </label>
            ))}
            {!workspace.team.length && (
              <p className="form-hint">No cleaners added yet. You can assign them later.</p>
            )}
          </div>
          {!!busyMembers.length && (
            <p className="form-error">
              Availability conflict: {busyMembers.map((m) => m.name).join(", ")} marked this day
              unavailable. As admin you can still save an override.
            </p>
          )}
          <label className="checkbox-label">
            <input
              type="checkbox"
              name="notifyEmail"
              defaultChecked={source?.notifyEmail ?? workspace.preferences.reminder24h}
            />
            Request cleaner email notifications and 24-hour reminders
          </label>
          <p className="integration-hint">
            <Icon name="help" size={13} />
            Preference only. Email delivery and scheduled reminders need a provider and background
            worker.
          </p>
          <label>
            Special notes for this clean
            <textarea
              name="notes"
              rows={3}
              defaultValue={source?.notes}
              placeholder="Anything your cleaners should know?"
            />
          </label>
          <details className="form-details">
            <summary>Optional cleaner form & photo rules</summary>
            <label>
              Custom checklist form
              <textarea
                name="customChecklist"
                rows={4}
                defaultValue={source?.customChecklist?.join("\n")}
                placeholder={
                  "One required item per line\nThis is optional and not attached to the property"
                }
              />
            </label>
            <div className="form-row">
              <label>
                Required photos before completion
                <input
                  name="requiredPhotoCount"
                  type="number"
                  min="0"
                  max="200"
                  defaultValue={
                    source?.requiredPhotoCount ?? (property?.type === "Vacation rental" ? 50 : 0)
                  }
                />
              </label>
            </div>
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="photosVisibleToClient"
                defaultChecked={source?.photosVisibleToClient}
              />
              Client can see uploaded before/after photos
            </label>
            <p className="integration-hint">
              <Icon name="help" size={13} />
              Rules are saved. File/photo upload enforcement requires media storage.
            </p>
          </details>
          {property?.type === "Vacation rental" && (
            <div className="rental-fields">
              <div className="section-caption">
                <Icon name="home" size={16} />
                Guest turnover details
              </div>
              <div className="form-row">
                <label>
                  Guest checkout
                  <input
                    type="time"
                    name="checkout"
                    defaultValue={source?.checkout || property.checkout}
                  />
                </label>
                <label>
                  Same-day guest check-in
                  <input
                    type="time"
                    name="checkin"
                    defaultValue={source?.checkin || property.checkin}
                  />
                </label>
              </div>
              <label>
                Guest count
                <input
                  type="number"
                  name="guests"
                  min="0"
                  max="1000"
                  defaultValue={source?.guests}
                />
              </label>
              <p className="form-hint">
                Manually entered. Airbnb, Vrbo, and Hospitable are not connected.
              </p>
            </div>
          )}
          <details className="form-details" open={!!(source?.task || source?.request)}>
            <summary>Tasks & client requests</summary>
            <label>
              Follow-up task
              <input
                name="task"
                defaultValue={source?.task}
                placeholder="e.g. Restock supplies before the next visit"
              />
            </label>
            <div className="form-row">
              <label>
                Task owner
                <select name="taskAssignee" defaultValue={source?.taskAssignee || "admin"}>
                  <option value="admin">Me / admin</option>
                  {workspace.team.map((m) => (
                    <option value={m.id} key={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Task due date
                <input type="date" name="taskDue" defaultValue={source?.taskDue} />
              </label>
            </div>
            <label className="checkbox-label">
              <input type="checkbox" name="taskDone" defaultChecked={source?.taskDone} />
              Task completed
            </label>
            <label>
              Client request
              <textarea
                name="request"
                rows={2}
                defaultValue={source?.request}
                placeholder="Record a client request manually"
              />
            </label>
          </details>
          <section className="billing-setup">
            <div className="billing-setup-heading">
              <div>
                <span className="field-caption">BILLING & AUTOMATIC PAYMENTS</span>
                <h3>Choose exactly how this job is invoiced.</h3>
              </div>
              <label className="switch-label">
                <input
                  type="checkbox"
                  name="automaticInvoice"
                  defaultChecked={source?.automaticInvoice}
                />
                <span />
                Create invoices automatically
              </label>
            </div>
            {!job && (
              <div className="billing-grid">
                <label>
                  Up-front deposit
                  <select name="depositType" defaultValue={source?.depositType || "None"}>
                    <option>None</option>
                    <option>Percent</option>
                    <option>Fixed amount</option>
                  </select>
                </label>
                <label>
                  Deposit % or $
                  <input
                    name="depositValue"
                    type="number"
                    min="0"
                    step=".01"
                    defaultValue={source?.depositValue}
                  />
                </label>
                <label>
                  Split payment
                  <select name="splitPaymentType" defaultValue={source?.splitPaymentType || "None"}>
                    <option>None</option>
                    <option>Percent</option>
                    <option>Fixed amount</option>
                  </select>
                </label>
                <label>
                  Split % or $
                  <input
                    name="splitPaymentValue"
                    type="number"
                    min="0"
                    step=".01"
                    defaultValue={source?.splitPaymentValue}
                  />
                </label>
              </div>
            )}
            <div className="billing-choice-grid">
              <label className="billing-radio">
                <input
                  type="radio"
                  name="billingBasis"
                  value="Visit based"
                  defaultChecked={(source?.billingBasis || "Visit based") === "Visit based"}
                />
                <span>
                  <strong>Visit based</strong>
                  <small>
                    Each completed visit is a billable item and can be grouped on one invoice.
                  </small>
                </span>
              </label>
              <label className="billing-radio">
                <input
                  type="radio"
                  name="billingBasis"
                  value="Fixed price"
                  defaultChecked={source?.billingBasis === "Fixed price"}
                />
                <span>
                  <strong>Fixed price</strong>
                  <small>Use the price you entered for each generated invoice.</small>
                </span>
              </label>
            </div>
            <div className="form-row">
              <label>
                Invoice frequency
                <select
                  name="invoiceFrequency"
                  defaultValue={source?.invoiceFrequency || "After each visit is completed"}
                >
                  <option>After each visit is completed</option>
                  <option>Monthly on the first day</option>
                  <option>Monthly on the last day</option>
                  <option>Once when job is closed</option>