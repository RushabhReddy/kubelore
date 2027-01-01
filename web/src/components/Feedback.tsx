"use client";

import { useState } from "react";
import { sendFeedback } from "@/chat/client";
import { Icon } from "./Icon";

export function Feedback({ answerId, earlier }: { answerId: string; earlier: 0 | 1 | null }) {
  const [score, setScore] = useState(earlier);
  const [asking, setAsking] = useState(false);
  const [comment, setComment] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  async function send(action: () => Promise<void>, onSuccess: () => void) {
    setSending(true);
    setNote("");
    try {
      await action();
      onSuccess();
    } catch {
      setNote("Couldn’t send feedback. Try again.");
    } finally {
      setSending(false);
    }
  }

  const rate = (value: 0 | 1) =>
    send(
      () => sendFeedback(answerId, value),
      () => {
        setScore(value);
        setAsking(value === 0);
        setNote(value === 1 ? "Thanks for the feedback" : "");
      },
    );

  return (
    <div className="mt-4">
      <div className="-ml-3 flex items-center gap-1 text-sm text-muted">
        {([1, 0] as const).map((value) => (
          <button
            key={value}
            type="button"
            disabled={sending || score === value}
            aria-pressed={score === value}
            aria-label={value ? "Good answer" : "Bad answer"}
            onClick={() => rate(value)}
            className={`grid size-11 place-items-center rounded-full transition-colors hover:bg-surface ${score === value ? "text-accent" : ""}`}
          >
            <Icon name={value ? "up" : "down"} />
          </button>
        ))}
        <span role="status" className="ml-1">{note}</span>
      </div>
      {asking && (
        <form
          className="mt-2 flex scroll-mb-10 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!comment.trim()) return;
            send(
              () => sendFeedback(answerId, null, comment.trim()),
              () => {
                setAsking(false);
                setNote("Thanks for the feedback");
              },
            );
          }}
        >
          <input
            maxLength={2000}
            autoFocus
            // Otherwise the form opens partly behind the chat box
            onFocus={(e) => e.currentTarget.form?.scrollIntoView({ block: "nearest" })}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            aria-label="What went wrong?"
            placeholder="What went wrong?"
            className="min-w-0 flex-1 rounded-full border border-field bg-bg px-4 py-2 text-base outline-none sm:text-sm placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent"
          />
          <button
            type="submit"
            disabled={sending || !comment.trim()}
            className="rounded-full border border-line min-h-11 px-4 text-sm transition-colors hover:bg-surface disabled:text-muted"
          >
            Send
          </button>
        </form>
      )}
    </div>
  );
}
