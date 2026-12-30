import { formatDate } from "@/lib/domain/dates";
import type { Timeliness } from "@/lib/domain/sla";
import { STAGE_LABELS, type OrderStage, type Stage } from "@/lib/domain/types";
import type { OrderFlag } from "@/lib/orders";

function wd(n: number) {
  return `${n} working day${n === 1 ? "" : "s"}`;
}

export function TimelinessBadge({ value, daysToDue }: { value: Timeliness; daysToDue: number }) {
  switch (value) {
    case "LATE":
      return <span className="badge b-late">Late · {wd(-daysToDue)} over</span>;
    case "AT_RISK":
      return <span className="badge b-risk">At risk · {daysToDue === 0 ? "due today" : `due in ${wd(daysToDue)}`}</span>;
    case "ON_TRACK":
      return <span className="badge b-ok">On track · {wd(daysToDue)} left</span>;
    case "DELIVERED":
      return <span className="badge b-done">Delivered</span>;
  }
}

export function StageBadge({ stage, heldFrom }: { stage: OrderStage; heldFrom: Stage | null }) {
  if (stage === "ON_HOLD") {
    return (
      <span className="badge b-hold" title={heldFrom ? `Will return to ${STAGE_LABELS[heldFrom]}` : undefined}>
        On hold{heldFrom ? ` (from ${STAGE_LABELS[heldFrom]})` : ""}
      </span>
    );
  }
  return <span className={`badge ${stage === "DELIVERED" ? "b-done" : "b-stage"}`}>{STAGE_LABELS[stage]}</span>;
}

export function Flags({ flags }: { flags: OrderFlag[] }) {
  if (!flags.length) return null;
  return (
    <>
      {flags.map((f) => {
        switch (f.kind) {
          case "POSSIBLE_DUPLICATE":
            return (
              <span key={f.kind} className="flag" title="Same email, service and received date">
                Possible duplicate of {f.of.join(", ")}
              </span>
            );
          case "HOLD_REASON_MISSING":
            return (
              <span key={f.kind} className="flag">
                Hold reason missing
              </span>
            );
          case "NEEDED_BEFORE_DUE":
            return (
              <span key={f.kind} className="flag" title="The customer needs it before our target date">
                Needed by {formatDate(f.neededBy)}
              </span>
            );
        }
      })}
    </>
  );
}
