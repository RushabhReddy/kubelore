"use client";

import { useEffect, useRef, useState } from "react";
import { askQuestion, loadChat, newId } from "@/chat/client";
import type { Turn } from "@/chat/types";
import { Composer } from "./Composer";
import { Mascot } from "./Mascot";
import { Message } from "./Message";
import { PracticeCard } from "./PracticeCard";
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
    <Composer busy={busy} followUp={turns.length > 0} onSend={ask} onStop={() => request.current?.abort()} />
  );

  const disclaimer = (
    <p className={`shrink-0 text-xs text-muted ${turns.length > 0 ? "mx-auto w-full max-w-3xl px-4 py-2.5 sm:px-8" : ""}`}>
      {turns.length > 0
        ? "Likely passwords and keys are hidden, but not every one. Check answers before you use them."
        : "Your messages go to online AI services. Likely passwords and keys are hidden first, but not every one, so check before you paste. Check answers too."}
    </p>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p role="status" className="sr-only">{last?.status === "done" && !last.restored ? "Answer ready" : ""}</p>
      {turns.length === 0 && chatId ? (
        <Message text={failed} />
      ) : turns.length === 0 ? (
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl px-4 pt-8 pb-10 sm:px-8 lg:pt-[11vh]">
            <div className="mb-6 flex items-center gap-4">
              <div className="home-mascot">
                <Mascot size={64} />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">What are you working on?</h1>
                <p className="mt-1 text-muted">Ask about Kubernetes, find a problem, or get YAML that’s been checked.</p>
              </div>
            </div>
            {composer}
            <ul className="mt-6 border-t border-line">
              {starters.map(([label, text]) => (
                <li key={text} className="border-b border-line">
                  <button
                    type="button"
                    onClick={() => ask(text)}
                    className="flex min-h-12 w-full flex-col gap-x-4 px-2 py-2.5 text-left transition-colors hover:bg-hover sm:flex-row sm:items-baseline"
                  >
                    <span className="w-24 shrink-0 font-mono text-sm text-accent">{label}</span>
                    <span>{text}</span>
                  </button>
                </li>
              ))}
            </ul>
            <PracticeCard />
            <div className="mt-6">{disclaimer}</div>
          </div>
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
