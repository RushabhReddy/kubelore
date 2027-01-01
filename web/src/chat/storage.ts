import type { Turn } from "./types";

// Kept until the tab is closed, so a refresh doesn't lose the conversation.
const KEY = "kubelore-chat";

type Saved = { threadId: string; turns: Turn[] };

export function loadChat(): Saved | null {
  try {
    const saved: Saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (!saved?.turns?.length) return null;
    return {
      threadId: saved.threadId,
      turns: saved.turns.map((t) => ({ ...t, restored: true, status: t.status === "running" ? "stopped" : t.status })),
    };
  } catch {
    return null;
  }
}

export function saveChat(chat: Saved) {
  try {
    if (chat.turns.length) sessionStorage.setItem(KEY, JSON.stringify(chat));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage can be full or turned off. The chat still works without it.
  }
}
