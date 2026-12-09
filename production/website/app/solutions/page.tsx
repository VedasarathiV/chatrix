import MarketingPage from "@/components/MarketingPage";

export default function SolutionsPage() {
  return <MarketingPage title="One workspace for everyday work" description="Chatrix combines your selected model with file understanding and focused tools in a quiet, dark interface." bullets={[
    "Chat and return to conversations saved on this device.",
    "Extract content from documents and ask follow-up questions in Document RAG mode.",
    "Search the web for live information from the chat tools.",
    "Analyze images and screenshots alongside normal conversations.",
  ]} />;
}
