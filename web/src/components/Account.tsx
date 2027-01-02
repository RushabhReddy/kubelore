"use client";

import { useId, useRef, useState } from "react";
import { deleteAccount, signOut } from "@/chat/client";
import { Icon } from "./Icon";

const item = "flex min-h-11 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-sm transition-colors pointer-fine:min-h-9 hover:bg-hover";
const button = "min-h-11 rounded-md px-4 text-sm font-medium transition-colors pointer-fine:min-h-9";

/** Who's signed in, at the bottom of the menu. Their name opens a small menu above it. */
export function Account({ name }: { name: string }) {
  const menuId = useId();
  const title = useId();
  const menu = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action(); // Ends by loading the sign-in page
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }

  const problem = error && <p role="alert" className="text-sm text-danger">{error}</p>;

  return (
    <footer className="shrink-0 border-t border-line p-3">
      <button
        type="button"
        title={name}
        popoverTarget={menuId}
        className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors hover:bg-hover has-[+:popover-open]:bg-hover"
      >
        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-selected text-xs font-semibold text-accent uppercase">{[...name][0]}</span>
        <span className="min-w-0 flex-1 truncate"><span className="sr-only">Account: </span>{name}</span>
        <span className="text-muted"><Icon name="more" size={16} /></span>
      </button>
      {/* The browser closes it after a click elsewhere or Escape. The panel is always at the left, so it can be too. */}
      <div
        ref={menu}
        id={menuId}
        popover="auto"
        onToggle={(e) => e.newState === "open" && setError("")}
        className="account-menu fixed inset-auto bottom-[4.75rem] left-3 w-[calc(min(18rem,85vw)-1.5rem)] rounded-lg border border-line bg-surface p-1 text-ink shadow-lg"
      >
        <button type="button" disabled={busy} onClick={() => run(signOut)} className={item}>
          <span className="text-muted"><Icon name="leave" /></span>
          Sign out
        </button>
        <button
          type="button"
          onClick={() => {
            menu.current?.hidePopover();
            setError("");
            dialog.current?.showModal();
          }}
          className={`${item} hover:text-danger`}
        >
          <span className="text-muted"><Icon name="bin" /></span>
          Delete account…
        </button>
        {error && <div className="px-2.5 py-2">{problem}</div>}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-line bg-bg text-ink shadow-xl backdrop:bg-black/40"
      >
        <div className="p-5">
          <h2 id={title} className="font-semibold">Delete your Kubelore account?</h2>
          <p className="mt-1.5 text-sm text-muted">All your chats will be gone, and you can’t get them back. Your GitHub account stays as it is.</p>
          {error && <div className="mt-3">{problem}</div>}
          <div className="mt-5 flex justify-end gap-2">
            {/* First, so that Enter doesn't delete anything */}
            <button type="button" onClick={() => dialog.current?.close()} className={`hover:bg-hover ${button}`}>Cancel</button>
            <button type="button" disabled={busy} onClick={() => run(deleteAccount)} className={`bg-danger text-bg hover:opacity-90 disabled:opacity-60 ${button}`}>
              {busy ? "Deleting…" : "Delete account"}
            </button>
          </div>
        </div>
      </dialog>
    </footer>
  );
}
