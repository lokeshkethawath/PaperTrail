import Link from "next/link";
import { Suspense } from "react";
import { Avatar, Flags, StageBadge, TimelinessBadge } from "@/components/badges";
import { IconAlert, IconClock, IconLayers, IconPause } from "@/components/icons";
import { StageSelect } from "@/components/StageSelect";
import { formatDate } from "@/lib/domain/dates";
import { listOrders, type ListFilter } from "@/lib/orders";
import { ListQuery } from "@/lib/schemas";

export const dynamic = "force-dynamic";

const FILTERS: { value: ListFilter | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "attention", label: "Late or at risk" },
  { value: "late", label: "Late" },
  { value: "at_risk", label: "At risk" },
];

function href(stage?: string, filter?: string) {
  const p = new URLSearchParams();
  if (stage) p.set("stage", stage);
  if (filter) p.set("filter", filter);
  const qs = p.toString();
  return qs ? `/?${qs}` : "/";
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = ListQuery.parse(await searchParams);
  const [orders, all] = await Promise.all([listOrders(query), listOrders()]);
  const open = all.filter((o) => o.stage !== "DELIVERED");
  const late = all.filter((o) => o.timeliness === "LATE").length;
  const risk = all.filter((o) => o.timeliness === "AT_RISK").length;
  const held = all.filter((o) => o.stage === "ON_HOLD").length;

  const stats = [
    { cls: "s-all", label: "Open orders", value: open.length, hint: `${all.length} in total`, icon: IconLayers, to: "/", on: !query.stage && !query.filter },
    { cls: "s-late", label: "Late", value: late, hint: "Past the due date", icon: IconAlert, to: href(undefined, "late"), on: query.filter === "late" && !query.stage },
    { cls: "s-risk", label: "At risk", value: risk, hint: "Due within 2 working days", icon: IconClock, to: href(undefined, "at_risk"), on: query.filter === "at_risk" && !query.stage },
    { cls: "s-hold", label: "On hold", value: held, hint: "Waiting on something", icon: IconPause, to: href("ON_HOLD"), on: query.stage === "ON_HOLD" && !query.filter },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Orders</h1>
          <p>Most urgent first. Click an order to move it on, put it on hold, or see its history.</p>
        </div>
      </div>

      <div className="stats">
        {stats.map(({ cls, label, value, hint, icon: Icon, to, on }) => (
          <Link key={label} href={to} className={`stat ${cls}${on ? " active" : ""}`}>
            <div className="stat-label">
              <span className="stat-icon">
                <Icon />
              </span>
              {label}
            </div>
            <div className="stat-value">{value}</div>
            <div className="stat-hint">{hint}</div>
          </Link>
        ))}
      </div>

      <div className="toolbar">
        <div className="segmented" role="tablist" aria-label="Filter by urgency">
          {FILTERS.map((f) => (
            <Link key={f.label} href={href(query.stage, f.value)} className={(query.filter ?? "") === f.value ? "on" : undefined}>
              {f.label}
            </Link>
          ))}
        </div>
        <Suspense>
          <StageSelect value={query.stage ?? ""} />
        </Suspense>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th style={{ width: 4, padding: 0 }} />
              <th>Order</th>
              <th>Customer</th>
              <th>Stage</th>
              <th>Due</th>
              <th>Status</th>
              <th>Needs a look</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 && (
              <tr>
                <td colSpan={7} className="empty">
                  No orders match these filters. <Link href="/">Show all orders</Link>
                </td>
              </tr>
            )}
            {orders.map((o) => (
              <tr key={o.reference} className="row-link">
                <td className="edge">
                  <span className={`edge-${o.timeliness}`} />
                </td>
                <td className="nowrap">
                  <Link href={`/orders/${o.reference}`} className="ref">
                    {o.reference}
                  </Link>
                  <div className="sub-line">{o.serviceLabel}</div>
                </td>
                <td>
                  <div className="who">
                    <Avatar name={o.customerName} />
                    <div>
                      <div style={{ fontWeight: 550 }}>{o.customerName}</div>
                      <div className="sub-line col-email">{o.email}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <StageBadge stage={o.stage} heldFrom={o.heldFrom} />
                  <div className="sub-line" style={{ marginTop: 4 }}>
                    since {formatDate(o.stageSince)}
                  </div>
                </td>
                <td className="nowrap">
                  <div style={{ fontWeight: 550 }}>{formatDate(o.due)}</div>
                  <div className="sub-line">received {formatDate(o.receivedOn)}</div>
                </td>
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
      </div>
    </>
  );
}
