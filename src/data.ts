export type Client = {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  type: string;
  notes: string;
  preferredCommunication?: "Email" | "Text" | "Both";
  preferredPaymentMethodId?: string;
  reviewCompletedAt?: string;
};
export type Property = {
  id: string;
  clientId: string;
  name: string;
  address: string;
  type: string;
  notes: string;
  checkout: string;
  checkin: string;
};
export type TimeOff = { id: string; start: string; end: string; reason: string };
export type TipMethod = { id: string; provider: "Venmo" | "Zelle" | "Cash App" | "Other"; label: string; value: string };
export type Member = {
  id: string;
  name: string;
  role: string;
  color: string;
  email?: string;
  unavailable?: TimeOff[];
  confirmMinutes?: number;
  morningConfirmation?: boolean;
  allowRelay?: boolean;
  phone?: string;
  photoIndex?: number;
  bio?: string;
  interests?: string;
  tipMethods?: TipMethod[];
  status?: "Invited" | "Pending review" | "Active" | "Inactive";
};
export type Job = {
  id: string;
  title: string;
  clientId: string;
  date: string;
  time: string;
  duration: number;
  memberId: string;
  price: number;
  status: string;
  type: string;
  notes: string;
  checklist?: boolean[];
  propertyId?: string;
  memberIds?: string[];
  seriesId?: string;
  number?: string;
  arrivalEnd?: string;
  notifyEmail?: boolean;
  billingMode?: string;
  task?: string;
  taskAssignee?: string;
  taskDue?: string;
  taskDone?: boolean;
  request?: string;
  startedAt?: number;
  elapsedSeconds?: number;
  confirmedMemberIds?: string[];
  checkout?: string;
  checkin?: string;
  guests?: number;
  recurrence?: string;
  lineItems?: LineItem[];
  customChecklist?: string[];
  requiredPhotoCount?: number;
  photosVisibleToClient?: boolean;
  billingBasis?: string;
  invoiceFrequency?: string;
  jobInstructions?: string;
  scheduleEndDate?: string;
  arrivalWindow?: boolean;
  anytime?: boolean;
  endTime?: string;
  attachments?: { id: string; name: string; type: string; size: number }[];
  closeReason?: string;
  closedAt?: string;
  depositType?: string;
  depositValue?: number;
  splitPaymentType?: string;
  splitPaymentValue?: number;
  taxRate?: number;
  discount?: number;
  automaticInvoice?: boolean;
  customInvoiceDate?: string;
  quoteId?: string;
};
export type Invoice = {
  id: string;
  jobId: string;
  date: string;
  amount: number;
  status: string;
  clientId?: string;
  description?: string;
  dueDate?: string;
  notes?: string;
  paymentMethod?: string;
  paymentReference?: string;
  paymentNotes?: string;
  paymentDate?: string;
  paymentSchedule?: string;
  sentAt?: string;
};
export function invoiceBalance(invoice: Invoice, payments: Payment[]) {
  const paid = payments.filter((payment) => payment.invoiceId === invoice.id &&
    ["Succeeded", "Recorded", "Paid"].includes(payment.status))
    .reduce((sum, payment) => sum + Math.round(payment.amount * 100), 0);
  return Math.max(0, Math.round(invoice.amount * 100) - paid) / 100;
}
export function invoiceStatus(invoice: Invoice, payments: Payment[], day = dateKey(new Date())) {
  const balance = invoiceBalance(invoice, payments);
  if (!balance) return "Paid";
  if (balance < invoice.amount) return "Partially paid";
  if (!invoice.sentAt && !["Sent", "Awaiting payment"].includes(invoice.status)) return "Draft";
  return invoice.dueDate && invoice.dueDate < day ? "Past due" : "Awaiting payment";
}
export type LineItem = {
  id: string;
  title: string;
  description: string;
  quantity: number;
  price: number;
  optional: boolean;
  approved?: boolean;
};
export type Quote = {
  id: string;
  clientId: string;
  title: string;
  amount: number;
  notes: string;
  date: string;
  status: string;
  propertyId?: string;
  number?: string;
  salespersonId?: string;
  lineItems?: LineItem[];
  discount?: number;
  taxRate?: number;
  depositType?: string;
  depositValue?: number;
  depositRequired?: boolean;
  clientMessage?: string;
  contract?: string;
  requireCard?: boolean;
};
export type Task = {
  id: string;
  title: string;
  assigneeId: string;
  dueDate: string;
  status: string;
  notes: string;
  relatedType?: string;
  relatedId?: string;
};
export type RequestLead = {
  id: string;
  clientName: string;
  email: string;
  phone: string;
  source: string;
  service: string;
  status: string;
  assigneeId: string;
  createdAt: string;
  notes: string;
};
export type Talent = {
  id: string;
  name: string;
  email: string;
  phone: string;
  source: string;
  sourceUrl: string;
  status: string;
  reason: string;
  notes: string;
};
export type Message = {
  id: string;
  threadType: string;
  threadId: string;
  sender: string;
  body: string;
  createdAt: string;
};
export type Payment = {
  id: string;
  clientId: string;
  jobId: string;
  invoiceId: string;
  date: string;
  amount: number;
  status: string;
  method: string;
  reference: string;
  notes: string;
};
export type TimeAdjustment = {
  id: string;
  adjustedAt: string;
  adjustedBy: string;
  reason: string;
  previousClockIn: string;
  previousClockOut?: string;
};
export type TimeEntry = {
  id: string;
  jobId: string;
  memberId: string;
  clockIn: string;
  clockOut?: string;
  adjustments: TimeAdjustment[];
};
export type VisitFeedback = {
  id: string;
  clientId: string;
  jobId: string;
  memberId: string;
  rating: "Unhappy" | "Neutral" | "Happy";
  note: string;
  createdAt: string;
};
export type AvailabilityRequest = {
  id: string;
  memberId: string;
  kind: "Unavailable" | "Available for additional work";
  start: string;
  end: string;
  startTime?: string;
  endTime?: string;
  reason: string;
  status: "Pending" | "Approved" | "Denied" | "Clarification requested";
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  decisionNote?: string;
};
export type ActivityRecord = {
  id: string;
  type: "Visit skipped" | "Visit changed" | "Instructions changed" | "Internal note";
  jobId: string;
  actor: string;
  createdAt: string;
  summary: string;
  reason?: string;
  memberIds?: string[];
};
export type InternalNote = {
  id: string;
  jobId: string;
  visitId?: string;
  author: string;
  body: string;
  createdAt: string;
};
export type NotificationRecord = {
  id: string;
  userType: "Cleaner" | "Client" | "Admin";
  recipientId: string;
  jobId?: string;
  type: string;
  title: string;
  body: string;
  createdAt: string;
  readAt?: string;
  delivery: "In app" | "Pending provider" | "Delivered" | "Failed";
  dedupeKey: string;
};
export type ReviewRequest = {
  id: string;
  clientId: string;
  jobId: string;
  requestedAt: string;
  status: "Scheduled" | "Sent" | "Confirmed" | "Cancelled";
};
export type BillableTemplate = {
  id: string;
  title: string;
  description: string;
  price: number;
  quantity: number;
  optional: boolean;
  cleaningType?: string;
  category?: string;
};
export type SavedPaymentMethod = {
  id: string;
  clientId: string;
  provider: string;
  processorMethodId: string;
  type: string;
  brand?: string;
  last4?: string;
  isDefault: boolean;
  authorization: "Active" | "Revoked";
};
export type Workspace = {
  clients: Client[];
  jobs: Job[];
  team: Member[];
  invoices: Invoice[];
  company: string;
  properties: Property[];
  quotes: Quote[];
  tasks: Task[];
  requests: RequestLead[];
  talent: Talent[];
  messages: Message[];
  payments: Payment[];
  timeEntries: TimeEntry[];
  feedback: VisitFeedback[];
  availabilityRequests: AvailabilityRequest[];
  activity: ActivityRecord[];
  internalNotes: InternalNote[];
  notifications: NotificationRecord[];
  reviewRequests: ReviewRequest[];
  billableTemplates: BillableTemplate[];
  paymentMethods: SavedPaymentMethod[];
  preferences: {
    displayName: string;
    billingMode: string;
    saveCard: boolean;
    reminder24h: boolean;
    weeklyDigestDay?: string;
    morningTextTime?: string;
    escalationTime?: string;
    automaticPayments?: "Required" | "Optional" | "Disabled";
    reviewRequestsEnabled?: boolean;
    reviewRequestDelayHours?: number;
    reviewRequestMessage?: string;
    tippingMode?: "Disabled" | "Invoice" | "Direct" | "Invoice and direct";
    cleanerProfilesVisible?: boolean;
    jobChangeNotifications?: boolean;
  };
};
export const money = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
export const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const today = dateKey(new Date());
export const dayOffset = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return dateKey(d);
};
export const readableDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const initials = (name: string) =>
  name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("");
