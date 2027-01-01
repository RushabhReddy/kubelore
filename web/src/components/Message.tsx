/** A message in the middle of an otherwise empty screen. Without text it's still loading. */
export function Message({ text }: { text: string }) {
  return (
    <main className="grid flex-1 place-items-center p-6 text-center text-muted">
      <h1 className="sr-only">Kubelore</h1>
      {text ? <p role="alert">{text}</p> : <p className="reveal [animation-delay:400ms]">Loading…</p>}
    </main>
  );
}
