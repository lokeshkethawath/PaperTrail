import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionPanel } from "@/components/ActionPanel";
import { Avatar, Flags, StageBadge, TimelinessBadge } from "@/components/badges";
import { IconArrowLeft, IconArrowRight, IconCheck, IconDownload, IconEdit, IconPause, IconPlay } from "@/components/icons";
import { formatDate } from "@/lib/domain/dates";
import { STAGES, STAGE_LABELS, isOrderStage } from "@/lib/domain/types";
import { NotFoundError } from "@/lib/errors";
import { getOrder } from "@/lib/orders";

export const dynamic = "force-dynamic";

const EVENT_COPY: Record<string, { label: string; icon: React.ReactNode }> = {
  IMPORTED: { label: "Imported", icon: <IconDownload /> },
  ADVANCED: { label: "Moved on", icon: <IconArrowRight /> },
  HELD: { label: "Put on hold", icon: <IconPause /> },
  RESUMED: { label: "Taken off hold", icon: <IconPlay /> },
  HOLD_REASON_UPDATED: { label: "Hold reason changed", icon: <IconEdit /> },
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
  const paused = o.stage === "ON_HOLD";
  const current = paused ? o.heldFrom : o.stage;
  const currentIndex = current ? STAGES.indexOf(current as (typeof STAGES)[number]) : 0;
  const delivered = o.stage === "DELIVERED";

  return (
    <>
      <Link href="/" className="crumb">
        <IconArrowLeft style={{ width: 14, height: 14 }} /> All orders
      </Link>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="hero-card">
          <div className="who" style={{ gap: 16 }}>
            <Avatar name={o.customerName} />
            <div>
              <h1>
                {o.customerName} <span className="ref" style={{ fontSize: 15, color: "var(--text-3)" }}>{o.reference}</span>
              </h1>
              <div className="meta">
                <span>{o.serviceLabel}</span>
                <span className="faint">·</span>
                <StageBadge stage={o.stage} heldFrom={o.heldFrom} />
                <TimelinessBadge value={o.timeliness} daysToDue={o.daysToDue} />
              </div>
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="small faint">Due</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{formatDate(o.due)}</div>
          </div>
        </div>

        <div className="track">
          {STAGES.map((s, i) => {
            const state = delivered || i < currentIndex ? "done" : i === currentIndex ? "current" : "upcoming";
            const isPaused = paused && i === currentIndex;
            return (
              <div key={s} className={`track-step ${state}${isPaused ? " paused" : ""}`}>
                <span className="track-dot">{state === "done" ? <IconCheck /> : isPaused ? <IconPause /> : i + 1}</span>
                {STAGE_LABELS[s]}
                {isPaused && <span className="track-note">On hold</span>}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid-2">
        <div className="card card-pad">
          <div className="card-title">Details</div>
          <dl className="facts">
            <div>
              <dt>Email</dt>
              <dd>{o.email}</dd>
            </div>
            <div>
              <dt>Received</dt>
              <dd>{formatDate(o.receivedOn)}</dd>
            </div>
            <div>
              <dt>Due (our target)</dt>
              <dd>{formatDate(o.due)}</dd>
            </div>
            <div>
              <dt>Customer needs it by</dt>
              <dd>{o.neededBy ? formatDate(o.neededBy) : <span className="faint">Not given</span>}</dd>
            </div>
            <div>
              <dt>In this stage since</dt>
              <dd>{formatDate(o.stageSince)}</dd>
            </div>
            <div>
              <dt>Flags</dt>
              <dd>
                <Flags flags={o.flags} />
              </dd>
            </div>
          </dl>
          {paused && (
            <div className="hold-box">
              <strong>On hold · returns to {stageName(o.heldFrom)}</strong>
              {o.holdReason ?? <em>No reason was recorded. Please add one.</em>}
            </div>
          )}
        </div>

        <div className="card card-pad">
          <div className="card-title">Actions</div>
          <ActionPanel
            reference={o.reference}
            version={o.version}
            stage={o.stage}
            actions={o.actions}
            holdReason={o.holdReason}
          />
        </div>
      </div>

      <h2 className="section-title">
        History <span className="count-pill">{history.length}</span>
      </h2>
      <div className="card card-pad">
        <ol className="timeline">
          {history.map((h) => {
            const copy = EVENT_COPY[h.action] ?? { label: h.action, icon: <IconEdit /> };
            return (
              <li key={h.id}>
                <span className={`tl-icon tl-${h.action}`}>{copy.icon}</span>
                <div className="tl-head">
                  {copy.label}
                  {h.action === "IMPORTED" ? (
                    <span className="muted" style={{ fontWeight: 500 }}>as {stageName(h.toStage)}</span>
                  ) : h.fromStage !== h.toStage ? (
                    <span className="muted" style={{ fontWeight: 500 }}>
                      {stageName(h.fromStage)} → {stageName(h.toStage)}
                    </span>
                  ) : null}
                  <span className="tl-time">
                    by <strong style={{ color: "var(--text-2)" }}>{h.actor}</strong> ·{" "}
                    {h.at.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </div>
                {h.detail && <div className="tl-detail">{h.detail}</div>}
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}
