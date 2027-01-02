"use client";

import { useState } from "react";
import type { Check } from "@/chat/types";
import { fileName } from "@/chat/yaml";

const button = "min-h-11 rounded-md px-3 text-sm text-muted transition-colors hover:bg-hover hover:text-ink";

function CheckResult({ check }: { check: Check }) {
  if (check.status === "valid") {
    return (
      <p className="text-sm text-success" title="Its structure follows the official Kubernetes 1.38 schema">
        ✓ Valid for Kubernetes 1.38
      </p>
    );
  }
  if (check.status === "invalid") return <p className="text-sm text-danger">✕ Has mistakes</p>;
  return <p className="text-sm text-muted" title="There's no official schema for this kind of file">Not checked</p>;
}

export function CodeBlock({ text, check }: { text: string; check?: Check }) {
  const [note, setNote] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNote("Copied");
    } catch {
      setNote("Couldn’t copy");
    }
    setTimeout(() => setNote(""), 2000);
  }

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "application/yaml" }));
    Object.assign(document.createElement("a"), { href: url, download: fileName(text) }).click();
    URL.revokeObjectURL(url);
  }

  const pre = (
    <pre tabIndex={0} aria-label="Code" role="group" className="min-w-0 flex-1 overflow-x-auto p-4 font-mono text-sm leading-6 [overflow-wrap:normal]">
      <code>{text}</code>
    </pre>
  );
  const copyButton = (
    <>
      <span role="status" className="text-sm text-muted">{note}</span>
      <button type="button" onClick={copy} className={button}>Copy</button>
    </>
  );

  // A single command doesn't need a bar above it
  if (!check && !text.includes("\n")) {
    return <div className="night flex items-center rounded-lg border border-line bg-surface pr-1 text-ink">{pre}{copyButton}</div>;
  }

  return (
    <div className="night overflow-hidden rounded-lg border border-line bg-surface text-ink">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 border-b border-line pr-1 pl-4">
        {check ? <CheckResult check={check} /> : <p className="text-sm text-muted">Code</p>}
        <div className="ml-auto flex items-center">
          {copyButton}
          {check && <button type="button" onClick={download} className={button}>Download</button>}
        </div>
      </div>
      {pre}
      {check && check.problems.length > 0 && (
        <div className="border-t border-line px-4 py-3 text-sm text-danger">
          {check.problems.map((problem) => <p key={problem} className="break-words">{problem}</p>)}
        </div>
      )}
    </div>
  );
}