export function demoWorkspace(): Workspace {
  const clients: Client[] = [
    {
      id: "c1",
      name: "Olivia Rhye",
      email: "olivia@example.com",
      phone: "(512) 555-0101",
      address: "1248 Maplewood Drive, Austin, TX",
      type: "Residential",
      notes: "Please use fragrance-free products. Friendly golden retriever at home.",
    },
    {
      id: "c2",
      name: "Phoenix Baker",
      email: "phoenix@example.com",
      phone: "(512) 555-0102",
      address: "320 East 6th Street, Austin, TX",
      type: "Vacation rental",
      notes: "Two-bedroom vacation rental. Restock toiletries and check linens.",
    },
    {
      id: "c3",
      name: "Lana Steiner",
      email: "lana@example.com",
      phone: "(512) 555-0103",
      address: "842 Oakridge Lane, Austin, TX",
      type: "Residential",
      notes: "Three-bedroom home. Focus on kitchen and bathrooms.",
    },
    {
      id: "c4",
      name: "Northside Studio",
      email: "hello@example.com",
      phone: "(512) 555-0104",
      address: "56 North Loop Boulevard, Austin, TX",
      type: "Commercial",
      notes: "Office clean. Please do not move equipment.",
    },
    {
      id: "c5",
      name: "Demi Wilkinson",
      email: "demi@example.com",
      phone: "(512) 555-0105",
      address: "107 Willow Creek Road, Austin, TX",
      type: "Vacation rental",
      notes: "Guest checkout at 10 am. Ready for check-in by 3 pm.",
    },
    {
      id: "c6",
      name: "Drew Cano",
      email: "drew@example.com",
      phone: "(512) 555-0106",
      address: "216 Barton Springs Road, Austin, TX",
      type: "Residential",
      notes: "",
    },
  ];
  const team: Member[] = [
    {
      id: "t1",
      name: "Maria Garcia",
      role: "Team lead",
      color: "peach",
      email: "maria@freshstart.example",
      phone: "(512) 555-0201",
      photoIndex: 0,
    },
    {
      id: "t2",
      name: "James Wilson",
      role: "Cleaning professional",
      color: "lavender",
      email: "james@freshstart.example",
      phone: "(512) 555-0202",
      photoIndex: 1,
    },
    {
      id: "t3",
      name: "Sarah Miller",
      role: "Cleaning professional",
      color: "green",
      email: "sarah@freshstart.example",
      phone: "(512) 555-0203",
      photoIndex: 2,
    },
    {
      id: "t4",
      name: "Alex Johnson",
      role: "Cleaning professional",
      color: "blue",
      email: "alex@freshstart.example",
      phone: "(512) 555-0204",
      photoIndex: 3,
    },
  ];
  const specs = [
    ["c1", "t1", "Recurring home clean", "09:00", 2, 160, "Completed", "Residential", 0],
    ["c2", "t2", "Downtown loft turnover", "10:00", 2, 125, "In progress", "Vacation rental", 0],
    ["c3", "t3", "Deep clean", "11:30", 3, 240, "Scheduled", "Residential", 0],
    ["c4", "t1", "Weekly office clean", "14:00", 2, 280, "Scheduled", "Commercial", 0],
    ["c5", "t4", "Willow Creek turnover", "13:00", 2, 145, "Scheduled", "Vacation rental", 0],
    ["c6", "t2", "Move-out clean", "15:00", 3, 320, "Scheduled", "Residential", 0],
    ["c1", "t3", "Recurring home clean", "09:00", 2, 160, "Scheduled", "Residential", 1],
    ["c5", "t4", "Guest-ready turnover", "11:00", 2, 145, "Scheduled", "Vacation rental", 1],
    ["c4", "t1", "Office refresh", "14:00", 2, 280, "Scheduled", "Commercial", 2],
    ["c2", "t2", "Downtown loft turnover", "10:00", 2, 125, "Scheduled", "Vacation rental", 3],
    ["c3", "t3", "Maintenance clean", "09:00", 2, 160, "Completed", "Residential", -1],
    ["c4", "t1", "Weekly office clean", "14:00", 2, 280, "Completed", "Commercial", -2],
  ];
  const jobs: Job[] = specs.map((s, i) => ({
    id: `j${i + 1}`,
    clientId: String(s[0]),
    memberId: String(s[1]),
    title: String(s[2]),
    time: String(s[3]),
    duration: Number(s[4]),
    price: Number(s[5]),
    status: String(s[6]),
    type: String(s[7]),
    date: dayOffset(Number(s[8])),
    notes: "",
    checklist: Array(5).fill(s[6] === "Completed"),
  }));
  const workspace = normalizeWorkspace({
    company: "Fresh Start Cleaning",
    clients,
    jobs,
    team,
    properties: [],
    quotes: [],
    tasks: [],
    requests: [],
    talent: [],
    messages: [],
    payments: [],
    timeEntries: [],
    feedback: [],
    availabilityRequests: [],
    activity: [],
    internalNotes: [],
    notifications: [],
    reviewRequests: [],
    billableTemplates: [],
    paymentMethods: [],
    preferences: {
      displayName: "Jamie",
      billingMode: "Remind me",
      saveCard: false,
      reminder24h: true,
      weeklyDigestDay: "Sunday",
      morningTextTime: "07:00",
      escalationTime: "09:15",
      automaticPayments: "Disabled",
      reviewRequestsEnabled: false,
      reviewRequestDelayHours: 24,
      reviewRequestMessage: "Thank you for choosing us. Would you share your experience on Google?",
      tippingMode: "Disabled",
      cleanerProfilesVisible: true,
      jobChangeNotifications: true,
    },
    invoices: [
      { id: "INV-1001", jobId: "j11", date: dayOffset(-1), amount: 160, status: "Draft" },
      { id: "INV-1002", jobId: "j12", date: dayOffset(-2), amount: 280, status: "Draft" },
    ],
  });
  workspace.properties.push({
    id: "property-c2-lake",
    clientId: "c2",
    name: "Lakeside guesthouse",
    address: "82 Lake Austin Boulevard, Austin, TX",
    type: "Vacation rental",
    notes: "Use fragrance-free products. Check patio furniture.",
    checkout: "10:00",
    checkin: "16:00",
  });
  const recurring = workspace.jobs[0];
  workspace.jobs = workspace.jobs.map((j) =>
    j.id === "j7"
      ? {
          ...j,
          date: dayOffset(7),
          seriesId: recurring.id,
          number: recurring.number,
          title: recurring.title,
          recurrence: "Weekly",
        }
      : j.id === "j10"
        ? { ...j, seriesId: "j2", number: workspace.jobs[1].number }
        : j,
  );
  workspace.jobs[2].task = "Confirm preferred cleaning products";
  workspace.jobs[2].taskAssignee = "admin";
  workspace.jobs[2].taskDue = today;
  workspace.jobs[0].scheduleEndDate = dayOffset(26);
  workspace.jobs[0].arrivalWindow = true;
  workspace.jobs[0].arrivalEnd = "10:00";
  workspace.jobs[1].memberIds = ["t2", "t4"];
  workspace.jobs[1].customChecklist = [
    "Photograph every room before cleaning",
    "Reset all beds",
    "Restock guest supplies",
    "Upload final walkthrough photos",
  ];
  workspace.jobs[1].jobInstructions =
    "Use the service entrance. Parking is available behind the building.";
  workspace.team[2].unavailable = [
    { id: "sample-time-off", start: dayOffset(3), end: dayOffset(4), reason: "Personal leave" },
  ];
  workspace.requests = [
    {
      id: "req-1",
      clientName: "Morgan Lee",
      email: "morgan@example.com",
      phone: "(512) 555-0144",
      source: "Website form",
      service: "Recurring residential",
      status: "Request",
      assigneeId: "t1",
      createdAt: dayOffset(-1),
      notes: "Looking for every-other-week service.",
    },
    {
      id: "req-2",
      clientName: "The Lumen Offices",
      email: "facilities@example.com",
      phone: "(512) 555-0198",
      source: "Thumbtack",
      service: "Office/commercial",
      status: "Quote",
      assigneeId: "t2",
      createdAt: today,
      notes: "Needs evening availability.",
    },
  ];
  workspace.tasks = [
    {
      id: "task-1",
      title: "Call Morgan about property access",
      assigneeId: "t1",
      dueDate: today,
      status: "Open",
      notes: "Request follow-up",
      relatedType: "request",
      relatedId: "req-1",
    },
  ];
  workspace.talent = [
    {
      id: "talent-1",
      name: "Taylor Brooks",
      email: "taylor@example.com",
      phone: "(512) 555-0177",
      source: "Indeed",
      sourceUrl: "https://example.com",
      status: "Under review",
      reason: "",
      notes: "Three years of vacation-rental experience.",
    },
    {
      id: "talent-2",
      name: "Jordan Ellis",
      email: "jordan@example.com",
      phone: "(512) 555-0188",
      source: "Website form",
      sourceUrl: "https://example.com",
      status: "New Talent",
      reason: "",
      notes: "",
    },
  ];
  workspace.invoices[0] = {
    ...workspace.invoices[0],
    clientId: "c3",
    status: "Paid",
    paymentMethod: "Card",
    paymentDate: dayOffset(-1),
  };
  workspace.payments = [
    {
      id: "PAY-1001",
      clientId: "c3",
      jobId: "j11",
      invoiceId: "INV-1001",
      date: dayOffset(-1),
      amount: 160,
      status: "Succeeded",
      method: "Card",
      reference: "•••• 4242",
      notes: "",
    },
    {
      id: "PAY-1002",
      clientId: "c4",
      jobId: "j12",
      invoiceId: "INV-1002",
      date: today,
      amount: 280,
      status: "Recorded",
      method: "Check",
      reference: "Check #1842",
      notes: "Deposited at branch.",
    },
  ];
  return workspace;
}
export const emptyWorkspace = (): Workspace => ({
  company: "My cleaning company",
  clients: [],
  jobs: [],
  team: [],
  invoices: [],
  properties: [],
  quotes: [],
  tasks: [],
  requests: [],
  talent: [],
  messages: [],
  payments: [],
  timeEntries: [],
  feedback: [],
  availabilityRequests: [],
  activity: [],
  internalNotes: [],
  notifications: [],
  reviewRequests: [],
  billableTemplates: [],
  paymentMethods: [],
  preferences: {
    displayName: "",
    billingMode: "Remind me",
    saveCard: false,
    reminder24h: true,
    weeklyDigestDay: "Sunday",
    morningTextTime: "07:00",
    escalationTime: "09:15",
    automaticPayments: "Disabled",
    reviewRequestsEnabled: false,
    reviewRequestDelayHours: 24,
    reviewRequestMessage: "Thank you for choosing us. Would you share your experience on Google?",
    tippingMode: "Disabled",
    cleanerProfilesVisible: true,
    jobChangeNotifications: true,
  },
});

