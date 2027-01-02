"use client";

import { useEffect, useId, useRef, useState } from "react";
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

  // The safe choice, so that Enter doesn't delete anything
  useEffect(() => {
    if (asking) safe.current?.focus();
  }, [asking]);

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
    <footer className="shrink-0 border-t border-line p-3">
      <button
        type="button"
        title={name}
        aria-haspopup="dialog"
        onClick={() => (setError(""), setAsking(false), dialog.current?.showModal())}
        className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors hover:bg-hover"
      >
        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-selected text-xs font-semibold text-accent uppercase">{[...name][0]}</span>
        <span className="min-w-0 flex-1 truncate"><span className="sr-only">Account: </span>{name}</span>
        <span className="text-muted"><Icon name="more" size={16} /></span>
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
              ? "All your chats and feedback will be deleted for good. Your GitHub account isn’t affected."
              : <>Signed in with GitHub as <span className="font-medium text-ink">{name}</span>.</>}
          </p>
          {error && <p role="alert" className="mt-4 text-sm text-danger">{error}</p>}
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            {asking ? (
              <>
                <button ref={safe} type="button" onClick={() => dialog.current?.close()} className={`border border-line hover:bg-hover ${button}`}>
                  Keep my account
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(deleteAccount)}
                  className={`bg-danger font-medium text-bg hover:opacity-90 disabled:opacity-60 ${button}`}
                >
                  {busy ? "Deleting…" : "Delete everything"}
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setAsking(true)} className={`mr-auto -ml-3 text-danger hover:bg-hover ${button}`}>
                  Delete my account
                </button>
                <button type="button" onClick={() => dialog.current?.close()} className={`hover:bg-hover ${button}`}>Close</button>
                <button type="button" autoFocus disabled={busy} onClick={() => run(signOut)} className={`border border-line font-medium hover:bg-hover ${button}`}>
                  Sign out
                </button>
              </>
            )}
          </div>
        </div>
      </dialog>
    </footer>
  );
}
