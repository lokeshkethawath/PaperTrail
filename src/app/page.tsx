import Link from "next/link";
import { Flags, StageBadge, TimelinessBadge } from "@/components/badges";
import { formatDate } from "@/lib/domain/dates";
import { ALL_STAGES, STAGE_LABELS } from "@/lib/domain/types";
import { listOrders } from "@/lib/orders";
import { ListQuery } from "@/lib/schemas";

export const dynamic = "force-dynamic";

const FILTERS = [
  { value: "", label: "All orders" },
  { value: "attention", label: "Late or at risk" },
  { value: "late", label: "Late only" },
  { value: "at_risk", label: "At risk only" },
];

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = ListQuery.parse(await searchParams);
  const [orders, all] = await Promise.all([listOrders(query), listOrders()]);
  const count = (t: string) => all.filter((o) => o.timeliness === t).length;

  return (
    <>
      <h1>Orders</h1>
      <p className="sub">
        {all.length} orders · <strong style={{ color: "var(--late)" }}>{count("LATE")} late</strong> ·{" "}
        <strong style={{ color: "var(--risk)" }}>{count("AT_RISK")} at risk</strong> · most urgent first.
      </p>

      {/* A plain GET form: filters live in the URL, so a filtered view can be bookmarked or shared. */}
      <form className="filters" method="get">
        <div>
          <label htmlFor="stage">Stage</label>
          <select id="stage" name="stage" defaultValue={query.stage ?? ""}>
            <option value="">Any stage</option>
            {ALL_STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="filter">Show</label>
          <select id="filter" name="filter" defaultValue={query.filter ?? ""}>
            {FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit">Apply</button>
        {(query.stage || query.filter) && (
          <Link href="/" className="button secondary">
            Clear
          </Link>
        )}
      </form>

      <table>
        <thead>
          <tr>
            <th>Reference</th>
            <th>Customer</th>
            <th>Service</th>
            <th>Stage</th>
            <th className="nowrap">In stage since</th>
            <th className="nowrap">Due</th>
            <th>Status</th>
            <th>Needs attention</th>
          </tr>
        </thead>
        <tbody>
          {orders.length === 0 && (
            <tr>
              <td colSpan={8} className="small">
                No orders match these filters.
              </td>
            </tr>
          )}
          {orders.map((o) => (
            <tr key={o.reference}>
              <td className="nowrap">
                <Link href={`/orders/${o.reference}`}>{o.reference}</Link>
              </td>
              <td>
                {o.customerName}
                <div className="small">{o.email}</div>
              </td>
              <td>{o.serviceLabel}</td>
              <td>
                <StageBadge stage={o.stage} heldFrom={o.heldFrom} />
                {o.stage === "ON_HOLD" && o.holdReason && <div className="small">{o.holdReason}</div>}
              </td>
              <td className="nowrap">{formatDate(o.stageSince)}</td>
              <td className="nowrap">{formatDate(o.due)}</td>
              <td>
                <TimelinessBadge value={o.timeliness} daysToDue={o.daysToDue} />
              </td>
              <td>
                <Flags flags={o.flags} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
