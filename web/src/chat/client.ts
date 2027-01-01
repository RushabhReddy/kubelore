import type { FinalAnswer } from "./types";

export function newId() {
  // crypto.randomUUID is unavailable over plain http on a LAN address.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function askQuestion(
  question: string,
  threadId: string,
  onStep: (step: string) => void,
  signal: AbortSignal,
): Promise<FinalAnswer> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, thread_id: threadId }),
    signal,
  });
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
