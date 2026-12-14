import { projectId, publicAnonKey } from "../utils/supabase/info";
import { normalizeWorkspace, type Workspace } from "./data";

const base = `https://${projectId}.supabase.co`;
const api = `${base}/functions/v1/make-server-fbe2fd26`;
export type Session = {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  user: { id: string; email: string };
};
export function getSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem("tidy-session") || "null");
  } catch {
    return null;
  }
}
export function storeSession(session: Session | null) {
  if (session) localStorage.setItem("tidy-session", JSON.stringify(session));
  else localStorage.removeItem("tidy-session");
}
export async function authenticate(
  email: string,
  password: string,
  signup: boolean,
): Promise<Session | null> {
  const response = await fetch(
    `${base}/auth/v1/${signup ? "signup" : "token?grant_type=password"}`,
    {
      method: "POST",
      headers: { apikey: publicAnonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    },
  );
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.msg || data.error_description || data.message || "Unable to sign in.");
  if (!data.access_token) return null;
  const session = { ...data, expires_at: Math.floor(Date.now() / 1000) + data.expires_in };
  storeSession(session);
  return session;
}
async function accessToken() {
  let session = getSession();
  if (!session) throw new Error("Please sign in to save your workspace.");
  if (session.expires_at && session.expires_at < Date.now() / 1000 + 60) {
    const response = await fetch(`${base}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { apikey: publicAnonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error("Your session expired. Please sign out and sign in again.");
    session = { ...data, expires_at: Math.floor(Date.now() / 1000) + data.expires_in };
    storeSession(session);
  }
  return session!.access_token;
}
export async function loadWorkspace(): Promise<Workspace | null> {
  const token = await accessToken();
  const res = await fetch(`${api}/workspace`, {
    headers: { Authorization: `Bearer ${token}`, apikey: publicAnonKey },
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(
      res.status === 404
        ? "The CRM server function has not been deployed yet. Complete the Supabase deployment steps in supabase/README.md, then try again."
        : data.error || "Could not load your workspace.",
    );
  return data.workspace ? normalizeWorkspace(data.workspace) : null;
}
export async function saveWorkspace(workspace: Workspace) {
  const token = await accessToken();
  const res = await fetch(`${api}/workspace`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: publicAnonKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(workspace),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Could not save your changes.");
}