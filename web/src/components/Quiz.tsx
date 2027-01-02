"use client";

import { useState } from "react";
import type { QuizQuestion } from "@/chat/types";
import { Mascot } from "./Mascot";
import { SourceLink } from "./Sources";

type Props = { questions: QuizQuestion[]; canAsk: boolean; onAsk: (text: string) => void };

export function Quiz({ questions, canAsk, onAsk }: Props) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const right = questions.filter((q, i) => picked[i] === q.answer).length;
  const finished = Object.keys(picked).length === questions.length;

  return (
    <div className="mt-6 space-y-8">
      {questions.map((q, i) => {
        const choice = picked[i];
        const answered = choice !== undefined;
        return (
          <fieldset key={i}>
            <legend className="mb-3 font-medium">{i + 1}. {q.question}</legend>
            <div className="grid gap-2">
              {q.options.map((option, n) => {
                const mark = !answered ? "" : n === q.answer ? "✓" : n === choice ? "✕" : "";
                const colour = mark === "✓" ? "border-success text-success" : mark === "✕" ? "border-danger text-danger" : "border-line";
                return (
                  <button
                    key={option}
                    type="button"
                    aria-disabled={answered}
                    aria-pressed={choice === n}
                    onClick={() => !answered && setPicked((all) => ({ ...all, [i]: n }))}
                    className={`flex min-h-11 justify-between gap-3 rounded-md border bg-surface px-4 py-2.5 text-left transition-colors ${colour} ${answered ? "cursor-default!" : "hover:bg-hover"}`}
                  >
                    <span className="flex min-w-0 gap-3">
                      <span aria-hidden="true" className="font-mono text-muted">{"ABCD"[n]}</span>
                      <span className="min-w-0 break-words">{option}</span>
                    </span>
                    {mark && <span aria-hidden="true">{mark}</span>}
                  </button>
                );
              })}
            </div>
            <div role="status">
              {answered && (
                <div className="mt-3">
                  <p><strong className="font-medium">{choice === q.answer ? "Correct." : `Not quite. It's “${q.options[q.answer]}”.`}</strong> {q.explanation}</p>
                  <SourceLink source={q.source} />
                </div>
              )}
            </div>
          </fieldset>
        );
      })}
      <div role="status">
        {finished && (
          <div className="flex items-center gap-3">
            {right === questions.length && <div className="celebrate"><Mascot size={44} /></div>}
            <p className="text-lg font-medium">You got {right} of {questions.length} right.</p>
          </div>
        )}
      </div>
      {finished && canAsk && (
        <button type="button" onClick={() => onAsk("Give me another quiz on the same topic, with different questions")} className="min-h-11 rounded-md border border-line px-4 text-sm transition-colors hover:bg-hover">
          Another quiz
        </button>
      )}
    </div>
  );
}
