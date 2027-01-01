"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import { loadSolution, loadTask, markAnswer } from "@/chat/client";
import { useTitle } from "@/chat/title";
import type { Marked, TaskDetails } from "@/chat/types";
import { CodeBlock } from "./CodeBlock";
import { Mascot } from "./Mascot";
import { Message } from "./Message";

/** Keeps unfinished work in this browser, so it's still there after asking for help. */
const drafts = {
  key: (id: string) => `draft:${id}`,
  read(id: string) {
    try { return localStorage.getItem(this.key(id)); } catch { return null; }
  },
  save(id: string, text: string) {
    try { localStorage.setItem(this.key(id), text); } catch { /* Storage is full or turned off */ }
  },
};

const button = "min-h-11 rounded-md border border-line px-4 text-sm transition-colors hover:bg-hover";

/** Text from a task, which can have `code` in it. */
function Inline({ text }: { text: string }) {
  return <div className="answer"><Markdown>{text}</Markdown></div>;
}

export function PracticeTask({ id, onAsk }: { id: string; onAsk: (question: string) => void }) {
  const [task, setTask] = useState<TaskDetails | null>(null);
  const [failed, setFailed] = useState("");
  const [answer, setAnswer] = useState("");
  const [marked, setMarked] = useState<Marked | null>(null);
  const [solution, setSolution] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const result = useRef<HTMLDivElement>(null);
  useTitle(task?.title);

  useEffect(() => {
    loadTask(id).then(
      (found) => {
        setTask(found);
        setAnswer(drafts.read(id) ?? found.answer ?? found.starter);
      },
      (problem: Error) => setFailed(problem.message),
    );
  }, [id]);

  useEffect(() => {
    if (marked) result.current?.scrollIntoView({ block: "nearest" });
  }, [marked]);

  function write(text: string) {
    setAnswer(text);
    drafts.save(id, text);
    setMarked(null); // It no longer belongs to this answer
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!task) return <Message text={failed} />;

  function askForHelp() {
    const wrong = marked?.results.filter((r) => !r.ok).map((r) => `- ${r.says}`).join("\n");
    onAsk(
      `Help me with this practice task. Explain the idea and what's wrong in my file, so that I can fix it myself.\n\n` +
      `${task!.task}\n\nMy file:\n\`\`\`yaml\n${answer.slice(0, 5000)}\n\`\`\`` +
      (wrong ? `\n\nStill missing:\n${wrong}` : ""),
    );
  }

  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-3xl px-4 pt-3 pb-16 sm:px-8 xl:max-w-6xl">
        <Link href="/practice" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">← All tasks</Link>
        {/* Side by side on a wide screen, so the task stays in view while you write */}
        <div className="grid items-start gap-x-10 xl:grid-cols-[2fr_3fr]">
          <div className="xl:sticky xl:top-3">
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-balance">{task.title}</h1>
        <p className="mt-1 mb-5 text-sm text-muted">{task.domain} · about {task.minutes} minutes</p>
        <Inline text={task.task} />
        <p className="mt-4 text-sm">
          <a href={task.docs} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-accent underline underline-offset-3">
            Read about it in the Kubernetes docs
          </a>
          <span className="text-muted">, which you can also use in the real exam.</span>
        </p>
          </div>
          <div>
        <form
          className="mt-6 xl:mt-1"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => setMarked(await markAnswer(id, answer)));
          }}
        >
          <label htmlFor="answer" className="text-sm font-medium">Your YAML</label>
          <textarea
            id="answer"
            value={answer}
            maxLength={6000}
            rows={Math.min(Math.max(answer.split("\n").length + 1, 12), 28)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            placeholder="apiVersion: …"
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              // Starts the next line as far in as this one. insertText keeps undo working.
              const line = answer.slice(0, e.currentTarget.selectionStart).split("\n").at(-1) ?? "";
              const spaces = line.match(/^ */)?.[0] ?? "";
              if (spaces && document.execCommand("insertText", false, `\n${spaces}`)) e.preventDefault();
            }}
            className="night mt-2 block w-full resize-y rounded-lg border border-field bg-surface p-4 text-ink font-mono text-base leading-6 outline-none placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent sm:text-sm sm:leading-6"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" disabled={busy || !answer.trim()} className="min-h-11 rounded-md bg-accent px-5 text-sm font-medium text-on-accent disabled:bg-hover disabled:text-muted">
              Check my answer
            </button>
            <button type="button" disabled={busy || !answer.trim()} onClick={askForHelp} className={`${button} disabled:text-muted`}>Ask Kubelore</button>
            {answer !== task.starter && (
              <button type="button" onClick={() => write(task.starter)} className={button}>Start over</button>
            )}
            {!solution && (
              <button type="button" disabled={busy} onClick={() => run(async () => setSolution((await loadSolution(id)).solution))} className={button}>
                Show solution
              </button>
            )}
          </div>
        </form>

        {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
        <div ref={result} role="status" className="scroll-mb-6">
          {marked && (
            <div className="reveal mt-6 rounded-lg border border-line bg-surface p-5">
              <div className="flex items-center gap-3">
                {marked.passed && <div className="celebrate"><Mascot size={44} /></div>}
                <h2 className={`text-lg font-medium ${marked.passed ? "text-success" : ""}`}>
                  {marked.passed ? "Solved. Well done!" : "Not yet. Here’s what to look at:"}
                </h2>
              </div>
              {marked.problems.map((problem) => <p key={problem} className="mt-3 text-sm break-words text-danger">{problem}</p>)}
              <ul className="mt-3 space-y-2">
                {marked.results.map((r) => (
                  <li key={r.says} className="flex gap-2.5">
                    <span aria-hidden="true" className={r.ok ? "text-success" : "text-danger"}>{r.ok ? "✓" : "✕"}</span>
                    <div className="min-w-0">
                      <span className="sr-only">{r.ok ? "Right: " : "Missing: "}</span>
                      <Inline text={r.says} />
                      {r.note && <p className="text-sm text-muted">{r.note}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {marked?.passed && (
          <Link href={marked.next ? `/practice/${marked.next}` : "/practice"} className="mt-4 flex min-h-11 w-fit items-center rounded-md bg-accent px-5 text-sm font-medium text-on-accent">
            {marked.next ? "Next task" : "All tasks"}
          </Link>
        )}
        {solution && (
          <section aria-label="Solution" className="mt-8">
            <h2 className="mb-3 font-medium">One solution</h2>
            <CodeBlock text={solution.trimEnd()} />
            <p className="mt-3 text-sm text-muted">Yours can look different and still be right. To remember it, start over and write it yourself.</p>
          </section>
        )}
          </div>
        </div>
      </div>
    </main>
  );
}
