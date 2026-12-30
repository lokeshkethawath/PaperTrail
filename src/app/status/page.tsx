import Link from "next/link";
import { StatusLookup } from "@/components/StatusLookup";
import { IconLogo } from "@/components/icons";

export const metadata = { title: "Track your order · PaperTrail" };
export const dynamic = "force-dynamic";

export default function StatusPage() {
  return (
    <div className="public">
      <div className="public-brand">
        <span className="logo-mark">
          <IconLogo />
        </span>
        PaperTrail
      </div>
      <h1>Where&apos;s my document?</h1>
      <p className="lead">Enter the order reference from your confirmation email and the email address you ordered with.</p>
      <StatusLookup />
      <div className="public-foot">
        <span>© PaperTrail</span>
        <Link href="/">Staff dashboard</Link>
      </div>
    </div>
  );
}
