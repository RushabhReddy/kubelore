import type { ChatInfo, FinalAnswer, Marked, Practice, TaskDetails, Turn } from "./types";

const SIGNED_OUT = "You’ve been signed out. Reload the page to sign in again.";

export function newId() {
  // crypto.randomUUID is unavailable over plain http on a LAN address.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function askQuestion(
  question: string,
  threadId: string,
  onStep: (step: string) => void,
  onHidden: (question: string, count: number) => void,
  signal: AbortSignal,
): Promise<FinalAnswer> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, thread_id: threadId }),
    signal,
  });
  if (response.status === 401) throw new Error(SIGNED_OUT);
  if (response.status === 502) throw new Error("Can’t reach the assistant. Check that the API is running.");
  if (response.status === 429) throw new Error("That’s a lot of questions. Please try again later.");
  if (response.status === 422) throw new Error("That message is too long. Paste only the part with the error.");
  if (!response.ok || !response.body) throw new Error("The assistant had a problem answering.");

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    buffer += done ? "\n" : value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const event = JSON.parse(line.slice(6));
      if (event.type === "step") onStep(event.text);
      if (event.type === "hidden") onHidden(event.question, event.count);
      if (event.type === "final") return event;
      if (event.type === "error") throw new Error("The AI services are busy or not working. Please try again in a minute.");
    }
    if (done) throw new Error("The answer was cut off before it finished.");
  }
}

export async function sendFeedback(answerId: string, score: 0 | 1 | null, comment = "") {
  const response = await fetch("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answer_id: answerId, score, comment }),
  });
  if (!response.ok) throw new Error("Feedback failed");
}

/** For everything except chatting: saved chats and practice. */
async function call<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/${path}`, options).catch(() => null);
  if (response?.status === 401) throw new Error(SIGNED_OUT);
  if (response?.status === 404) throw new Error("This page doesn’t exist, or it was deleted.");
  if (response?.status === 422) throw new Error("That’s too long, or empty.");
  if (!response?.ok) throw new Error("Can’t reach Kubelore. Check that it’s running, then try again.");
  return response.status === 204 ? (undefined as T) : response.json();
}

export async function signOut() {
  const response = await fetch("/auth/logout", { method: "POST" }).catch(() => null);
  if (!response?.ok) throw new Error("Couldn’t sign out. Please try again.");
  // The next person on this computer shouldn't see unfinished answers
  try { localStorage.clear(); } catch { /* Storage is turned off */ }
  window.location.assign("/");
}

export async function deleteAccount() {
  await call<void>("account", { method: "DELETE" });
  await signOut();
}

export const listChats = (words: string) => call<ChatInfo[]>(`chats?words=${encodeURIComponent(words)}`);
export const deleteChat = (id: string) => call<void>(`chats/${id}`, { method: "DELETE" });
export const loadPractice = () => call<Practice>("practice");
export const loadTask = (id: string) => call<TaskDetails>(`practice/${id}`);
export const loadSolution = (id: string) => call<{ solution: string }>(`practice/${id}/solution`);
export const markAnswer = (id: string, answer: string) =>
  call<Marked>(`practice/${id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answer }),
  });

export async function loadChat(id: string): Promise<Turn[]> {
  const turns = await call<{ question: string; result: FinalAnswer | null }[]>(`chats/${id}`);
  return turns.map(({ question, result }) => ({
    id: newId(),
    question,
    steps: [],
    status: result ? "done" : "stopped",
    result: result ?? undefined,
    restored: true,
  }));
}