/** Upgrade existing account records without discarding clients, jobs, or invoices. */
export function normalizeWorkspace(raw: Partial<Workspace>): Workspace {
  const base = { ...emptyWorkspace(), ...raw };
  const properties = [...(raw.properties || [])];
  for (const client of base.clients) {
    if (!properties.some((p) => p.clientId === client.id) && client.address) {
      properties.push({
        id: `property-${client.id}`,
        clientId: client.id,
        name: "Main property",
        address: client.address,
        type: client.type,
        notes: client.notes,
        checkout: client.type === "Vacation rental" ? "10:00" : "",
        checkin: client.type === "Vacation rental" ? "15:00" : "",
      });
    }
  }
  return {
    ...base,
    properties,
    quotes: raw.quotes || [],
    tasks: raw.tasks || [],
    requests: raw.requests || [],
    talent: raw.talent || [],
    messages: raw.messages || [],
    payments: raw.payments || [],
    timeEntries: raw.timeEntries || [],
    feedback: raw.feedback || [],
    availabilityRequests: raw.availabilityRequests || [],
    activity: raw.activity || [],
    internalNotes: raw.internalNotes || [],
    notifications: raw.notifications || [],
    reviewRequests: raw.reviewRequests || [],
    billableTemplates: raw.billableTemplates || [],
    paymentMethods: raw.paymentMethods || [],
    preferences: { ...emptyWorkspace().preferences, ...raw.preferences },
    jobs: base.jobs.map((job, i) => ({
      ...job,
      propertyId: job.propertyId || properties.find((p) => p.clientId === job.clientId)?.id,
      memberIds: job.memberIds || (job.memberId ? [job.memberId] : []),
      number: job.number || `JOB-${String(i + 1001)}`,
      seriesId: job.seriesId || job.id,
      arrivalEnd: job.arrivalEnd || job.time,
      confirmedMemberIds: job.confirmedMemberIds || [],
      elapsedSeconds: job.elapsedSeconds || 0,
    })),
  };
}
export const assignedIds = (job: Job) => job.memberIds || (job.memberId ? [job.memberId] : []);
export const timeEntrySeconds = (entry: TimeEntry, now = Date.now()) =>
  Math.max(0, Math.floor(((entry.clockOut ? Date.parse(entry.clockOut) : now) - Date.parse(entry.clockIn)) / 1000));
