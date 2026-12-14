import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";
import { createClient } from "npm:@supabase/supabase-js@2";
const app = new Hono();

// Enable logger
app.use("*", logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization", "apikey"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-fbe2fd26/health", (c) => {
  return c.json({ status: "ok" });
});

// User-scoped storage: the public project key never grants access to a workspace.
app.use("/make-server-fbe2fd26/workspace", async (c, next) => {
  const token = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return c.json({ error: "Sign in to access your workspace." }, 401);
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user)
    return c.json({ error: "Your session has expired. Please sign in again." }, 401);
  c.set("userId" as never, data.user.id as never);
  await next();
});

app.get("/make-server-fbe2fd26/workspace", async (c) => {
  try {
    const workspace = await kv.get(`tidy:workspace:${c.get("userId" as never)}`);
    return c.json({ workspace: workspace || null });
  } catch (error) {
    console.error("Workspace load failed", error);
    return c.json({ error: "Unable to load the workspace. Please try again." }, 500);
  }
});

app.put("/make-server-fbe2fd26/workspace", async (c) => {
  try {
    const text = await c.req.text();
    if (text.length > 2_000_000)
      return c.json({ error: "Workspace exceeds the storage limit." }, 413);
    const body = JSON.parse(text);
    if (
      !body ||
      !Array.isArray(body.clients) ||
      !Array.isArray(body.jobs) ||
      !Array.isArray(body.team) ||
      !Array.isArray(body.invoices) ||
      typeof body.company !== "string"
    ) {
      return c.json({ error: "Invalid workspace data." }, 400);
    }
    await kv.set(`tidy:workspace:${c.get("userId" as never)}`, {
      clients: body.clients,
      jobs: body.jobs,
      team: body.team,
      invoices: body.invoices,
      company: body.company,
      properties: Array.isArray(body.properties) ? body.properties : [],
      quotes: Array.isArray(body.quotes) ? body.quotes : [],
      tasks: Array.isArray(body.tasks) ? body.tasks : [],
      requests: Array.isArray(body.requests) ? body.requests : [],
      talent: Array.isArray(body.talent) ? body.talent : [],
      messages: Array.isArray(body.messages) ? body.messages : [],
      payments: Array.isArray(body.payments) ? body.payments : [],
      timeEntries: Array.isArray(body.timeEntries) ? body.timeEntries : [],
      feedback: Array.isArray(body.feedback) ? body.feedback : [],
      availabilityRequests: Array.isArray(body.availabilityRequests)
        ? body.availabilityRequests
        : [],
      activity: Array.isArray(body.activity) ? body.activity : [],
      internalNotes: Array.isArray(body.internalNotes) ? body.internalNotes : [],
      notifications: Array.isArray(body.notifications) ? body.notifications : [],
      reviewRequests: Array.isArray(body.reviewRequests) ? body.reviewRequests : [],
      billableTemplates: Array.isArray(body.billableTemplates) ? body.billableTemplates : [],
      paymentMethods: Array.isArray(body.paymentMethods) ? body.paymentMethods : [],
      preferences:
        body.preferences && typeof body.preferences === "object"
          ? {
              displayName: String(body.preferences.displayName || "").slice(0, 80),
              billingMode: ["Auto draft", "Remind me", "Manual"].includes(
                body.preferences.billingMode,
              )
                ? body.preferences.billingMode
                : "Remind me",
              saveCard: body.preferences.saveCard === true,
              reminder24h: body.preferences.reminder24h === true,
              weeklyDigestDay: String(body.preferences.weeklyDigestDay || "Sunday").slice(0, 20),
              morningTextTime: String(body.preferences.morningTextTime || "07:00").slice(0, 5),
              escalationTime: String(body.preferences.escalationTime || "09:15").slice(0, 5),
              automaticPayments: ["Required", "Optional", "Disabled"].includes(
                body.preferences.automaticPayments,
              )
                ? body.preferences.automaticPayments
                : "Disabled",
              reviewRequestsEnabled: body.preferences.reviewRequestsEnabled === true,
              reviewRequestDelayHours: Math.max(
                0,
                Math.min(720, Number(body.preferences.reviewRequestDelayHours) || 24),
              ),
              reviewRequestMessage: String(body.preferences.reviewRequestMessage || "").slice(
                0,
                500,
              ),
              tippingMode: ["Disabled", "Invoice", "Direct", "Invoice and direct"].includes(
                body.preferences.tippingMode,
              )
                ? body.preferences.tippingMode
                : "Disabled",
              cleanerProfilesVisible: body.preferences.cleanerProfilesVisible !== false,
              jobChangeNotifications: body.preferences.jobChangeNotifications !== false,
            }
          : { displayName: "", billingMode: "Remind me", saveCard: false, reminder24h: true },
    });
    return c.json({ saved: true });
  } catch (error) {
    console.error("Workspace save failed", error);
    return c.json({ error: "Unable to save the workspace. Please try again." }, 500);
  }
});

Deno.serve(app.fetch);