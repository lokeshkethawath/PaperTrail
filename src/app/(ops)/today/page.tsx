import Link from "next/link";
import { Avatar, Flags, StageBadge } from "@/components/badges";
import { IconArrowRight, IconSparkle } from "@/components/icons";
import { prioritiesForToday } from "@/lib/orders";

export const dynamic = "force-dynamic";

function urgency(slack: number) {
  if (slack < 0) return "u-late";
  if (slack === 0) return "u-today";
  if (slack <= 2) return "u-soon";
  return "u-later";
}

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const n = Math.max(1, Math.min(100, Number(sp.n) || 10));
  const ranked = await prioritiesForToday();
  const picks = ranked.slice(0, n);
  const later = ranked.slice(n);

  const row = (p: (typeof ranked)[number], dim: boolean) => (
    <div key={p.order.reference} className={`card pick ${urgency(p.slack)}${dim ? " dim" : ""}${p.rank <= 3 && !dim ? " top" : ""}`}>
      <div className="pick-rank">{p.rank}</div>
      <div style={{ minWidth: 0 }}>
        <div className="pick-title">
          <Avatar name={p.order.customerName} />
          <Link href={`/orders/${p.order.reference}`} className="ref">
            {p.order.reference}
          </Link>
          <span style={{ fontWeight: 600 }}>{p.order.customerName}</span>
          <span className="faint">· {p.order.serviceLabel}</span>
          <StageBadge stage={p.order.stage} heldFrom={p.order.heldFrom} />
        </div>
        <div className="pick-why">
          {p.why.charAt(0).toUpperCase() + p.why.slice(1)}
          {p.order.flags.length > 0 && (
            <span style={{ marginLeft: 8 }}>
              <Flags flags={p.order.flags} />
            </span>
          )}
        </div>
      </div>
      <span className="pick-next">
        {p.nextAction} <IconArrowRight />
      </span>
    </div>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Today&apos;s picks</h1>
          <p>The orders closest to breaking a promise, in the order to work on them.</p>
        </div>
        <form method="get" className="capacity">
          <label htmlFor="n" style={{ margin: 0 }}>
            I have time for
          </label>
          <input id="n" name="n" type="text" inputMode="numeric" defaultValue={String(n)} />
          <button type="submit" className="btn btn-ghost">
            Update
          </button>
        </form>
      </div>

      <div className="card explain">
        <IconSparkle />
        <div className="muted">
          <strong style={{ color: "var(--text)" }}>How these are picked:</strong> for each open order we take the
          earlier of our due date and the date the customer needs it, and sort by working days left (overdue first).
          Ties go to orders with more steps still to do, then to the oldest order.
        </div>
      </div>

      <div className="picks">{picks.map((p) => row(p, false))}</div>

      {later.length > 0 && (
        <>
          <div className="cut-line">Can wait until tomorrow</div>
          <div className="picks">{later.map((p) => row(p, true))}</div>
        </>
      )}
    </>
  );
}
