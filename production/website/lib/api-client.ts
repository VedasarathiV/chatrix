export interface V1User {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

export interface V1Conversation {
  id: string;
  title: string;
  subject: string;
  is_bookmarked: boolean;
  created_at: string;
  updated_at: string;
}

export interface V1Message {
  id: string;
  conversation_id: string;
  role: "system" | "user" | "assistant";
  content: string;
  provider: string;
  model: string;
  tokens_used: number;
  latency_ms: number;
  feedback_score: number | null;
  created_at: string;
}

export function getBackendUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL || "https://chatrix-academic-api.vercel.app").replace(/\/+$/, "");
}

async function v1Fetch<T>(path: string, token?: string | null, init: RequestInit = {}): Promise<T> {
  const base = getBackendUrl();
  if (!base) throw new Error("NEXT_PUBLIC_API_URL is not configured.");

  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${base}/api/v1${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.detail || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function v1Register(input: {
  email: string;
  password: string;
  full_name: string;
  department?: string;
  semester?: string;
}): Promise<{ access_token: string; user: V1User }> {
  return v1Fetch("/auth/register", null, { method: "POST", body: JSON.stringify(input) });
}

export async function v1Login(input: {
  email: string;
  password: string;
}): Promise<{ access_token: string; user: V1User }> {
  return v1Fetch("/auth/login", null, { method: "POST", body: JSON.stringify(input) });
}

export interface V1Usage {
  daily_used: number;
  daily_limit: number;
  remaining: number;
  tokens_used_today: number;
  default_pool_active: boolean;
}

export async function v1GetMe(token: string): Promise<V1User> {
  return v1Fetch("/auth/me", token);
}

export async function v1GetUsage(token: string): Promise<V1Usage> {
  return v1Fetch("/auth/usage", token);
}

export async function v1ListConversations(token: string, query = ""): Promise<V1Conversation[]> {
  const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
  return v1Fetch(`/conversations${qs}`, token);
}

export async function v1GetConversation(
  token: string,
  id: string,
): Promise<V1Conversation & { messages: V1Message[] }> {
  return v1Fetch(`/conversations/${id}`, token);
}

export async function v1DeleteConversation(token: string, id: string): Promise<void> {
  return v1Fetch(`/conversations/${id}`, token, { method: "DELETE" });
}

export async function v1RenameConversation(token: string, id: string, title: string): Promise<V1Conversation> {
  return v1Fetch(`/conversations/${id}`, token, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
}

export async function v1SendFeedback(token: string, messageId: string, score: -1 | 1): Promise<void> {
  await v1Fetch(`/messages/${messageId}/feedback`, token, {
    method: "POST",
    body: JSON.stringify({ score }),
  });
}

