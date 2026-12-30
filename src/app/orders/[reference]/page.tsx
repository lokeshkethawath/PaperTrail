import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionPanel } from "@/components/ActionPanel";
import { Flags, StageBadge, TimelinessBadge } from "@/components/badges";
import { formatDate } from "@/lib/domain/dates";
import { STAGE_LABELS, isOrderStage } from "@/lib/domain/types";
import { NotFoundError } from "@/lib/errors";
import { getOrder } from "@/lib/orders";

export const dynamic = "force-dynamic";

const ACTION_LABELS: Record<string, string> = {
  IMPORTED: "Imported",
  ADVANCED: "Moved on",
  HELD: "Put on hold",
  RESUMED: "Taken off hold",
  HOLD_REASON_UPDATED: "Hold reason changed",
};

const stageName = (s: string | null) => (s && isOrderStage(s) ? STAGE_LABELS[s] : "—");

export default async function OrderPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  let detail;
  try {
    detail = await getOrder(reference);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const { order: o, history } = detail;

  return (
    <>
      <p className="small">
        <Link href="/">← All orders</Link>
      </p>
      <h1>
        {o.reference} · {o.customerName}
      </h1>
      <p className="sub">
        {o.serviceLabel} · <StageBadge stage={o.stage} heldFrom={o.heldFrom} />{" "}
        <TimelinessBadge value={o.timeliness} daysToDue={o.daysToDue} />
      </p>

      <div className="grid2">
        <div className="card">
          <dl className="kv">
            <dt>Email</dt>
            <dd>{o.email}</dd>
            <dt>Received</dt>
            <dd>{formatDate(o.receivedOn)}</dd>
            <dt>Due (target)</dt>
            <dd>{formatDate(o.due)}</dd>
            <dt>Customer needs by</dt>
            <dd>{formatDate(o.neededBy)}</dd>
            <dt>In this stage since</dt>
            <dd>{formatDate(o.stageSince)}</dd>
            {o.stage === "ON_HOLD" && (
              <>
                <dt>Hold reason</dt>
                <dd>{o.holdReason ?? <em>None recorded</em>}</dd>
                <dt>Returns to</dt>
                <dd>{stageName(o.heldFrom)}</dd>
              </>
            )}
          </dl>
          {o.flags.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <Flags flags={o.flags} />
            </div>
          )}
        </div>

        <div className="card">
          <ActionPanel
            reference={o.reference}
            version={o.version}
            stage={o.stage}
            actions={o.actions}
            holdReason={o.holdReason}
          />
        </div>
      </div>

      <h2>History</h2>
      <table>
        <thead>
          <tr>
            <th>When</th>
            <th>Who</th>
            <th>What</th>
            <th>From → to</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {history.map((h) => (
            <tr key={h.id}>
              <td className="nowrap">
                {h.at.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
              </td>
              <td>{h.actor}</td>
              <td>{ACTION_LABELS[h.action] ?? h.action}</td>
              <td className="nowrap">
                {h.fromStage ? `${stageName(h.fromStage)} → ` : ""}
                {stageName(h.toStage)}
              </td>
              <td>{h.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
