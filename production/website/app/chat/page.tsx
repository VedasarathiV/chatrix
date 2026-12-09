import { redirect } from "next/navigation";
import ChatWorkspace from "@/components/ChatWorkspace";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Chatrix — Student Study Workspace",
  description: "Open-source AI study workspace with FreeLLMAPI-style automatic key & provider failover.",
};

export default function ChatPage() {
  const target = process.env.CHATRIX_PLATFORM_URL?.trim();
  let chatUrl: URL | undefined;
  try {
    const parsed = target ? new URL(target) : undefined;
    if (parsed?.protocol === "https:" && !parsed.username && !parsed.password) chatUrl = parsed;
  } catch {
    /* Fall back to built-in Chatrix workspace */
  }
  if (chatUrl) redirect(chatUrl.toString());

  return <ChatWorkspace />;
}
