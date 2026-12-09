import MarketingPage from "@/components/MarketingPage";

export default function ContactPage() {
  return <MarketingPage title="Build with Chatrix" description="Explore the workspace, try the available tools, and use the documentation to configure the providers your deployment needs." bullets={[
    "Start a conversation in the Chatrix workspace.",
    "Attach a file and try document-grounded answers.",
    "Review model and tool settings in the chat interface.",
    "Review the setup guidance before enabling provider integrations.",
  ]} />;
}
