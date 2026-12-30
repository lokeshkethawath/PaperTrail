import Link from "next/link";
import { Flags, StageBadge } from "@/components/badges";
import { prioritiesForToday } from "@/lib/orders";

export const dynamic = "force-dynamic";

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const n = Math.max(1, Math.min(100, Number(sp.n) || 10));
  const ranked = await prioritiesForToday();

  return (
    <>
      <h1>Today&apos;s picks</h1>
      <p className="sub">
        You have time for {n}. These are the {Math.min(n, ranked.length)} open orders closest to breaking a promise,
        ours (the due date) or the customer&apos;s (the date they said they need it), whichever comes first. Ties go to
        the order with more steps left.
      </p>

      <form className="filters" method="get">
        <div>
          <label htmlFor="n">I have time for</label>
          <input id="n" name="n" type="text" inputMode="numeric" defaultValue={String(n)} style={{ minWidth: 80 }} />
        </div>
        <button type="submit">Update</button>
      </form>

      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Order</th>
            <th>Stage</th>
            <th>Why it&apos;s here</th>
            <th>Suggested next step</th>
            <th>Also note</th>
          </tr>
        </thead>
        <tbody>
          {ranked.map((p, i) => (
            <tr key={p.order.reference} className={i === n ? "cut" : undefined} style={i >= n ? { opacity: 0.55 } : undefined}>
              <td className="rank">{p.rank}</td>
              <td className="nowrap">
                <Link href={`/orders/${p.order.reference}`}>{p.order.reference}</Link>
                <div className="small">
                  {p.order.customerName} · {p.order.serviceLabel}
                </div>
              </td>
              <td>
                <StageBadge stage={p.order.stage} heldFrom={p.order.heldFrom} />
              </td>
              <td>{p.why}</td>
              <td>{p.nextAction}</td>
              <td>
                <Flags flags={p.order.flags} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {ranked.length > n && <p className="small">Below the dashed line: can wait until tomorrow.</p>}
    </>
  );
}
