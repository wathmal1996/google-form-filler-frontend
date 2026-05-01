const API_BASE = "/api";

export interface StartResponse {
  session_id: string;
  status: string;
}

export interface AuthStartResponse {
  auth_session_id: string;
  status: string;
}

export interface ProgressEvent {
  type: "log" | "done" | "keepalive";
  message?: string;
  completed?: number;
  total?: number;
  status?: string;
}

export async function startFilling(
  formUrl: string,
  prompt: string,
  submissionCount: number
): Promise<StartResponse> {
  const res = await fetch(`${API_BASE}/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      form_url: formUrl,
      prompt,
      submission_count: submissionCount,
    }),
  });

  if (!res.ok) throw new Error(`Start failed: ${res.statusText}`);
  return res.json();
}

export async function stopSession(sessionId: string): Promise<void> {
  await fetch(`${API_BASE}/stop/${sessionId}`, { method: "POST" });
}

export function subscribeProgress(
  sessionId: string,
  onEvent: (event: ProgressEvent) => void,
  onError: (error: Event) => void
): EventSource {
  const es = new EventSource(`${API_BASE}/progress/${sessionId}`);

  es.onmessage = (e) => {
    try {
      const data: ProgressEvent = JSON.parse(e.data);
      onEvent(data);

      if (data.type === "done") {
        es.close();
      }
    } catch {
      // Ignore parse errors
    }
  };

  es.onerror = (e) => {
    onError(e);
    es.close();
  };

  return es;
}

export async function startAuth(): Promise<AuthStartResponse> {
  const res = await fetch(`${API_BASE}/auth/start`, { method: "POST" });
  if (!res.ok) throw new Error(`Auth start failed: ${res.statusText}`);
  return res.json();
}

export async function finishAuth(authSessionId: string): Promise<void> {
  await fetch(`${API_BASE}/auth/done/${authSessionId}`, { method: "POST" });
}
