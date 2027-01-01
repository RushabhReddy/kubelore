import { notFound } from "next/navigation";
import { viewOf } from "@/chat/path";

// The layout shows every screen, so that the list of chats stays in place while moving between them.
export default async function Page({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params;
  if (viewOf(`/${path.join("/")}`).name === "missing") notFound();
  return null;
}
