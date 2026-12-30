import { StatusLookup } from "@/components/StatusLookup";

export const metadata = { title: "Track your order · PaperTrail" };
export const dynamic = "force-dynamic";

export default function StatusPage() {
  return (
    <div style={{ maxWidth: 560, margin: "0 auto" }}>
      <h1>Track your order</h1>
      <p className="sub">Enter the order reference from your confirmation email and the email address you ordered with.</p>
      <StatusLookup />
    </div>
  );
}
