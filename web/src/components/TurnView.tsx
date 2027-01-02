"use client";

import type { ComponentProps } from "react";
import Markdown, { type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";
import { revealTime, revealWords } from "@/chat/reveal";
import type { Check, Turn } from "@/chat/types";
import { numberYaml } from "@/chat/yaml";
import { CodeBlock } from "./CodeBlock";
import { Feedback } from "./Feedback";
import { Mascot } from "./Mascot";
import { Quiz } from "./Quiz";
import { AlsoFound, Sources } from "./Sources";

function Steps({ turn }: { turn: Turn }) {
  const steps = turn.steps;

  if (turn.status === "running") {
    const current = steps.at(-1) ?? "Connecting";
    return (
      <div className="flex gap-3">
        <div className="thinking-mascot h-fit">
          <Mascot size={36} searching />
        </div>
        <div className="min-w-0 pt-1.5">
          <ol className="text-sm text-muted">
            {steps.slice(0, -1).map((step, i) => (
              <li key={i} className="flex gap-2 pb-1.5">
                <span aria-hidden="true" className="text-accent">✓</span>
                <span className="min-w-0 break-words">{step}</span>
              </li>
            ))}
          </ol>
          <p role="status">
            <span key={steps.length} className="thinking-text break-words">{current}…</span>
          </p>
        </div>
      </div>
    );
  }
  if (!steps.length) return null;
  return (
    <details className="mb-2 text-sm text-muted">
      <summary className="w-fit cursor-pointer rounded py-3 hover:text-ink">{turn.status === "done" ? "How I found this" : "Steps so far"}</summary>
      <ol className="mb-2 space-y-1 border-l border-line pl-4">
        {steps.map((step, i) => (
          <li key={i} className="break-words">{step}</li>
        ))}
      </ol>
    </details>
  );
}

// Focusable so the keyboard can scroll it sideways on a small screen
function ScrollableTable({ node: _node, ...props }: ComponentProps<"table"> & ExtraProps) {
  return (
    <div role="group" aria-label="Table" tabIndex={0} className="overflow-x-auto">
      <table {...props} />
    </div>
  );
}

/** The text of a code block, however the other plugins have split it up. */
function textOf(node: unknown): string {
  const { value, children } = node as { value?: string; children?: unknown[] };
  return value ?? (children ?? []).map(textOf).join("");
}

function Answer({ text, checks, animate }: { text: string; checks: Check[]; animate: boolean }) {
  return (
    <div className="answer">
      {/* No images: text that someone pasted could make the AI write one that sends the chat to another site. */}
      <Markdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={animate ? [numberYaml, revealWords] : [numberYaml]}
        disallowedElements={["img"]}
        components={{
          table: ScrollableTable,
          a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
          pre: ({ node, className, style }) => (
            <div className={className} style={style}>
              <CodeBlock text={textOf(node).trimEnd()} check={checks[Number(node?.properties["data-yaml"] ?? -1)]} />
            </div>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}

type Props = { turn: Turn; isLast: boolean; onRetry: () => void; onNewChat: () => void; onAsk: (text: string) => void };

export function TurnView({ turn, isLast, onRetry, onNewChat, onAsk }: Props) {
  const { result } = turn;
  return (
    <article className="scroll-mt-6 space-y-6 last:min-h-[calc(100dvh-12.5rem)] lg:last:min-h-[calc(100dvh-9rem)]">
      <h2 tabIndex={turn.question.length > 400 ? 0 : undefined} className={`ml-auto max-h-48 w-fit max-w-[85%] overflow-y-auto rounded-lg bg-hover px-4 py-2.5 leading-6 whitespace-pre-wrap [overflow-wrap:anywhere] ${turn.question.includes("\n") ? "font-mono text-sm leading-6" : ""}`}>
        {turn.question}
      </h2>
      {turn.hidden && (
        <p role="status" className="text-right text-sm text-muted">
          {turn.hidden === 1 ? "1 secret was" : `${turn.hidden} secrets were`} hidden before sending
        </p>
      )}
      <div>
        <Steps turn={turn} />
        {result && (
          <>
            <Answer text={result.answer} checks={result.checks} animate={!turn.restored} />
            <div
              className={turn.restored ? "" : "reveal"}
              style={{ animationDelay: `${revealTime(result.answer)}ms` }}
            >
              {result.quiz.length > 0 && <Quiz questions={result.quiz} canAsk={isLast} onAsk={onAsk} />}
              <Sources title="Sources" items={result.sources} />
              <AlsoFound items={result.related} />
              <Feedback answerId={result.id} earlier={result.score} />
            </div>
          </>
        )}
        {turn.status === "stopped" && (
          <div className="flex items-center gap-4 text-muted">
            <p>Stopped.</p>
            {isLast && (
              <button type="button" onClick={onRetry} className="min-h-11 rounded-md border border-line px-4 text-sm transition-colors hover:bg-hover">
                Try again
              </button>
            )}
          </div>
        )}
        {turn.status === "error" && (
          <div role="alert">
            <p className="text-danger">{turn.error}</p>
            {isLast && (
              <div className="mt-3 flex gap-2 text-sm">
                <button type="button" onClick={onRetry} className="min-h-11 rounded-md border border-line px-4 transition-colors hover:bg-hover">
                  Try again
                </button>
                <button type="button" onClick={onNewChat} className="min-h-11 rounded-md px-4 text-muted transition-colors hover:bg-hover">
                  Start a new chat
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
