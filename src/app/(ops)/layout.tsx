import { NavLinks } from "@/components/NavLinks";
import { IconLogo } from "@/components/icons";
import { getToday } from "@/lib/config";
import { formatDate } from "@/lib/domain/dates";

export const metadata = { title: "PaperTrail · Operations" };
export const dynamic = "force-dynamic";

/** Shell for the staff screens: sidebar + content. The customer page has its own look. */
export default function OpsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="logo">
          <span className="logo-mark">
            <IconLogo />
          </span>
          <span>
            PaperTrail
            <small>Operations</small>
          </span>
        </div>
        <NavLinks />
        <div className="today-chip" title="Change it in src/lib/config.ts or with APP_TODAY">
          Today
          <strong>{formatDate(getToday())}</strong>
          <code>src/lib/config.ts</code>
        </div>
      </aside>
      <div className="content">{children}</div>
    </div>
  );
}
