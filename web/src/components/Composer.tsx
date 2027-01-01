"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

type Props = {
  busy: boolean;
  followUp: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
};

export function Composer({ busy, followUp, onSend, onStop }: Props) {
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // Not on phones, where the keyboard would cover the answer
    if (matchMedia("(pointer: fine)").matches) input.current?.focus();
  }, []);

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
      className="flex items-end gap-2 rounded-3xl border border-field bg-bg p-2 pl-5 shadow-[0_2px_12px_rgb(0_0_0/0.05)] transition-colors has-[textarea:focus]:border-accent has-[textarea:focus]:ring-1 has-[textarea:focus]:ring-accent"
    >
      <textarea
        ref={input}
        rows={1}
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
        className="max-h-[200px] min-w-0 flex-1 resize-none bg-transparent py-2.5 leading-6 outline-none placeholder:text-muted"
      />
      {busy ? (
        <button
          key="stop"
          type="button"
          onClick={onStop}
          aria-label="Stop"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-bg"
        >
          <Icon name="stop" />
        </button>
      ) : (
        <button
          key="send"
          type="submit"
          disabled={!text.trim()}
          aria-label="Send"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent transition-colors disabled:bg-surface disabled:text-muted"
        >
          <Icon name="send" />
        </button>
      )}
    </form>
  );
}
