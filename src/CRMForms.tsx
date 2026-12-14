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
                  <option>As needed — no reminders</option>
                  <option>Custom schedule</option>
                </select>
              </label>
              <label>
                Custom invoice date
                <input
                  type="date"
                  name="customInvoiceDate"
                  defaultValue={source?.customInvoiceDate}
                />
              </label>
            </div>
            <div className="billing-grid">
              <label>
                Tax rate (%)
                <input
                  type="number"
                  name="taxRate"
                  min="0"
                  max="100"
                  step=".01"
                  defaultValue={source?.taxRate}
                />
              </label>
              <label>
                Discount ($)
                <input
                  type="number"
                  name="discount"
                  min="0"
                  step=".01"
                  defaultValue={source?.discount}
                />
              </label>
            </div>
            <label>
              Completion behavior
              <BillingSelect value={billing} onChange={setBilling} />
            </label>
            <p className="integration-hint">
              <Icon name="shield" size={13} />
              Automatic options create scheduled invoice drafts in this test. Charging a saved
              payment method still requires provider setup and client consent.
            </p>
          </section>
          {job && (
            <label className="scope-field">
              Apply schedule, team, price & notes changes to
              <select name="scope">
                <option value="visit">Only this visit</option>
                <option value="future">
                  This visit and all later uncompleted visits in this job
                </option>
              </select>
              <span className="form-hint">
                Moving a date shifts future visits by the same number of days. Tasks, client
                requests, and status stay specific to this visit.
              </span>
            </label>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-footer">
            <button type="button" className="button secondary" onClick={close}>
              Cancel
            </button>
            <button className="button primary" disabled={saving}>
              {saving
                ? "Saving…"
                : job
                  ? "Save changes"
                  : later
                    ? "Save unscheduled"
                    : "Save job & visits"}
              <Icon name="check" size={16} />
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function ClientEditor({
  workspace,
  client,
  close,
  saving,
  save,
  openJob,
  openDocument,
  createInvoice,
}: {
  workspace: Workspace;
  client?: Client;
  close: () => void;
  saving: boolean;
  save: Save;
  openJob: (id: string) => void;
  openDocument: (kind: "quote" | "invoice", id: string) => void;
  createInvoice: (clientId: string) => void;
}) {
  const [tab, setTab] = useState("Details");
  const [error, setError] = useState("");
  const [clientId] = useState(client?.id || crypto.randomUUID());
  const [properties, setProperties] = useState<Property[]>(
    workspace.properties.filter((p) => p.clientId === clientId),
  );
  const addProperty = () =>
    setProperties([
      ...properties,
      {
        id: crypto.randomUUID(),
        clientId,
        name: "",
        address: "",
        type: "Residential",
        notes: "",
        checkout: "",
        checkin: "",
      },
    ]);
  const patch = (id: string, field: keyof Property, value: string) =>
    setProperties(properties.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  const jobs = workspace.jobs.filter((j) => j.clientId === clientId);
  return (
    <Modal
      title={client ? client.name : "A new relationship starts here."}
      subtitle={
        client
          ? `${properties.length} properties · ${new Set(jobs.map(groupId)).size} jobs · Client profile`
          : "One client. As many properties as they need."
      }
      close={close}
      wide
    >
      {client && (
        <div className="client-profile-actions">
          <div>
            <span className="field-caption">CLIENT WORKFLOW</span>
            <p>Open related work or create a draft for this client.</p>
          </div>
          <button type="button" className="button primary" onClick={() => createInvoice(clientId)}>
            <Icon name="file" size={15} />
            New invoice
          </button>
        </div>
      )}
      <div className="profile-tabs tabs">
        {["Details", "Properties", ...(client ? ["Jobs", "Visits", "Quotes", "Invoices", "Payments"] : [])].map((v) => (
          <button
            type="button"
            className={tab === v ? "selected" : ""}
            onClick={() => setTab(v)}
            key={v}
          >
            {v}
            {v === "Properties" && <span>{properties.length}</span>}
          </button>
        ))}
      </div>
      <form
        className="form"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const name = String(f.get("name")).trim();
          const email = String(f.get("email")).trim();
          if (!name || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
            setTab("Details");
            setError(!name ? "Enter a client name." : "Enter a valid email address.");
            return;
          }
          if (properties.some((p) => !p.name.trim() || !p.address.trim())) {
            setTab("Properties");
            setError("Each property needs a name and address.");
            return;
          }
          setError("");
          const first = properties[0];
          const nextClient: Client = {
            id: clientId,
            name,
            email: String(f.get("email")),
            phone: String(f.get("phone")),
            notes: String(f.get("notes")),
            address: first?.address || "",
            type: first?.type || "Residential",
          };
          if (
            await save(
              {
                ...workspace,
                clients: client
                  ? workspace.clients.map((c) => (c.id === clientId ? nextClient : c))
                  : [...workspace.clients, nextClient],
                properties: [
                  ...workspace.properties.filter((p) => p.clientId !== clientId),
                  ...properties,
                ],
              },
              client ? "Client and properties updated" : "Client added",
            )
          )
            close();
        }}
      >
        <div hidden={tab !== "Details"} className="form-stack">
          <label>
            Client or business name
            <input
              name="name"
              required
              maxLength={100}
              defaultValue={client?.name}
              placeholder="e.g. Olivia Rhye"
            />
          </label>
          <div className="form-row">
            <label>
              Email address
              <input
                name="email"
                type="email"
                defaultValue={client?.email}
                placeholder="client@example.com"
              />
            </label>
            <label>
              Phone number
              <input name="phone" type="tel" defaultValue={client?.phone} />
            </label>
          </div>
          <label>
            Client notes
            <textarea
              name="notes"
              rows={3}
              defaultValue={client?.notes}
              placeholder="Preferences and anything else worth remembering."
            />
          </label>
        </div>
        <div hidden={tab !== "Properties"} className="form-stack">
          <div className="section-caption">
            <Icon name="home" size={16} />
            Properties belonging to this client
          </div>
          {properties.map((property, i) => (
            <section className="property-editor" key={property.id}>
              <div className="property-editor-title">
                <strong>Property {i + 1}</strong>
                {!workspace.jobs.some((j) => j.propertyId === property.id) && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setProperties(properties.filter((p) => p.id !== property.id))}
                  >
                    Remove
                  </button>
                )}
              </div>
              <label>
                Property name
                <input
                  value={property.name}
                  maxLength={100}
                  onChange={(e) => patch(property.id, "name", e.target.value)}
                  placeholder="e.g. Downtown loft"
                  aria-required="true"
                />
              </label>
              <label>
                Address
                <input
                  value={property.address}
                  maxLength={250}
                  onChange={(e) => patch(property.id, "address", e.target.value)}
                  placeholder="Street, city, state"
                  aria-required="true"
                />
              </label>
              <label>
                Service type
                <select
                  value={property.type}
                  onChange={(e) => patch(property.id, "type", e.target.value)}
                >
                  {types.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Property notes
                <textarea
                  rows={2}
                  value={property.notes}
                  onChange={(e) => patch(property.id, "notes", e.target.value)}
                />
              </label>
              {property.type === "Vacation rental" && (
                <div className="form-row">
                  <label>
                    Default checkout
                    <input
                      type="time"
                      value={property.checkout}
                      onChange={(e) => patch(property.id, "checkout", e.target.value)}
                    />
                  </label>
                  <label>
                    Default check-in
                    <input
                      type="time"
                      value={property.checkin}
                      onChange={(e) => patch(property.id, "checkin", e.target.value)}
                    />
                  </label>
                </div>
              )}
            </section>
          ))}
          {!properties.length && (
            <p className="form-hint">
              Add at least one property before scheduling a job for this client.
            </p>
          )}
          <button type="button" className="button secondary" onClick={addProperty}>
            <Icon name="plus" size={16} />
            Add property
          </button>
          {properties.some((p) => !p.name.trim() || !p.address.trim()) && (
            <p className="form-hint">Each property needs a name and address before saving.</p>
          )}
        </div>
        {(tab === "Quotes" || tab === "Invoices") && (() => {
          const records = tab === "Quotes"
            ? workspace.quotes.filter((quote) => quote.clientId === clientId)
            : workspace.invoices.filter((invoice) =>
                invoice.clientId === clientId || (!invoice.clientId && jobs.some((job) => job.id === invoice.jobId)));
          return records.length ? (
            <div className="profile-job-list">
              {records.map((record) => (
                <button type="button" key={record.id}
                  onClick={() => openDocument(tab === "Quotes" ? "quote" : "invoice", record.id)}>
                  <span>
                    <strong>{"title" in record ? record.title : record.id}</strong>
                    <small>{readableDate(record.date)} · {money(record.amount)}</small>
                  </span>
                  <Badge status={record.status} />
                  <Icon name="chevron" size={15} />
                </button>
              ))}
            </div>
          ) : <p className="form-hint">No {tab.toLowerCase()} for this client yet.</p>;
        })()}
        {(tab === "Visits" || tab === "Jobs") && (
          <div className="profile-job-list">
            {jobs.length ? (
              (tab === "Jobs" ? [...new Map(jobs.map((j) => [groupId(j), j])).values()] : jobs).map((j) => (
                <button type="button" onClick={() => openJob(j.id)} key={j.id}>
                  <span>
                    <strong>{j.title}</strong>
                    <small>
                      {j.number} · {j.date ? readableDate(j.date) : "Unscheduled"} ·{" "}
                      {propertyFor(workspace, j)?.name}
                    </small>
                  </span>
                  <Badge status={j.status} />
                  <Icon name="chevron" size={15} />
                </button>
              ))
            ) : (
              <p className="form-hint">No jobs for this client yet.</p>
            )}
          </div>
        )}
        {tab === "Payments" && (
          <div className="client-payment-history">
            {workspace.payments
              .filter((payment) => payment.clientId === clientId)
              .map((payment) => {
                const paymentJob = workspace.jobs.find((item) => item.id === payment.jobId);
                return (
                  <div key={payment.id}>
                    <span className="subtle-icon">
                      <Icon name="dollar" size={17} />
                    </span>
                    <span>
                      <strong>
                        {money(payment.amount)} · {payment.method}
                      </strong>
                      <small>
                        {readableDate(payment.date)} · {payment.reference || payment.id}
                      </small>
                      <small>
                        {paymentJob?.title} · {paymentJob?.number} · Invoice {payment.invoiceId}
                      </small>
                    </span>
                    <Badge status={payment.status} />
                  </div>
                );
              })}
            {!workspace.payments.some((payment) => payment.clientId === clientId) && (
              <Empty
                title="No payments yet"
                text="Recorded and processed payments for this client will appear here."
              />
            )}
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-footer">
          <button type="button" className="button secondary" onClick={close}>
            Close
          </button>
          <button className="button primary" disabled={saving}>
            Save client & properties
            <Icon name="check" size={16} />
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function VisitEditor({
  job,
  workspace,
  save,
  saving,
  close,
  openClient,
  invoice,
}: {
  job: Job;
  workspace: Workspace;
  save: Save;
  saving: boolean;
  close: () => void;
  openClient: (id: string) => void;
  invoice: () => void;
}) {
  const client = workspace.clients.find((item) => item.id === job.clientId);
  const [clientId, setClientId] = useState(job.clientId);
  const [propertyId, setPropertyId] = useState(job.propertyId || "");
  const [members, setMembers] = useState(assignedIds(job));
  const [anytime, setAnytime] = useState(job.anytime || false);
  const [repeat, setRepeat] = useState(job.recurrence || "One-time");
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [skipOpen, setSkipOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [checklist, setChecklist] = useState(
    job.customChecklist?.length ? job.customChecklist : ["Kitchen & surfaces", "Bathrooms", "Floors"],
  );
  const [attachments, setAttachments] = useState(job.attachments || []);
  const [error, setError] = useState("");
  const [teamNote, setTeamNote] = useState("");
  const endTime = job.endTime || (() => {
    const [hours, minutes] = (job.time || "09:00").split(":").map(Number);
    const total = hours * 60 + minutes + Math.round(job.duration * 60);
    return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  })();
  const updateJob = (changes: Partial<Job>) => ({
    ...workspace,
    jobs: workspace.jobs.map((item) => (item.id === job.id ? { ...item, ...changes } : item)),
  });
  const finishAction = async (next: Workspace, message: string) => {
    if (await save(next, message)) close();
  };

  return (
    <Modal
      title="Edit visit"
      subtitle={`${job.number} · ${client?.name || "Client"} · Status updates from visit activity`}
      close={close}
      wide
    >
      <form
        className="form visit-editor"
        onSubmit={async (event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const start = String(fields.get("time") || job.time);
          const end = String(fields.get("endTime") || endTime);
          if (!anytime && end <= start) {
            setError("End time must be later than start time.");
            return;
          }
          const property = workspace.properties.find((item) => item.id === propertyId);
          if (!property || property.clientId !== clientId) {
            setError("Choose a property belonging to this client.");
            return;
          }
          const [startHour, startMinute] = start.split(":").map(Number);
          const [endHour, endMinute] = end.split(":").map(Number);
          const duration = anytime
            ? job.duration
            : Math.max(0.25, (endHour * 60 + endMinute - startHour * 60 - startMinute) / 60);
          const edited: Partial<Job> = {
            title: String(fields.get("title")).trim(),
            clientId,
            propertyId,
            type: property.type,
            date: String(fields.get("date")),
            time: start,
            endTime: end,
            duration,
            anytime,
            recurrence: repeat,
            memberIds: members,
            memberId: members[0] || "",
            notes: String(fields.get("instructions")),
            jobInstructions: String(fields.get("jobInstructions")).trim(),
            customChecklist: checklist.filter((item) => item.trim()),
            attachments,
            status: job.status === "Unscheduled" ? "Scheduled" : job.status,
          };
          const changes = [
            job.date !== edited.date ? `Date changed from ${job.date} to ${edited.date}` : "",
            job.time !== edited.time ? `Start time changed from ${job.time} to ${edited.time}` : "",
            job.propertyId !== edited.propertyId ? "Property changed" : "",
            JSON.stringify(assignedIds(job).sort()) !== JSON.stringify([...members].sort())
              ? "Cleaner assignment changed"
              : "",
            job.notes !== edited.notes ? "Visit instructions changed" : "",
            (job.jobInstructions || "") !== edited.jobInstructions ? "Special job instructions changed" : "",
          ].filter(Boolean);
          const createdAt = new Date().toISOString();
          let next = updateJob(edited);
          if (changes.length) {
            const affected = [...new Set([...assignedIds(job), ...members])];
            next = {
              ...next,
              activity: [
                ...next.activity,
                {
                  id: crypto.randomUUID(),
                  type:
                    (job.jobInstructions || "") !== edited.jobInstructions
                      ? "Instructions changed"
                      : "Visit changed",
                  jobId: job.id,
                  actor: "Workspace owner",
                  createdAt,
                  summary: changes.join(" · "),
                  memberIds: affected,
                },
              ],
              notifications: workspace.preferences.jobChangeNotifications
                ? [
                    ...next.notifications,
                    ...affected.map((memberId) => ({
                      id: crypto.randomUUID(),
                      userType: "Cleaner" as const,
                      recipientId: memberId,
                      jobId: job.id,
                      type: "Visit changed",
                      title: `${job.title} was updated`,
                      body: changes.join(" · "),
                      createdAt,
                      delivery: "In app" as const,
                      dedupeKey: `visit:${job.id}:${createdAt}:${memberId}`,
                    })),
                  ]
                : next.notifications,
            };
          }
          if (teamNote.trim()) {
            next = {
              ...next,
              internalNotes: [
                ...next.internalNotes,
                {
                  id: crypto.randomUUID(),
                  jobId: job.seriesId || job.id,
                  visitId: job.id,
                  author: "Workspace owner",
                  body: teamNote.trim(),
                  createdAt,
                },
              ],
              activity: [
                ...next.activity,
                {
                  id: crypto.randomUUID(),
                  type: "Internal note",
                  jobId: job.id,
                  actor: "Workspace owner",
                  createdAt,
                  summary: "Internal team note added",
                },
              ],
            };
          }
          if (await save(next, "Visit saved")) close();
        }}
      >
        <div className="visit-actionbar">
          <Badge status={job.status} />
          <div>
            {job.status !== "Completed" && (
              <button
                type="button"
                className="button primary"
                disabled={saving || !job.date}
                onClick={() => finishAction(completeVisit(workspace, job.id), "Visit completed")}
              >
                <Icon name="check" size={15} />
                Complete visit
              </button>
            )}
            <button type="button" className="button secondary" onClick={invoice}>
              <Icon name="file" size={15} />
              Invoice visit
            </button>
            <div className="visit-more">
              <button
                type="button"
                className="button secondary"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen(!moreOpen)}
              >
                More
                <Icon name="down" size={13} />
              </button>
              {moreOpen && (
                <div className="visit-more-menu">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      document.getElementById("visit-date")?.focus();
                    }}
                  >
                    <Icon name="calendar" size={14} />
                    Reschedule
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setSkipOpen(true);
                    }}
                  >
                    <Icon name="chevron" size={14} />
                    Skip visit
                  </button>
                  <button type="button" className="danger" onClick={() => setDeleteOpen(true)}>
                    <Icon name="close" size={14} />
                    Delete
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <label>
          Visit title
          <input name="title" required defaultValue={job.title} />
        </label>

        <div className="form-row">
          <label>
            Client
            <select
              value={clientId}
              onChange={(event) => {
                setClientId(event.target.value);
                setPropertyId(
                  workspace.properties.find((item) => item.clientId === event.target.value)?.id || "",
                );
              }}
            >
              {workspace.clients.map((item) => (
                <option value={item.id} key={item.id}>{item.name}</option>
              ))}
            </select>
            <button
              type="button"
              className="inline-client-link"
              onClick={() => openClient(clientId)}
            >
              View {workspace.clients.find((item) => item.id === clientId)?.name}'s profile
              <Icon name="arrow" size={12} />
            </button>
          </label>
          <label>
            Property
            <select value={propertyId} onChange={(event) => setPropertyId(event.target.value)} required>
              <option value="">Choose a property</option>
              {workspace.properties
                .filter((item) => item.clientId === clientId)
                .map((item) => (
                  <option value={item.id} key={item.id}>{item.name} — {item.address}</option>
                ))}
            </select>
          </label>
        </div>

        <div className="visit-schedule-fields">
          <label>
            Date
            <input id="visit-date" type="date" name="date" required defaultValue={job.date} />
          </label>
          <label>
            Start time
            <input type="time" name="time" disabled={anytime} required={!anytime} defaultValue={job.time} />
          </label>
          <label>
            End time
            <input type="time" name="endTime" disabled={anytime} required={!anytime} defaultValue={endTime} />
          </label>
          <label className="switch-label anytime-switch">
            <input type="checkbox" checked={anytime} onChange={(event) => setAnytime(event.target.checked)} />
            <span />
            Anytime
          </label>
        </div>

        <button type="button" className="recurrence-row" onClick={() => setRepeatOpen(true)}>
          <span className="subtle-icon"><Icon name="calendar" size={17} /></span>
          <span>
            <small>Repeats</small>
            <strong>{repeat}</strong>
          </span>
          <Icon name="chevron" size={15} />
        </button>

        <div className="section-caption">
          <Icon name="users" size={16} />
          Assigned team members
        </div>
        <div className="visit-assignee-summary">
          <div className="avatar-stack">
            {members.map((id) => {
              const member = workspace.team.find((item) => item.id === id);
              return member ? <Avatar key={id} name={member.name} color={member.color} small /> : null;
            })}
          </div>
          <span>{members.length ? `${members.length} team member${members.length === 1 ? "" : "s"} assigned` : "Unassigned"}</span>
        </div>
        <div className="cleaner-picker">
          {workspace.team.map((member) => (
            <label className={`cleaner-choice ${members.includes(member.id) ? "chosen" : ""}`} key={member.id}>
              <input
                type="checkbox"
                checked={members.includes(member.id)}
                onChange={(event) =>
                  setMembers(event.target.checked
                    ? [...members, member.id]
                    : members.filter((id) => id !== member.id))
                }
              />
              <Avatar name={member.name} color={member.color} small />
              <span>{member.name}</span>
            </label>
          ))}
        </div>

        <label>
          Visit instructions
          <textarea
            name="instructions"
            rows={4}
            defaultValue={job.notes || job.jobInstructions}
            placeholder="Add entry details, priorities, supplies, or anything the team should know."
          />
        </label>

        <label>
          Special job instructions
          <textarea
            name="jobInstructions"
            rows={4}
            defaultValue={job.jobInstructions}
            placeholder="Ongoing property or job instructions visible to every assigned cleaner."
          />
          <small className="form-hint">Changes are recorded in the visit audit history.</small>
        </label>

        <section className="internal-notes-editor">
          <div className="internal-note-warning">
            <Icon name="shield" size={16} />
            <span>
              <strong>INTERNAL TEAM NOTES</strong>
              <small>Visible to authorized cleaners and administrators only. Clients cannot see these notes.</small>
            </span>
          </div>
          <div className="internal-note-history">
            {workspace.internalNotes
              .filter((note) => note.jobId === (job.seriesId || job.id) || note.visitId === job.id)
              .map((note) => (
                <div key={note.id}>
                  <strong>{note.author}</strong>
                  <p>{note.body}</p>
                  <small>{new Date(note.createdAt).toLocaleString()}</small>
                </div>
              ))}
          </div>
          <label>
            Add an internal note
            <textarea value={teamNote} onChange={(event) => setTeamNote(event.target.value)} rows={3} placeholder="Property condition, supplies, damage, or context for the next cleaner" />
          </label>
        </section>

        <div className="section-caption">
          <Icon name="list" size={16} />
          Checklist
        </div>
        <div className="visit-checklist-editor">
          {checklist.map((item, index) => (
            <div key={index}>
              <span>{index + 1}</span>
              <input
                aria-label={`Checklist item ${index + 1}`}
                value={item}
                onChange={(event) =>
                  setChecklist(checklist.map((entry, itemIndex) =>
                    itemIndex === index ? event.target.value : entry))
                }
              />
              <button type="button" className="icon-button" aria-label="Remove checklist item"
                onClick={() => setChecklist(checklist.filter((_, itemIndex) => itemIndex !== index))}>
                <Icon name="close" size={13} />
              </button>
            </div>
          ))}
          <button type="button" className="text-button" onClick={() => setChecklist([...checklist, ""])}>
            <Icon name="plus" size={13} />
            Add checklist item
          </button>
        </div>

        <div className="section-caption">
          <Icon name="file" size={16} />
          Photos & files
        </div>
        <label className="visit-file-drop">
          <Icon name="plus" size={18} />
          <span>
            <strong>Add photos or files</strong>
            <small>Choose files to attach their names to this visit</small>
          </span>
          <input
            type="file"
            multiple
            onChange={(event) =>
              setAttachments([
                ...attachments,
                ...Array.from(event.target.files || []).map((file) => ({
                  id: crypto.randomUUID(),
                  name: file.name,
                  type: file.type,
                  size: file.size,
                })),
              ])
            }
          />
        </label>
        {!!attachments.length && (
          <div className="visit-file-list">
            {attachments.map((file) => (
              <div key={file.id}>
                <Icon name="file" size={14} />
                <span><strong>{file.name}</strong><small>{Math.max(1, Math.round(file.size / 1024))} KB</small></span>
                <button type="button" className="icon-button" aria-label={`Remove ${file.name}`}
                  onClick={() => setAttachments(attachments.filter((item) => item.id !== file.id))}>
                  <Icon name="close" size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
        <p className="integration-hint">
          <Icon name="help" size={13} />
          File names are saved in this prototype. File upload and photo storage require a connected media service.
        </p>

        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-footer visit-editor-footer">
          <button type="button" className="button secondary" onClick={close}>Cancel</button>
          <button className="button primary" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>

      {repeatOpen && (
        <div className="recurring-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setRepeatOpen(false);
        }}>
          <div className="recurring-dialog" role="dialog" aria-modal="true" aria-label="Recurring visit setup">
            <div className="recurring-heading">
              <div><span className="field-caption">VISIT SCHEDULE</span><h3>Set up recurring</h3></div>
              <button className="icon-button" type="button" onClick={() => setRepeatOpen(false)} aria-label="Close recurring setup">
                <Icon name="close" size={17} />
              </button>
            </div>
            <label>
              Repeat
              <select value={repeat} onChange={(event) => setRepeat(event.target.value)}>
                {["One-time", "Daily", "Weekly", "Every 2 weeks", "Monthly", "As needed"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <p className="form-hint">This updates the schedule label for this visit. Use the job page to change the full series.</p>
            <div className="form-footer">
              <button type="button" className="button secondary" onClick={() => setRepeatOpen(false)}>Cancel</button>
              <button type="button" className="button primary" onClick={() => setRepeatOpen(false)}>Save recurrence</button>
            </div>
          </div>
        </div>
      )}
      {skipOpen && (
        <div className="recurring-overlay" role="presentation">
          <form
            className="recurring-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Skip visit"
            onSubmit={async (event) => {
              event.preventDefault();
              const reason = String(new FormData(event.currentTarget).get("skipReason")).trim();
              if (!reason) return;
              const createdAt = new Date().toISOString();
              const affected = assignedIds(job);
              const next = updateJob({ status: "Skipped" });
              const withAudit: Workspace = {
                ...next,
                activity: [
                  ...next.activity,
                  {
                    id: crypto.randomUUID(),
                    type: "Visit skipped",
                    jobId: job.id,
                    actor: "Workspace owner",
                    createdAt,
                    summary: `Visit skipped: ${reason}`,
                    reason,
                    memberIds: affected,
                  },
                ],
                notifications: workspace.preferences.jobChangeNotifications
                  ? [
                      ...next.notifications,
                      ...affected.map((memberId) => ({
                        id: crypto.randomUUID(),
                        userType: "Cleaner" as const,
                        recipientId: memberId,
                        jobId: job.id,
                        type: "Visit skipped",
                        title: `${job.title} was skipped`,
                        body: `${job.date} at ${job.time} · Reason: ${reason}`,
                        createdAt,
                        delivery: "In app" as const,
                        dedupeKey: `skip:${job.id}:${createdAt}:${memberId}`,
                      })),
                    ]
                  : next.notifications,
              };
              await finishAction(withAudit, "Visit skipped and team notified in app");
            }}
          >
            <div className="recurring-heading">
              <div><span className="field-caption">VISIT CHANGE</span><h3>Why is this visit being skipped?</h3></div>
              <button className="icon-button" type="button" onClick={() => setSkipOpen(false)} aria-label="Close"><Icon name="close" size={17} /></button>
            </div>
            <label>
              Reason
              <textarea name="skipReason" required rows={4} placeholder="Enter a reason that will remain in the job history." />
            </label>
            <p className="form-hint">Assigned cleaners will receive an in-app notification. External delivery requires a notification provider.</p>
            <div className="form-footer">
              <button type="button" className="button secondary" onClick={() => setSkipOpen(false)}>Cancel</button>
              <button className="button primary">Skip visit</button>
            </div>
          </form>
        </div>
      )}

      {deleteOpen && (
        <div className="recurring-overlay" role="presentation">
          <div className="recurring-dialog delete-visit-dialog" role="alertdialog" aria-modal="true">
            <span className="subtle-icon"><Icon name="close" size={18} /></span>
            <h3>Delete this visit?</h3>
            <p>This removes only this visit from the job. This action can’t be undone.</p>
            <div className="form-footer">
              <button type="button" className="button secondary" onClick={() => setDeleteOpen(false)}>Keep visit</button>
              <button type="button" className="button danger-button"
                onClick={() => finishAction({ ...workspace, jobs: workspace.jobs.filter((item) => item.id !== job.id) }, "Visit deleted")}>
                Delete visit
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function VisitPreview({
  job,
  workspace,
  save,
  saving,
  close,
  edit,
  addVisit,
  openClient,
  openVisit,
  invoice,
}: {
  job: Job;
  workspace: Workspace;
  save: Save;
  saving: boolean;
  close: () => void;
  edit: () => void;
  addVisit: () => void;
  openClient: (id: string) => void;
  openVisit: (id: string) => void;
  invoice: () => void;
}) {
  const [clock, setClock] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const client = workspace.clients.find((c) => c.id === job.clientId),
    property = propertyFor(workspace, job);
  const elapsed =
    (job.elapsedSeconds || 0) +
    (job.startedAt ? Math.max(0, Math.floor((clock - job.startedAt) / 1000)) : 0);
  const overrun = elapsed > job.duration * 3600;
  const patch = (changes: Partial<Job>, message: string) =>
    save(
      {
        ...workspace,
        jobs: workspace.jobs.map((j) => (j.id === job.id ? { ...j, ...changes } : j)),
      },
      message,
    );
  const related = workspace.jobs
    .filter((j) => groupId(j) === groupId(job))
    .sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Modal
      title={job.title}
      subtitle={`${job.number} · ${job.date ? readableDate(job.date) : "Unscheduled"} · ${related.length} visit${related.length === 1 ? "" : "s"} in this job`}
      close={close}
      wide
    >
      <div className="job-detail">
        <div className="detail-status">
          <Badge status={job.status} />
          <div className="preview-top-actions">
            <strong>{money(job.price)}</strong>
            <button className="button secondary" onClick={edit}>
              <Icon name="file" size={15} />
              Edit visit
            </button>
          </div>
        </div>
        <div className="detail-grid">
          <section>
            <span className="field-caption">CLIENT & PROPERTY</span>
            <button className="client-profile-link" onClick={() => openClient(job.clientId)}>
              {client?.name}
              <Icon name="up" size={14} />
            </button>
            <h3>{property?.name || "Property"}</h3>
            <p>
              <Icon name="pin" size={15} />
              {property?.address || client?.address}
            </p>
            <button className="text-button" onClick={() => openClient(job.clientId)}>
              View profile & edit properties
              <Icon name="arrow" size={13} />
            </button>
          </section>
          <section>
            <span className="field-caption">
              {job.arrivalWindow ? "ARRIVAL WINDOW" : "START TIME"}
            </span>
            <h3>
              {job.date
                ? job.arrivalWindow
                  ? `${job.time} – ${job.arrivalEnd || job.time}`
                  : `Arrive at ${job.time}`
                : "Schedule later"}
            </h3>
            <p>
              {job.duration} hours estimated · {job.type}
            </p>
            <span className="type-label">{job.recurrence || "One-time visit"}</span>
          </section>
        </div>
        <div className="visit-team">
          <span className="field-caption">ASSIGNED CLEANERS</span>
          {assignedIds(job).length ? (
            assignedIds(job).map((id) => {
              const m = workspace.team.find((t) => t.id === id);
              if (!m) return null;
              const confirmed = job.confirmedMemberIds?.includes(id);
              return (
                <div key={id} className="readiness-row">
                  <Avatar name={m.name} color={m.color} small />
                  <span>{m.name}</span>
                  <span className={`readiness ${confirmed ? "ready" : ""}`}>
                    {confirmed ? "Confirmed · ready to go" : "Awaiting confirmation"}
                  </span>
                  <button
                    className="text-button"
                    disabled={saving}
                    onClick={() =>
                      patch(
                        {
                          confirmedMemberIds: confirmed
                            ? job.confirmedMemberIds?.filter((x) => x !== id)
                            : [...(job.confirmedMemberIds || []), id],
                        },
                        "Confirmation updated",
                      )
                    }
                  >
                    {confirmed ? "Undo" : "Record confirmation"}
                  </button>
                </div>
              );
            })
          ) : (
            <p className="form-hint">No cleaners assigned.</p>
          )}
          <p className="form-hint">
            Admin-recorded confirmation. Cleaner self-service and automatic messages are not
            connected yet.
          </p>
        </div>
        {job.type === "Vacation rental" && (
          <div className="turnover-summary">
            <span>
              <small>Guest checkout</small>
              <strong>{job.checkout || property?.checkout || "Not set"}</strong>
            </span>
            <span>
              <small>Same-day check-in</small>
              <strong>{job.checkin || "Not set"}</strong>
            </span>
            <span>
              <small>Guests</small>
              <strong>{job.guests || "Not set"}</strong>
            </span>
            <p>Manual details · channel sync not connected</p>
          </div>
        )}
        <div className="timer-panel">
          <div>
            <span className="field-caption">VISIT TIMER</span>
            <strong className={overrun ? "timer-overrun" : ""}>
              {String(Math.floor(elapsed / 3600)).padStart(2, "0")}:
              {String(Math.floor(elapsed / 60) % 60).padStart(2, "0")}:
              {String(elapsed % 60).padStart(2, "0")}
            </strong>
            <small>
              {job.startedAt
                ? "In progress · timer running"
                : job.status === "Completed"
                  ? "Completed"
                  : "Timer stopped"}
            </small>
          </div>
          {!["Completed", "Closed"].includes(job.status) && (
            <button
              className={`button ${job.startedAt ? "secondary" : "primary"}`}
              disabled={saving || !job.date}
              onClick={() =>
                job.startedAt
                  ? patch({ startedAt: undefined, elapsedSeconds: elapsed }, "Timer stopped")
                  : patch({ startedAt: Date.now(), status: "In progress" }, "Timer started")
              }
            >
              <Icon name="clock" size={16} />
              {job.startedAt ? "Stop timer" : "Start timer"}
            </button>
          )}
        </div>
        {overrun && job.startedAt && (
          <p className="form-error" role="status">
            This clean has exceeded its estimated time. Check in with the cleaner and stop the timer
            when finished. This warning appears in-app only.
          </p>
        )}
        {(property?.notes || job.notes || job.request || job.task) && (
          <div className="visit-notes">
            {property?.notes && (
              <section>
                <span className="field-caption">PROPERTY NOTES</span>
                <p>{property.notes}</p>
              </section>
            )}
            {job.notes && (
              <section>
                <span className="field-caption">SPECIAL VISIT NOTES</span>
                <p>{job.notes}</p>
              </section>
            )}
            {job.request && (
              <section className="request-note">
                <span className="field-caption">CLIENT REQUEST · MANUALLY RECORDED</span>
                <p>{job.request}</p>
              </section>
            )}
            {job.task && (
              <section>
                <span className="field-caption">FOLLOW-UP TASK</span>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    disabled={saving}
                    checked={!!job.taskDone}
                    onChange={(e) => patch({ taskDone: e.target.checked }, "Task updated")}
                  />
                  {job.task}
                </label>
                <small>
                  {job.taskAssignee === "admin"
                    ? "Admin"
                    : workspace.team.find((m) => m.id === job.taskAssignee)?.name || "Unassigned"}
                  {job.taskDue ? ` · Due ${readableDate(job.taskDue)}` : ""}
                </small>
              </section>
            )}
          </div>
        )}
        <div className="visit-billing">
          <Icon name="file" size={17} />
          <span>
            Invoicing: <strong>{job.billingMode || workspace.preferences.billingMode}</strong>
          </span>
          <small>
            {actionLabels(workspace, job).includes("Needs invoice")
              ? "Action required · ready to invoice"
              : workspace.invoices.some((i) => i.jobId === job.id)
                ? "Invoice draft created"
                : "No charge will be made automatically"}
          </small>
        </div>
        <section className="job-history-summary">
          <div>
            <span>Past visits</span>
            <strong>
              {related.filter((visit) => visit.date < today || visit.status === "Completed").length}
            </strong>
          </div>
          <div>
            <span>Upcoming visits</span>
            <strong>
              {
                related.filter(
                  (visit) => visit.date >= today && !["Completed", "Closed"].includes(visit.status),
                ).length
              }
            </strong>
          </div>
          <div>
            <span>Total labor time</span>
            <strong>
              {(
                related.reduce((sum, visit) => sum + (visit.elapsedSeconds || 0), 0) / 3600
              ).toFixed(1)}{" "}
              hrs
            </strong>
          </div>
          <div>
            <span>Total billed</span>
            <strong>
              {money(
                workspace.invoices
                  .filter((item) => related.some((visit) => visit.id === item.jobId))
                  .reduce((sum, item) => sum + item.amount, 0),
              )}
            </strong>
          </div>
        </section>
        <details className="form-details billing-history">
          <summary>Past billing & payments for this job</summary>
          <div className="history-list">
            {workspace.invoices
              .filter((item) => related.some((visit) => visit.id === item.jobId))
              .map((item) => {
                const payment = workspace.payments.find((entry) => entry.invoiceId === item.id);
                return (
                  <div key={item.id}>
                    <span>
                      <strong>
                        {item.id} · {money(item.amount)}
                      </strong>
                      <small>
                        {readableDate(item.date)} · {item.description || job.title}
                      </small>
                    </span>
                    <Badge status={payment?.status || item.status} />
                    {payment && (
                      <small>
                        {payment.method} · {payment.reference}
                      </small>
                    )}
                  </div>
                );
              })}
            {!workspace.invoices.some((item) =>
              related.some((visit) => visit.id === item.jobId),
            ) && <p className="form-hint">No invoices or payments recorded for this job.</p>}
          </div>
        </details>
        {related.length > 1 && (
          <details className="form-details related-visits">
            <summary>All {related.length} visits in this job</summary>
            <div className="profile-job-list">
              {related.map((v) => (
                <button type="button" key={v.id} onClick={() => openVisit(v.id)}>
                  <span>
                    <strong>
                      {v.date ? readableDate(v.date) : "Unscheduled"}
                      {v.date === today ? " · Today" : ""}
                    </strong>
                    <small>
                      {v.time} – {v.arrivalEnd || v.time}
                      {v.id === job.id ? " · Viewing this visit" : ""}
                    </small>
                  </span>
                  <Badge status={v.status} />
                  <Icon name="chevron" size={13} />
                </button>
              ))}
            </div>
          </details>
        )}
        <div className="form-footer">
          <button className="button secondary" onClick={addVisit}>
            <Icon name="plus" size={15} />
            Add visit to job
          </button>
          <button className="button secondary" onClick={invoice}>
            <Icon name="file" size={15} />
            Create invoice
          </button>
          {job.status !== "Completed" && job.status !== "Cancelled" && (
            <button
              className="button primary"
              disabled={saving || !job.date}
              onClick={() => save(completeVisit(workspace, job.id), "Visit completed")}
            >
              Complete visit
              <Icon name="check" size={16} />
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function MemberEditor({
  workspace,
  member,
  save,
  close,
  saving,
}: {
  workspace: Workspace;
  member?: Member;
  save: Save;
  close: () => void;
  saving: boolean;
}) {
  const [unavailable, setUnavailable] = useState(member?.unavailable || []);
  const [error, setError] = useState("");
  return (
    <Modal
      title={member ? member.name : "Good people. A great team."}
      subtitle="Cleaner details, availability, and notification preferences."
      close={close}
      wide
    >
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (unavailable.some((u) => !u.start || !u.end || u.end < u.start)) {
            setError("Every unavailable period needs a valid start and end date.");
            return;
          }
          const next: Member = {
            id: member?.id || crypto.randomUUID(),
            name: String(f.get("name")).trim(),
            role: String(f.get("role")),
            color: String(f.get("color")),
            email: String(f.get("email")),
            confirmMinutes: Number(f.get("confirmMinutes")),
            morningConfirmation: f.get("morningConfirmation") === "on",
            allowRelay: f.get("allowRelay") === "on",
            unavailable,
            bio: String(f.get("bio")).trim(),
            interests: String(f.get("interests")).trim(),
            status: member?.status || "Active",
            tipMethods: [
              { id: member?.tipMethods?.find((method) => method.provider === "Venmo")?.id || crypto.randomUUID(), provider: "Venmo" as const, label: String(f.get("venmo")), value: String(f.get("venmo")) },
              { id: member?.tipMethods?.find((method) => method.provider === "Zelle")?.id || crypto.randomUUID(), provider: "Zelle" as const, label: String(f.get("zelle")), value: String(f.get("zelle")) },
              { id: member?.tipMethods?.find((method) => method.provider === "Cash App")?.id || crypto.randomUUID(), provider: "Cash App" as const, label: String(f.get("cashApp")), value: String(f.get("cashApp")) },
              { id: member?.tipMethods?.find((method) => method.provider === "Other")?.id || crypto.randomUUID(), provider: "Other" as const, label: String(f.get("otherTip")), value: String(f.get("otherTip")) },
            ].filter((method) => method.value.trim()),
          };
          if (
            await save(
              {
                ...workspace,
                team: member
                  ? workspace.team.map((m) => (m.id === member.id ? next : m))
                  : [...workspace.team, next],
              },
              "Cleaner profile saved",
            )
          )
            close();
        }}
      >
        <div className="form-row">
          <label>
            Full name
            <input name="name" required defaultValue={member?.name} />
          </label>
          <label>
            Email address
            <input name="email" type="email" defaultValue={member?.email} />
          </label>
        </div>
        <div className="form-row">
          <label>
            Role
            <select name="role" defaultValue={member?.role}>
              {["Cleaning professional", "Team lead", "Business owner", "Subcontractor"].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
          </label>
          <label>
            Profile color
            <select name="color" defaultValue={member?.color}>
              {["green", "peach", "lavender", "blue"].map((v) => (
                <option
                  key={v}
                  disabled={workspace.team.some((item) => item.id !== member?.id && item.color === v)}
                >
                  {v}
                </option>
              ))}
            </select>
            <small className="form-hint">Colors already assigned to another cleaner are unavailable.</small>
          </label>
        </div>
        <label>
          Short biography
          <textarea name="bio" rows={3} maxLength={500} defaultValue={member?.bio} placeholder="A short introduction clients can see when profiles are enabled." />
        </label>
        <label>
          Personal facts or interests
          <input name="interests" maxLength={200} defaultValue={member?.interests} placeholder="Optional interests or why you enjoy serving clients" />
        </label>
        <div className="section-caption">
          <Icon name="dollar" size={16} />
          Direct tipping profiles
        </div>
        <div className="form-row">
          <label>Venmo handle or link<input name="venmo" defaultValue={member?.tipMethods?.find((method) => method.provider === "Venmo")?.value} /></label>
          <label>Zelle contact<input name="zelle" defaultValue={member?.tipMethods?.find((method) => method.provider === "Zelle")?.value} /></label>
        </div>
        <div className="form-row">
          <label>Cash App handle or link<input name="cashApp" defaultValue={member?.tipMethods?.find((method) => method.provider === "Cash App")?.value} /></label>
          <label>Other method or link<input name="otherTip" defaultValue={member?.tipMethods?.find((method) => method.provider === "Other")?.value} /></label>
        </div>
        <p className="integration-hint">
          Direct tips happen outside Clenova. A link or handle is displayed, but no external tip is marked paid without confirmation.
        </p>
        <div className="section-caption">
          <Icon name="calendar" size={16} />
          Unavailable dates
        </div>
        <p className="form-hint">
          You’re editing as admin and can override the notice rule. Cleaner-submitted requests are
          reviewed in Operations before approved dates block scheduling.
        </p>
        {unavailable.map((u) => (
          <div className="timeoff-editor" key={u.id}>
            <div className="form-row">
              <label>
                From
                <input
                  type="date"
                  required
                  value={u.start}
                  onChange={(e) =>
                    setUnavailable(
                      unavailable.map((x) => (x.id === u.id ? { ...x, start: e.target.value } : x)),
                    )
                  }
                />
              </label>
              <label>
                Through
                <input
                  type="date"
                  required
                  value={u.end}
                  onChange={(e) =>
                    setUnavailable(
                      unavailable.map((x) => (x.id === u.id ? { ...x, end: e.target.value } : x)),
                    )
                  }
                />
              </label>
            </div>
            <label>
              Reason
              <input
                value={u.reason}
                onChange={(e) =>
                  setUnavailable(
                    unavailable.map((x) => (x.id === u.id ? { ...x, reason: e.target.value } : x)),
                  )
                }
              />
            </label>
            <button
              type="button"
              className="text-button"
              onClick={() => setUnavailable(unavailable.filter((x) => x.id !== u.id))}
            >
              Remove dates
            </button>
          </div>
        ))}
        <button
          className="button secondary"
          type="button"
          onClick={() =>
            setUnavailable([
              ...unavailable,
              {
                id: crypto.randomUUID(),
                start: plusDays(today, 8),
                end: plusDays(today, 8),
                reason: "",
              },
            ])
          }
        >
          <Icon name="plus" size={15} />
          Add unavailable dates
        </button>
        <div className="section-caption">
          <Icon name="bell" size={16} />
          Readiness preferences
        </div>
        <label className="checkbox-label">
          <input
            type="checkbox"
            name="morningConfirmation"
            defaultChecked={member?.morningConfirmation ?? true}
          />
          Request a morning-of confirmation
        </label>
        <label>
          Alert admin if unconfirmed this many minutes before arrival
          <input
            type="number"
            name="confirmMinutes"
            min="0"
            max="1440"
            defaultValue={member?.confirmMinutes ?? 60}
          />
        </label>
        <label className="checkbox-label">
          <input type="checkbox" name="allowRelay" defaultChecked={member?.allowRelay} />
          Allow masked calling & shared client texts once connected
        </label>
        <p className="integration-hint">
          <Icon name="help" size={14} />
          Preferences are saved only. The Neat Freak role preview hides client phone numbers, but
          production access still requires server-enforced roles. Automatic alerts and masked
          communication also require a messaging provider and scheduled workers.
        </p>
        {error && <p className="form-error">{error}</p>}
        <div className="form-footer">
          <button className="button secondary" type="button" onClick={close}>
            Cancel
          </button>
          <button className="button primary" disabled={saving}>
            Save cleaner
            <Icon name="check" size={16} />
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function DocumentEditor({
  workspace,
  kind,
  existing,
  initialJobId,
  initialClientId,
  save,
  saving,
  close,
}: {
  workspace: Workspace;
  kind: "invoice" | "quote";
  existing?: Invoice | Quote;
  initialJobId?: string;
  initialClientId?: string;
  save: Save;
  saving: boolean;
  close: () => void;
}) {
  const originalInvoice = kind === "invoice" ? (existing as Invoice | undefined) : undefined;
  const initialJob = workspace.jobs.find((j) => j.id === (originalInvoice?.jobId || initialJobId));
  const [clientId, setClientId] = useState(
    existing?.clientId || initialJob?.clientId || initialClientId || workspace.clients[0]?.id || "",
  );
  const [jobId, setJobId] = useState(initialJob?.id || "");
  const [amount, setAmount] = useState(String(existing?.amount ?? initialJob?.price ?? ""));
  const originalQuote = kind === "quote" ? (existing as Quote | undefined) : undefined;
  const [propertyId, setPropertyId] = useState(originalQuote?.propertyId || "");
  const [lineItems, setLineItems] = useState(
    originalQuote?.lineItems || [
      {
        id: crypto.randomUUID(),
        title: "",
        description: "",
        quantity: 1,
        price: 0,
        optional: false,
      },
    ],
  );
  const [discount, setDiscount] = useState(originalQuote?.discount || 0);
  const [taxRate, setTaxRate] = useState(originalQuote?.taxRate || 0);
  const subtotal = lineItems.reduce((sum, item) => sum + item.quantity * item.price, 0);
  const quoteTotal = Math.max(0, subtotal - discount) * (1 + taxRate / 100);
  const [collecting, setCollecting] = useState(false);
  const savedPaymentMethods = workspace.paymentMethods.filter((method) => method.clientId === clientId);
  const preferredPaymentMethod =
    savedPaymentMethods.find((method) => method.isDefault) || savedPaymentMethods[0];
  const balance = originalInvoice ? invoiceBalance(originalInvoice, workspace.payments) : 0;
  if (collecting && originalInvoice) return (
    <Modal title={`Record payment for ${originalInvoice.id}`} close={() => setCollecting(false)}>
      <form className="form" onSubmit={async (event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const paid = Number(fields.get("amount"));
        if (paid <= 0 || paid > balance) return;
        const payments = [...workspace.payments, {
          id: crypto.randomUUID(), invoiceId: originalInvoice.id, jobId: originalInvoice.jobId,
          clientId: originalInvoice.clientId || initialJob?.clientId || clientId,
          amount: paid, method: String(fields.get("method")), date: String(fields.get("date")),
          reference: String(fields.get("reference")), notes: String(fields.get("notes")), status: "Recorded",
        }];
        if (await save({ ...workspace, payments, invoices: workspace.invoices.map((invoice) =>
          invoice.id === originalInvoice.id ? { ...invoice, status: invoiceStatus(invoice, payments) } : invoice
        ) }, "Payment recorded")) setCollecting(false);
      }}>
        <p>Record a payment already received. No charge or receipt email is sent.</p>
        <label>Amount ($)<input name="amount" type="number" min=".01" max={balance} step=".01" defaultValue={balance} required /></label>
        <label>Date<input type="date" name="date" defaultValue={today} required /></label>
        <label>Method<select name="method">{["Cash", "Check", "Credit card", "Bank transfer", "Other"].map((method) => <option key={method}>{method}</option>)}</select></label>
        <label>Reference<input name="reference" placeholder="Check number or transaction ID" /></label>
        <label>Notes<textarea name="notes" /></label>
        <button className="button primary" disabled={saving}>Record payment</button>
      </form>
    </Modal>
  );
  return (
    <Modal
      title={
        kind === "quote"
          ? existing
            ? "Edit quote draft."
            : "A clear quote. A confident start."
          : existing
            ? "Edit invoice draft."
            : "Invoice on your terms."
      }
      subtitle="Workspace only · no email or payment will be sent."
      close={close}
    >
      {!workspace.clients.length ? (
        <Empty title="Add a client first" text="Quotes and invoices need a client to belong to." />
      ) : (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
            const id =
              existing?.id ||
              `${kind === "quote" ? "QUO" : "INV"}-${crypto.randomUUID().slice(0, 8)}`;
            const shared = {
              id,
              clientId,
              amount: Number(amount),
              date: String(f.get("date")),
              status: existing?.status || "Draft",
              notes: String(f.get("notes")),
            };
            let next: Workspace;
            if (kind === "quote") {
              const quote: Quote = {
                ...shared,
                amount: quoteTotal,
                title: String(f.get("description")),
                propertyId,
                number: String(f.get("number")),
                salespersonId: String(f.get("salesperson")),
                lineItems,
                discount,
                taxRate,
                depositType: String(f.get("depositType")),
                depositValue: Number(f.get("depositValue")) || 0,
                depositRequired: f.get("depositRequired") === "on",
                clientMessage: String(f.get("clientMessage")),
                contract: String(f.get("contract")),
                requireCard: f.get("requireCard") === "on",
              };
              next = {
                ...workspace,
                quotes: existing
                  ? workspace.quotes.map((q) => (q.id === id ? quote : q))
                  : [...workspace.quotes, quote],
              };
            } else {
              const invoice: Invoice = {
                ...shared,
                sentAt: originalInvoice?.sentAt || (action === "send" ? new Date().toISOString() : undefined),
                jobId,
                description: String(f.get("description")),
                dueDate: String(f.get("dueDate")),
                paymentMethod: String(f.get("paymentMethod")),
                paymentReference: String(f.get("paymentReference")),
                paymentNotes: String(f.get("paymentNotes")),
                paymentDate: String(f.get("paymentDate")),
                paymentSchedule: String(f.get("paymentSchedule")),
              };
              invoice.status = invoiceStatus(invoice, workspace.payments);
              next = {
                ...workspace,
                invoices: existing
                  ? workspace.invoices.map((i) => (i.id === id ? invoice : i))
                  : [...workspace.invoices, invoice],
              };
            }
            if (await save(next, action === "send" ? "Invoice marked sent in workspace; no email delivered" : "Document saved")) close();
          }}
        >
          <label>
            Client
            <select
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setJobId("");
              }}
            >
              {workspace.clients.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {kind === "quote" && (
            <>
              <div className="form-row">
                <label>
                  Client property
                  <select
                    value={propertyId}
                    onChange={(e) => setPropertyId(e.target.value)}
                    required
                  >
                    <option value="">Choose a property</option>
                    {workspace.properties
                      .filter((property) => property.clientId === clientId)
                      .map((property) => (
                        <option value={property.id} key={property.id}>
                          {property.name} — {property.address}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Salesperson
                  <select name="salesperson" defaultValue={originalQuote?.salespersonId}>
                    <option value="">Admin</option>
                    {workspace.team.map((member) => (
                      <option value={member.id} key={member.id}>
                        {member.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="form-row">
                <label>
                  Quote number
                  <input
                    name="number"
                    required
                    defaultValue={originalQuote?.number || `QUO-${Date.now().toString().slice(-6)}`}
                  />
                </label>
                <label>
                  Status
                  <select name="status" defaultValue={originalQuote?.status || "Draft"}>
                    {["Draft", "Sent", "Viewed", "Approved", "Declined"].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Start from a saved template
                <select
                  onChange={(e) => {
                    if (e.target.value === "turnover")
                      setLineItems([
                        {
                          id: crypto.randomUUID(),
                          title: "Vacation rental turnover",
                          description: "Guest-ready turnover service",
                          quantity: 1,
                          price: 175,
                          optional: false,
                        },
                        {
                          id: crypto.randomUUID(),
                          title: "Linen service",
                          description: "Wash, dry, and reset linens",
                          quantity: 1,
                          price: 45,
                          optional: true,
                        },
                      ]);
                    if (e.target.value === "deep")
                      setLineItems([
                        {
                          id: crypto.randomUUID(),
                          title: "Deep clean",
                          description: "Detailed top-to-bottom cleaning",
                          quantity: 1,
                          price: 325,
                          optional: false,
                        },
                      ]);
                  }}
                >
                  <option value="">Create from scratch</option>
                  <option value="turnover">Vacation rental turnover</option>
                  <option value="deep">Residential deep clean</option>
                </select>
              </label>
            </>
          )}
          {kind === "invoice" && (
            <label>
              Link a visit (optional)
              <select
                value={jobId}
                onChange={(e) => {
                  setJobId(e.target.value);
                  const job = workspace.jobs.find((j) => j.id === e.target.value);
                  if (job) setAmount(String(job.price));
                }}
              >
                <option value="">Custom invoice · no linked visit</option>
                {workspace.jobs
                  .filter((j) => j.clientId === clientId)
                  .map((j) => (
                    <option value={j.id} key={j.id}>
                      {j.title} · {j.date ? readableDate(j.date) : "Unscheduled"}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <label>
            {kind === "quote" ? "Quote title" : "Service description"}
            <input
              name="description"
              required
              defaultValue={
                kind === "quote"
                  ? (existing as Quote)?.title
                  : originalInvoice?.description ||
                    workspace.jobs.find((j) => j.id === jobId)?.title
              }
              placeholder="e.g. Monthly cleaning service"
            />
          </label>
          {kind === "quote" && (
            <div className="quote-builder">
              <div className="section-caption">
                <Icon name="list" size={16} />
                Services & line items
              </div>
              {lineItems.map((item, index) => (
                <section className="line-item-editor" key={item.id}>
                  <div className="line-item-heading">
                    <strong>Line item {index + 1}</strong>
                    {lineItems.length > 1 && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() =>
                          setLineItems(lineItems.filter((entry) => entry.id !== item.id))
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <input
                    aria-label="Service title"
                    list="billable-template-options"
                    value={item.title}
                    required
                    placeholder="Service title / product"
                    onChange={(e) => {
                      const template = workspace.billableTemplates.find(
                        (saved) => saved.title.toLowerCase() === e.target.value.toLowerCase(),
                      );
                      setLineItems(
                        lineItems.map((entry) =>
                          entry.id === item.id
                            ? template
                              ? {
                                  ...entry,
                                  title: template.title,
                                  description: template.description,
                                  quantity: template.quantity,
                                  price: template.price,
                                  optional: template.optional,
                                }
                              : { ...entry, title: e.target.value }
                            : entry,
                        ),
                      );
                    }}
                  />
                  <datalist id="billable-template-options">
                    {workspace.billableTemplates.map((template) => (
                      <option value={template.title} key={template.id}>{template.description}</option>
                    ))}
                  </datalist>
                  <textarea
                    aria-label="Service description"
                    value={item.description}
                    rows={2}
                    placeholder="Description shown to client"
                    onChange={(e) =>
                      setLineItems(
                        lineItems.map((entry) =>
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
                          setLineItems(
                            lineItems.map((entry) =>
                              entry.id === item.id
                                ? { ...entry, quantity: Number(e.target.value) }
                                : entry,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>
                      Unit price ($)
                      <input
                        type="number"
                        min="0"
                        step=".01"
                        value={item.price}
                        onChange={(e) =>
                          setLineItems(
                            lineItems.map((entry) =>
                              entry.id === item.id
                                ? { ...entry, price: Number(e.target.value) }
                                : entry,
                            ),
                          )
                        }
                      />
                    </label>
                  </div>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={item.optional}
                      onChange={(e) =>
                        setLineItems(
                          lineItems.map((entry) =>
                            entry.id === item.id ? { ...entry, optional: e.target.checked } : entry,
                          ),
                        )
                      }
                    />
                    Optional — client must actively select this line item
                  </label>
                </section>
              ))}
              <button
                type="button"
                className="button secondary"
                onClick={() =>
                  setLineItems([
                    ...lineItems,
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
                Add service / product
              </button>
              <label>
                Additional text or disclosure
                <textarea
                  name="clientMessage"
                  rows={2}
                  defaultValue={originalQuote?.clientMessage}
                  placeholder="Information shown after the line items"
                />
              </label>
              <div className="form-row">
                <label>
                  Discount ($)
                  <input
                    type="number"
                    min="0"
                    step=".01"
                    value={discount}
                    onChange={(e) => setDiscount(Number(e.target.value))}
                  />
                </label>
                <label>
                  Tax rate (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step=".01"
                    value={taxRate}
                    onChange={(e) => setTaxRate(Number(e.target.value))}
                  />
                </label>
              </div>
              <div className="quote-totals">
                <span>
                  Subtotal <strong>{money(subtotal)}</strong>
                </span>
                <span>
                  Discount <strong>−{money(discount)}</strong>
                </span>
                <span>
                  Tax <strong>{money((Math.max(0, subtotal - discount) * taxRate) / 100)}</strong>
                </span>
                <span>
                  Total <strong>{money(quoteTotal)}</strong>
                </span>
              </div>
              <div className="form-row">
                <label>
                  Deposit type
                  <select name="depositType" defaultValue={originalQuote?.depositType || "None"}>
                    <option>None</option>
                    <option>Percent</option>
                    <option>Fixed amount</option>
                    <option>Two-payment schedule</option>
                  </select>
                </label>
                <label>
                  Deposit % or $
                  <input
                    name="depositValue"
                    type="number"
                    min="0"
                    step=".01"
                    defaultValue={originalQuote?.depositValue}
                  />
                </label>
              </div>
              <label className="checkbox-label">
                <input
                  name="depositRequired"
                  type="checkbox"
                  defaultChecked={originalQuote?.depositRequired}
                />
                Deposit required before work moves forward
              </label>
              <label>
                Contract / disclaimer requiring signature
                <textarea
                  name="contract"
                  rows={3}
                  defaultValue={originalQuote?.contract}
                  placeholder="Terms the client must accept and sign"
                />
              </label>
              <label className="checkbox-label">
                <input
                  name="requireCard"
                  type="checkbox"
                  defaultChecked={originalQuote?.requireCard}
                />
                Require client to save a card through the payment provider before approval
              </label>
              <p className="integration-hint">
                <Icon name="help" size={13} />
                Client signature, optional-item approval, uploads, and card collection are
                represented in the quote but require a public client approval flow and payment
                provider before they can be sent.
              </p>
            </div>
          )}
          <div className="form-row">
            <label>
              Date
              <input type="date" name="date" required defaultValue={existing?.date || today} />
            </label>
            {kind === "invoice" && (
              <label>
                Amount ($)
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  step=".01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
            )}
          </div>
          {kind === "invoice" && (
            <>
              <div className="form-row">
                <label>
                  Due date
                  <input
                    type="date"
                    name="dueDate"
                    defaultValue={originalInvoice?.dueDate || plusDays(today, 14)}
                  />
                </label>
                <div><Badge status={originalInvoice ? invoiceStatus(originalInvoice, workspace.payments) : "Draft"} />
                  {originalInvoice && <p>Balance due: {balance.toLocaleString("en-US", { style: "currency", currency: "USD" })}</p>}
                </div>
              </div>
              {originalInvoice && <section className="form-details">
                <strong>Payments</strong>
                {workspace.payments.filter((payment) => payment.invoiceId === originalInvoice.id).map((payment) => (
                  <p key={payment.id}>{readableDate(payment.date)} · {payment.method} · ${payment.amount.toFixed(2)}</p>
                ))}
                {!workspace.payments.some((payment) => payment.invoiceId === originalInvoice.id) && <p>No payments yet.</p>}
                {balance > 0 && invoiceStatus(originalInvoice, workspace.payments) !== "Draft" &&
                  <button className="button primary" type="button" onClick={() => setCollecting(true)}>Collect payment</button>}
              </section>}
              <div className="section-caption">
                <Icon name="dollar" size={16} />
                Payment & collection
              </div>
              <label>
                Payment method
                <select
                  name="paymentMethod"
                  defaultValue={originalInvoice?.paymentMethod || "Card"}
                >
                  {preferredPaymentMethod && (
                    <option value={`Saved ${preferredPaymentMethod.id}`}>
                      Bill using previously used method · {preferredPaymentMethod.brand || preferredPaymentMethod.type}
                      {preferredPaymentMethod.last4 ? ` •••• ${preferredPaymentMethod.last4}` : ""}
                    </option>
                  )}
                  <option>Card</option>
                  <option>ACH</option>
                  <option>Check</option>
                  <option>Venmo / Zelle</option>
                </select>
              </label>
              {preferredPaymentMethod && (
                <p className="form-hint">
                  Preferred method: {preferredPaymentMethod.brand || preferredPaymentMethod.type}
                  {preferredPaymentMethod.last4 ? ` ending ${preferredPaymentMethod.last4}` : ""}.
                  Selecting it records the billing preference only; creating this invoice does not charge it.
                </p>
              )}
              <label>
                Payment schedule
                <select
                  name="paymentSchedule"
                  defaultValue={originalInvoice?.paymentSchedule || "Due on receipt"}
                >
                  <option>Due on receipt</option>
                  <option>Schedule for due date</option>
                  <option>Two installments</option>
                  <option>Monthly — first day</option>
                  <option>Monthly — last day</option>
                  <option>After each visit</option>
                  <option>Custom</option>
                </select>
              </label>
              <div className="form-row">
                <label>
                  Payment / check reference
                  <input
                    name="paymentReference"
                    defaultValue={originalInvoice?.paymentReference}
                    placeholder="Check #, confirmation, or reference"
                  />
                </label>
                <label>
                  Payment date
                  <input
                    type="date"
                    name="paymentDate"
                    defaultValue={originalInvoice?.paymentDate}
                  />
                </label>
              </div>
              <label>
                Payment notes
                <textarea
                  name="paymentNotes"
                  rows={2}
                  defaultValue={originalInvoice?.paymentNotes}
                  placeholder="Check details, Venmo/Zelle note, or collection instructions"
                />
              </label>
              <label className="checkbox-label">
                <input type="checkbox" defaultChecked={workspace.preferences.saveCard} />
                Offer to save card through secure provider-hosted fields
              </label>
              <p className="integration-hint">
                <Icon name="shield" size={13} />
                No card or bank details are collected here. Card, ACH, Venmo/Zelle, and scheduled
                charges require a connected provider and client consent.
              </p>
            </>
          )}
          <label>
            Notes & terms
            <textarea name="notes" rows={3} defaultValue={existing?.notes} />
          </label>
          <div className="form-footer">
            <button type="button" className="button secondary" onClick={close}>
              Cancel
            </button>
            <button className="button secondary" disabled={saving}>
              Save
              <Icon name="file" size={16} />
            </button>
            {kind === "invoice" && (!originalInvoice || invoiceStatus(originalInvoice, workspace.payments) === "Draft") &&
              <button className="button primary" value="send" disabled={saving}>Mark sent (no delivery)</button>}
          </div>
        </form>
      )}
    </Modal>
  );
}