export const activeEntryFor = (workspace: Workspace, memberId: string, jobId?: string) =>
  workspace.timeEntries.find(
    (entry) => entry.memberId === memberId && !entry.clockOut && (!jobId || entry.jobId === jobId),
  );
export const jobLaborSeconds = (workspace: Workspace, jobId: string, now = Date.now()) =>
  workspace.timeEntries
    .filter((entry) => entry.jobId === jobId)
    .reduce((sum, entry) => sum + timeEntrySeconds(entry, now), 0);
export function clockIn(workspace: Workspace, jobId: string, memberId: string, now = new Date()) {
  const job = workspace.jobs.find((item) => item.id === jobId);
  if (!job || !assignedIds(job).includes(memberId) || activeEntryFor(workspace, memberId)) return workspace;
  const entry: TimeEntry = {
    id: crypto.randomUUID(),
    jobId,
    memberId,
    clockIn: now.toISOString(),
    adjustments: [],
  };
  return {
    ...workspace,
    jobs: workspace.jobs.map((item) => item.id === jobId ? { ...item, status: "In progress" } : item),
    timeEntries: [...workspace.timeEntries, entry],
  };
}
export function clockOut(workspace: Workspace, jobId: string, memberId: string, now = new Date()) {
  const active = activeEntryFor(workspace, memberId, jobId);
  if (!active) return workspace;
  return {
    ...workspace,
    timeEntries: workspace.timeEntries.map((entry) =>
      entry.id === active.id ? { ...entry, clockOut: now.toISOString() } : entry),
  };
}
export function comparableAverageSeconds(workspace: Workspace, job: Job) {
  const comparable = workspace.jobs.filter(
    (item) =>
      item.id !== job.id &&
      item.status === "Completed" &&
      item.type === job.type &&
      Math.abs(item.duration - job.duration) <= 1 &&
      workspace.timeEntries.some((entry) => entry.jobId === item.id && entry.clockOut),
  );
  if (!comparable.length) return { seconds: 0, sampleSize: 0 };
  const total = comparable.reduce((sum, item) => sum + jobLaborSeconds(workspace, item.id), 0);
  return { seconds: Math.round(total / comparable.length), sampleSize: comparable.length };
}
export const formatDuration = (seconds: number) => {
  const minutes = Math.max(0, Math.round(seconds / 60));
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
};
export const propertyFor = (workspace: Workspace, job: Job) =>
  workspace.properties.find((p) => p.id === job.propertyId);
