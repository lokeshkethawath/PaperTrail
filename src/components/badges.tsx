import { formatDate } from "@/lib/domain/dates";
import type { Timeliness } from "@/lib/domain/sla";
import { STAGE_LABELS, type OrderStage, type Stage } from "@/lib/domain/types";
import type { OrderFlag } from "@/lib/orders";
import { IconAlert, IconCalendar, IconCopy, IconPause } from "./icons";

function wd(n: number) {
  return `${n} working day${n === 1 ? "" : "s"}`;
}

export function TimelinessBadge({ value, daysToDue }: { value: Timeliness; daysToDue: number }) {
  const [cls, text] =
    value === "LATE"
      ? ["p-late", `Late · ${wd(-daysToDue)}`]
      : value === "AT_RISK"
        ? ["p-risk", daysToDue === 0 ? "At risk · due today" : `At risk · ${wd(daysToDue)} left`]
        : value === "ON_TRACK"
          ? ["p-ok", `On track · ${wd(daysToDue)} left`]
          : ["p-done", "Delivered"];
  return (
    <span className={`pill ${cls}`}>
      <span className="dot" />
      {text}
    </span>
  );
}

export function StageBadge({ stage, heldFrom }: { stage: OrderStage; heldFrom: Stage | null }) {
  if (stage === "ON_HOLD") {
    return (
      <span className="pill p-hold" title={heldFrom ? `Returns to ${STAGE_LABELS[heldFrom]}` : undefined}>
        <IconPause className="" />
        On hold{heldFrom ? ` · ${STAGE_LABELS[heldFrom]}` : ""}
      </span>
    );
  }
  return (
    <span className={`pill ${stage === "DELIVERED" ? "p-done" : "p-stage"}`}>
      <span className="dot" />
      {STAGE_LABELS[stage]}
    </span>
  );
}

export function Flags({ flags }: { flags: OrderFlag[] }) {
  if (!flags.length) return <span className="faint">—</span>;
  return (
    <>
      {flags.map((f) => {
        switch (f.kind) {
          case "POSSIBLE_DUPLICATE":
            return (
              <span key={f.kind} className="chip" title="Same email, service and received date">
                <IconCopy /> Duplicate of {f.of.join(", ")}?
              </span>
            );
          case "HOLD_REASON_MISSING":
            return (
              <span key={f.kind} className="chip">
                <IconAlert /> No hold reason
              </span>
            );
          case "NEEDED_BEFORE_DUE":
            return (
              <span key={f.kind} className="chip" title="The customer needs it before our target date">
                <IconCalendar /> Needed {formatDate(f.neededBy).replace(/ \d{4}$/, "")}
              </span>
            );
        }
      })}
    </>
  );
}

const AVATAR_COLOURS = ["#6366f1", "#0ea5e9", "#14b8a6", "#f59e0b", "#ec4899", "#8b5cf6", "#10b981", "#f97316"];

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span className="avatar" style={{ background: AVATAR_COLOURS[h % AVATAR_COLOURS.length] }}>
      {initials}
    </span>
  );
}
