import MarketingPage from "@/components/MarketingPage";

export default function UseCasesPage() {
  return <MarketingPage title="Make the conversation useful" description="Bring the context you already have into Chatrix, then work through the next decision or task." bullets={[
    "Understand a document and pull out decisions, facts, or tables.",
    "Research a current topic with web results alongside model reasoning.",
    "Discuss code, run a short script, and inspect the output.",
    "Upload an image to describe, troubleshoot, or plan a response.",
  ]} />;
}