export const groupId = (job: Job) => job.seriesId || job.id;
export const nextJobNumber = (workspace: Workspace) =>
  `JOB-${Math.max(1000, ...workspace.jobs.map((j) => Number(j.number?.replace(/\D/g, "")) || 0)) + 1}`;
export function plusDays(value: string, days: number) {
  const d = new Date(`${value}T12:00:00`);
  d.setDate(d.getDate() + days);
  return dateKey(d);
}
export function recurrenceDates(
  start: string,
  repeat: string,
  count: number,
  interval = 1,
  unit = "weeks",
) {
  if (!start) return [""];
  const length = repeat === "Once" ? 1 : Math.max(1, Math.min(52, count));
  const anchor = new Date(`${start}T12:00:00`);
  return Array.from({ length }, (_, i) => {
    if (repeat === "Monthly" || (repeat === "Custom" && unit === "months")) {
      const month = new Date(
        anchor.getFullYear(),
        anchor.getMonth() + i * (repeat === "Custom" ? interval : 1),
        1,
        12,
      );
      month.setDate(
        Math.min(
          anchor.getDate(),
          new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(),
        ),
      );
      return dateKey(month);
    }
    return plusDays(
      start,
      i *
        (repeat === "Weekly"
          ? 7
          : repeat === "Bi-weekly"
            ? 14
            : interval * (unit === "weeks" ? 7 : 1)),
    );
  });
}
export function recurrenceDatesThrough(
  start: string,
  end: string,
  repeat: string,
  interval = 1,
  unit = "weeks",
) {
  if (!start || repeat === "One-time" || repeat === "Once" || repeat === "As needed")
    return [start];
  if (!end || end < start) return [start];
  const dates: string[] = [];
  let cursor = start;
  for (let index = 0; index < 520 && cursor <= end; index += 1) {
    dates.push(cursor);
    if (repeat === "Monthly" || (repeat === "Custom" && unit === "months")) {
      cursor = recurrenceDates(start, "Custom", index + 2, interval, "months")[index + 1];
    } else {
      const days =
        repeat === "Daily"
          ? 1
          : repeat === "Weekly"
            ? 7
            : repeat === "Bi-weekly" || repeat === "Every 2 weeks"
              ? 14
              : interval * (unit === "weeks" ? 7 : 1);
      cursor = plusDays(cursor, days);
    }
  }
  return dates;
}
export function updateVisit(
  workspace: Workspace,
  original: Job,
  edited: Job,
  scope: string,
): Workspace {
  const shift =
    original.date && edited.date
      ? Math.round(
          (new Date(`${edited.date}T12:00:00`).getTime() -
            new Date(`${original.date}T12:00:00`).getTime()) /
            86400000,
        )
      : 0;
  return {
    ...workspace,
    jobs: workspace.jobs.map((j) => {
      if (j.id === original.id) return edited;
      const cutoff = original.date && original.date > today ? original.date : today;
      if (
        scope !== "future" ||
        groupId(j) !== groupId(original) ||
        ["Completed", "Cancelled"].includes(j.status) ||
        (j.date && j.date < cutoff)
      )
        return j;
      return {
        ...j,
        title: edited.title,
        number: edited.number,
        clientId: edited.clientId,
        propertyId: edited.propertyId,
        type: edited.type,
        time: edited.time,
        arrivalEnd: edited.arrivalEnd,
        duration: edited.duration,
        price: edited.price,
        memberIds: edited.memberIds,
        memberId: edited.memberId,
        notes: edited.notes,
        jobInstructions: edited.jobInstructions,
        lineItems: edited.lineItems,
        customChecklist: edited.customChecklist,
        requiredPhotoCount: edited.requiredPhotoCount,
        photosVisibleToClient: edited.photosVisibleToClient,
        billingBasis: edited.billingBasis,
        invoiceFrequency: edited.invoiceFrequency,
        scheduleEndDate: edited.scheduleEndDate,
        arrivalWindow: edited.arrivalWindow,
        depositType: edited.depositType,
        depositValue: edited.depositValue,
        splitPaymentType: edited.splitPaymentType,
        splitPaymentValue: edited.splitPaymentValue,
        taxRate: edited.taxRate,
        discount: edited.discount,
        automaticInvoice: edited.automaticInvoice,
        customInvoiceDate: edited.customInvoiceDate,
        notifyEmail: edited.notifyEmail,
        billingMode: edited.billingMode,
        checkout: edited.checkout,
        checkin: edited.checkin,
        guests: edited.guests,
        date: edited.date ? (j.date ? plusDays(j.date, shift) : edited.date) : "",
        status: edited.date ? (j.status === "Unscheduled" ? "Scheduled" : j.status) : "Unscheduled",
      };
    }),
  };
}
export function completeVisit(workspace: Workspace, id: string, now = Date.now()): Workspace {
  const job = workspace.jobs.find((j) => j.id === id);
  if (!job) return workspace;
  const next = {
    ...workspace,
    jobs: workspace.jobs.map((j) =>
      j.id === id
        ? {
            ...j,
            status: "Completed",
            startedAt: undefined,
            elapsedSeconds:
              (j.elapsedSeconds || 0) +
              (j.startedAt ? Math.max(0, Math.floor((now - j.startedAt) / 1000)) : 0),
          }
        : j,
    ),
  };
  if (
    (job.automaticInvoice === undefined
      ? (job.billingMode || workspace.preferences.billingMode) === "Auto draft"
      : job.automaticInvoice &&
        (!job.invoiceFrequency || job.invoiceFrequency === "After each visit is completed")) &&
    !workspace.invoices.some((i) => i.jobId === id)
  ) {
    next.invoices = [
      ...workspace.invoices,
      {
        id: `INV-${crypto.randomUUID().slice(0, 8)}`,
        jobId: id,
        clientId: job.clientId,
        date: today,
        amount: Math.round(Math.max(0, job.price - (job.discount || 0)) *
          (1 + (job.taxRate || 0) / 100) * 100) / 100,
        status: "Draft",
        description: job.title,
      },
    ];
  }
  return next;
}
export function actionLabels(workspace: Workspace, job: Job): string[] {
  return [
    job.task && !job.taskDone ? "Task due" : "",
    job.request ? "Client request" : "",
    job.notes ? "Notes" : "",
    ["Completed", "Closed"].includes(job.status) && !workspace.invoices.some((i) => i.jobId === job.id)
      ? "Needs invoice"
      : "",
    !job.date ? "Needs scheduling" : "",
  ].filter(Boolean);
}
export function adminAlerts(workspace: Workspace, now = Date.now()) {
  const alerts: { jobId: string; message: string }[] = [];
  for (const job of workspace.jobs) {
    if (["Completed", "Cancelled"].includes(job.status)) continue;
    const elapsed =
      (job.elapsedSeconds || 0) + (job.startedAt ? Math.max(0, (now - job.startedAt) / 1000) : 0);
    if (job.startedAt && elapsed > job.duration * 3600)
      alerts.push({
        jobId: job.id,
        message: `${job.title}: timer is past the estimated duration.`,
      });
    if (!job.date) continue;
    const arrival = new Date(`${job.date}T${job.time}:00`).getTime();
    for (const member of workspace.team.filter((m) => assignedIds(job).includes(m.id))) {
      if (!member.morningConfirmation || job.confirmedMemberIds?.includes(member.id)) continue;
      if (
        now >= arrival - (member.confirmMinutes ?? 60) * 60000 &&
        now < arrival + job.duration * 3600000
      ) {
        alerts.push({ jobId: job.id, message: `${member.name} has not confirmed ${job.title}.` });
      }
    }
  }
  const endingJobs = workspace.jobs.filter((job) =>
    job.scheduleEndDate && !["Closed", "Cancelled"].includes(job.status));
  for (const series of new Map(endingJobs.map((job) => [groupId(job), job])).values()) {
    if (!series.scheduleEndDate || series.closedAt) continue;
    const days = (Date.parse(series.scheduleEndDate) - Date.parse(dateKey(new Date(now)))) / 86400000;
    if (days >= 0 && days <= 30) {
      alerts.push({
        jobId: series.id,
        message: `${series.title} is scheduled to end in ${days} day${days === 1 ? "" : "s"}.`,
      });
    }
  }
  return alerts;
}