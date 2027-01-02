/** Which screen an address shows. */
export type View = { name: "chat"; id: string | null } | { name: "missing" };

export function viewOf(path: string): View {
  if (path === "/") return { name: "chat", id: null };
  const found = path.match(/^\/c\/([A-Za-z0-9-]{1,64})$/);
  return found ? { name: "chat", id: found[1] } : { name: "missing" };
}
