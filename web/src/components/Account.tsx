"use client";

import { useId, useRef, useState } from "react";
import { deleteAccount, signOut } from "@/chat/client";
import { Icon } from "./Icon";

const button = "min-h-11 rounded-md px-3 text-sm transition-colors";

/** Who's signed in, at the bottom of the menu. Their name opens the account. */
export function Account({ name }: { name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const safe = useRef<HTMLButtonElement>(null);
  const title = useId();
  const [asking, setAsking] = useState(false);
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
      dialog.current?.showModal();
    }
  }

  return (
    <footer className="flex shrink-0 items-center gap-1 border-t border-line p-1.5 pl-2">
      <button
        type="button"
        title={name}
        aria-label={`Account: ${name}`}
        aria-haspopup="dialog"
        onClick={() => (setError(""), setAsking(false), dialog.current?.showModal())}
        className={`flex min-w-0 flex-1 items-center gap-2.5 hover:bg-hover ${button}`}
      >
        <Icon name="user" />
        <span className="truncate">{name}</span>
      </button>
      <button type="button" disabled={busy} onClick={() => run(signOut)} className={`shrink-0 text-muted hover:bg-hover hover:text-ink ${button}`}>
        Sign out
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-line bg-bg text-ink backdrop:bg-black/40"
      >
        <div className="p-6">
          <h2 id={title} className="text-lg font-semibold">{asking ? "Delete your account?" : "Your account"}</h2>
          <p className="mt-2 text-sm break-words text-muted">
            {asking
              ? "All your chats, feedback and practice answers will be deleted for good. Your GitHub account isn’t affected."
              : <>Signed in with GitHub as <span className="font-medium text-ink">{name}</span>.</>}
          </p>
          {error && <p role="alert" className="mt-4 text-sm text-danger">{error}</p>}
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <button ref={safe} type="button" onClick={() => dialog.current?.close()} className={`border border-line hover:bg-hover ${button}`}>
              {asking ? "Keep my account" : "Close"}
            </button>
            {asking ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => run(deleteAccount)}
                className={`bg-danger font-medium text-bg hover:opacity-90 disabled:opacity-60 ${button}`}
              >
                {busy ? "Deleting…" : "Delete everything"}
              </button>
            ) : (
              <button type="button" onClick={() => (setAsking(true), safe.current?.focus())} className={`text-danger hover:bg-hover ${button}`}>
                Delete my account
              </button>
            )}
          </div>
        </div>
      </dialog>
    </footer>
  );
}
