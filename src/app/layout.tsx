import type { Metadata } from "next";
import Link from "next/link";
import { getToday } from "@/lib/config";
import { formatDate } from "@/lib/domain/dates";
import "./globals.css";

export const metadata: Metadata = {
  title: "PaperTrail orders",
  description: "Order tracking for the PaperTrail operations team",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <span className="brand">PaperTrail</span>
          <nav>
            <Link href="/">Orders</Link>
            <Link href="/today">Today&apos;s picks</Link>
            <Link href="/status">Customer status page</Link>
          </nav>
          <span className="today" title="Set in src/lib/config.ts or with APP_TODAY">
            Today: {formatDate(getToday())}
          </span>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
