"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

type Props = {
  /** An example to put in the box. */
  draft: { text: string };
  busy: boolean;
  followUp: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
};

export function Composer({ draft, busy, followUp, onSend, onStop }: Props) {
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // Not on phones, where the keyboard would cover the answer
    if (matchMedia("(pointer: fine)").matches) input.current?.focus();
  }, []);

  useEffect(() => {
    if (!draft.text) return;
    setText(draft.text);
    input.current?.focus();
  }, [draft]);

  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  function submit() {
    const question = text.trim();
    if (!question || busy) return;
    onSend(question);
    setText("");
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={`flex gap-2 rounded-lg border border-field bg-surface p-2 transition-colors has-[textarea:focus]:border-accent has-[textarea:focus]:ring-1 has-[textarea:focus]:ring-accent ${followUp ? "items-end" : "flex-col shadow-sm"}`}
    >
      <textarea
        ref={input}
        rows={followUp ? 1 : 2}
        maxLength={8000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        aria-label="Your question"
        placeholder={followUp ? "Ask a follow-up" : "Ask a question, or paste an error or YAML"}
        className="max-h-[200px] min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 leading-6 outline-none placeholder:text-muted"
      />
      <div className="flex justify-end">
        {busy ? (
          <button key="stop" type="button" onClick={onStop} aria-label="Stop" className="grid size-11 place-items-center rounded-md bg-ink text-bg">
            <Icon name="stop" />
          </button>
        ) : (
          <button
            key="send"
            type="submit"
            disabled={!text.trim()}
            aria-label="Send"
            className="grid size-11 place-items-center rounded-md bg-accent text-on-accent transition-colors disabled:bg-hover disabled:text-muted"
          >
            <Icon name="send" />
          </button>
        )}
      </div>
    </form>
  );
}
