"use client";

import { useEffect, useRef, useState } from "react";
import { askQuestion, loadChat, newId } from "@/chat/client";
import type { Turn } from "@/chat/types";
import { Composer } from "./Composer";
import { Mascot } from "./Mascot";
import { Message } from "./Message";
import { TurnView } from "./TurnView";

const starters = [
  ["Understand", "What's the difference between a Deployment and a StatefulSet?"],
  ["Fix", "My Pod is stuck in CrashLoopBackOff. How do I find out why?"],
  ["Create", "Write a Deployment for nginx with 3 copies and health checks"],
  ["Practise", "Quiz me on Kubernetes Services"],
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
  const threadId = useRef("");
  const request = useRef<AbortController | null>(null);
  const thread = useRef<HTMLDivElement>(null);

  const last = turns.at(-1);
  const busy = last?.status === "running";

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
    <Composer busy={busy} followUp={turns.length > 0} onSend={ask} onStop={() => request.current?.abort()} />
  );

  const disclaimer = (
    <p className="shrink-0 px-4 py-2.5 text-center text-xs text-muted text-balance">
      {turns.length > 0
        ? "Don’t paste passwords or keys. Check answers before you use them."
        : "Your messages go to online AI services, so don’t paste passwords, keys or private logs. Check answers before you use them."}
    </p>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p role="status" className="sr-only">{last?.status === "done" && !last.restored ? "Answer ready" : ""}</p>
      {turns.length === 0 && chatId ? (
        <Message text={failed} />
      ) : turns.length === 0 ? (
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center overflow-y-auto px-4 pb-[12vh]">
          <div className="home-mascot mb-5 flex justify-center">
            <Mascot size={96} />
          </div>
          <h1 className="mb-7 text-center text-3xl font-medium tracking-tight text-balance">
            What are you working on?
          </h1>
          {composer}
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {starters.map(([label, text]) => (
              <li key={text}>
                <button
                  type="button"
                  onClick={() => ask(text)}
                  className="h-full min-h-11 w-full rounded-2xl border border-line px-4 py-3 text-left text-sm text-muted transition-colors hover:bg-surface"
                >
                  <span className="block font-medium text-ink">{label}</span>
                  {text}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-5">{disclaimer}</div>
        </main>
      ) : (
        <main className="flex min-h-0 flex-1 flex-col">
          <h1 className="sr-only">Chat</h1>
          {/* relative keeps the hidden screen-reader text inside, so only this part scrolls */}
          <div className="relative min-h-0 flex-1 overflow-y-auto [mask-image:linear-gradient(to_bottom,#000_calc(100%-1.5rem),transparent)]">
            <div ref={thread} className="mx-auto max-w-2xl space-y-12 px-4 pt-6 pb-10">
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
          <div className="mx-auto w-full max-w-2xl shrink-0 px-4">{composer}</div>
          {disclaimer}
        </main>
      )}
    </div>
  );
}
