"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconList, IconSearch, IconTarget } from "./icons";

const LINKS = [
  { href: "/", label: "Orders", icon: IconList, match: (p: string) => p === "/" || p.startsWith("/orders") },
  { href: "/today", label: "Today's picks", icon: IconTarget, match: (p: string) => p.startsWith("/today") },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="nav">
      <div className="nav-label">Workspace</div>
      {LINKS.map(({ href, label, icon: Icon, match }) => (
        <Link key={href} href={href} className={match(path) ? "active" : undefined}>
          <Icon />
          {label}
        </Link>
      ))}
      <div className="nav-label" style={{ marginTop: 18 }}>
        Customer view
      </div>
      <Link href="/status" target="_blank">
        <IconSearch />
        Status page ↗
      </Link>
    </nav>
  );
}
