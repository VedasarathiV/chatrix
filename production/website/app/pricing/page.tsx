import MarketingPage from "@/components/MarketingPage";

export default function PricingPage() {
  return <MarketingPage title="Run Chatrix your way" description="Chatrix is a self-hosted workspace. Model access depends on the providers and keys configured by the operator." bullets={[
    "Use supported model providers configured on your server.",
    "Keep chat history locally in your browser when account sync is not enabled.",
    "Configure search provider keys to unlock live web results.",
    "Bring your own infrastructure for the capabilities you enable.",
  ]} />;
}
