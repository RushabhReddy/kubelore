"use client";

import { useEffect, useRef, useState } from "react";
import { askQuestion, loadChat, newId } from "@/chat/client";
import { useTitle } from "@/chat/title";
import type { Turn } from "@/chat/types";
import { Composer } from "./Composer";
import { Icon } from "./Icon";
import { Message } from "./Message";
import { TurnView } from "./TurnView";

/** Each puts an example in the box, to send or to change first. */
const starters = [
  { icon: "book", label: "Explain", text: "What's the difference between a Deployment and a StatefulSet?" },
  { icon: "wrench", label: "Fix a problem", text: "My Pod is stuck in CrashLoopBackOff. How do I find out why?" },
  { icon: "file", label: "Write YAML", text: "Write a Deployment for nginx with 3 copies and health checks" },
  { icon: "quiz", label: "Quiz me", text: "Quiz me on Kubernetes Services" },
] as const;

type Props = {
  /** The chat in the address, or null for a new one. */
  id: string | null;
  /** A question to ask right away. */
  first: string;
  onStart: (id: string) => void;
  onSaved: () => void;
  onNewChat: () => void;
};

export function Chat({ id: chatId, first, onStart, onSaved, onNewChat }: Props) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [failed, setFailed] = useState("");
  const [draft, setDraft] = useState({ text: "" });
  const threadId = useRef("");
  const request = useRef<AbortController | null>(null);
  const thread = useRef<HTMLDivElement>(null);

  const last = turns.at(-1);
  const busy = last?.status === "running";
  useTitle(turns[0]?.question.split("\n")[0]);

  useEffect(() => {
    if (chatId && chatId === threadId.current) return;
    let current = true;
    request.current?.abort();
    threadId.current = chatId ?? "";
    setTurns([]);
    setFailed("");
    if (!chatId) return;
    loadChat(chatId).then(
      (found) => current && setTurns(found),
      (error: Error) => current && setFailed(error.message),
    );
    return () => {
      current = false;
      // So that React's second run in development loads it too
      if (threadId.current === chatId) threadId.current = "";
    };
  }, [chatId]);

  useEffect(() => {
    if (first && !threadId.current) ask(first);
  }, []);

  useEffect(() => {
    // Put the new question at the top so its answer reads downward from there.
    thread.current?.lastElementChild?.scrollIntoView({ block: "start" });
  }, [last?.id]);

  useEffect(() => () => request.current?.abort(), []);

  async function ask(question: string, replaceId?: string) {
    if (!threadId.current) {
      threadId.current = newId();
      onStart(threadId.current);
    }
    const controller = new AbortController();
    request.current = controller;
    const id = newId();
    const turn: Turn = { id, question, steps: [], status: "running" };
    setTurns((all) => [...all.filter((t) => t.id !== replaceId), turn]);

    const update = (change: (t: Turn) => Partial<Turn>) =>
      setTurns((all) => all.map((t) => (t.id === id ? { ...t, ...change(t) } : t)));

    let saved = false;
    try {
      const final = await askQuestion(
        question,
        threadId.current,
        (step) => {
          if (!saved) onSaved(); // The first step means that the question is saved
          saved = true;
          update((t) => ({ steps: [...t.steps, step] }));
        },
        // Shows the question as it was sent
        (safe, count) => update(() => ({ question: safe, hidden: count })),
        controller.signal,
      );
      update(() => ({ status: "done", result: final }));
    } catch (error) {
      if (controller.signal.aborted) update(() => ({ status: "stopped" }));
      else
        update(() => ({
          status: "error",
          error: error instanceof Error && !(error instanceof TypeError)
            ? error.message
            : "The connection was lost. Check your network and try again.",
        }));
    }
  }

  const composer = (
    <Composer draft={draft} busy={busy} followUp={turns.length > 0} onSend={ask} onStop={() => request.current?.abort()} />
  );

  const disclaimer = (
    <p className="mx-auto w-full max-w-3xl shrink-0 px-4 py-3 text-center text-xs text-muted text-balance sm:px-8">
      Messages go to online AI services. Likely passwords are hidden first, but check before you paste, and check answers.
    </p>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p role="status" className="sr-only">{last?.status === "done" && !last.restored ? "Answer ready" : ""}</p>
      {turns.length === 0 && chatId ? (
        <Message text={failed} />
      ) : turns.length === 0 ? (
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 sm:px-8">
          <div className="mx-auto my-auto w-full max-w-2xl py-8">
            <h1 className="mb-6 text-center text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]">
              What are you working on?
            </h1>
            {composer}
            <ul aria-label="Examples" className="mt-4 flex flex-wrap justify-center gap-2">
              {starters.map(({ icon, label, text }) => (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => setDraft({ text })}
                    className="flex min-h-11 items-center gap-2 rounded-md border border-line px-3.5 text-sm text-muted transition-colors hover:bg-hover hover:text-ink"
                  >
                    <Icon name={icon} size={16} />
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {disclaimer}
        </main>
      ) : (
        <main className="flex min-h-0 flex-1 flex-col">
          <h1 className="sr-only">Chat</h1>
          {/* relative keeps the hidden screen-reader text inside, so only this part scrolls */}
          <div className="relative min-h-0 flex-1 overflow-y-auto [mask-image:linear-gradient(to_bottom,#000_calc(100%-1.5rem),transparent)]">
            <div ref={thread} className="mx-auto max-w-3xl space-y-12 px-4 pt-8 pb-10 sm:px-8">
              {turns.map((turn, i) => (
                <TurnView
                  key={turn.id}
                  turn={turn}
                  isLast={i === turns.length - 1}
                  onRetry={() => ask(turn.question, turn.id)}
                  onNewChat={onNewChat}
                  onAsk={ask}
                />
              ))}
            </div>
          </div>
          <div className="mx-auto w-full max-w-3xl shrink-0 px-4 sm:px-8">{composer}</div>
          {disclaimer}
        </main>
      )}
    </div>
  );
}
