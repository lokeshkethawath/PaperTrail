import { formatDate, workingDaysBetween } from "./dates";
import { ON_HOLD, STAGES, type OrderStage, type Stage } from "./types";

/**
 * Part 2: "I start at 9 am with 40 open orders and time to work on 10.
 * Which 10 should I pick?"
 *
 * Rank open orders by how soon we break a promise:
 *   1. the earliest of our due date and the customer's neededBy date,
 *      counted in working days from today (overdue = negative, so it sorts first);
 *   2. ties: more steps still to go first (less room to recover);
 *   3. ties: received earliest first (fairness), then reference.
 *
 * Kept as a pure function so the rule is easy to read, test and change.
 */

export interface PriorityInput {
  reference: string;
  stage: OrderStage;
  heldFrom: Stage | null;
  holdReason: string | null;
  receivedOn: string;
  due: string;
  neededBy: string | null;
}

export interface PriorityPick<T extends PriorityInput> {
  order: T;
  rank: number;
  deadline: string;
  deadlineSource: "due" | "neededBy";
  slack: number;
  stepsLeft: number;
  why: string;
  nextAction: string;
}

const NEXT_ACTION: Record<Stage, string> = {
  RECEIVED: "Check the documents",
  DOCS_CHECKED: "Submit the application",
  SUBMITTED: "Chase the issuing authority",
  ISSUED: "Arrange delivery",
  DELIVERED: "Nothing to do",
};

function stepsLeft(o: PriorityInput): number {
  const at = o.stage === ON_HOLD ? (o.heldFrom ?? "RECEIVED") : o.stage;
  return STAGES.length - 1 - STAGES.indexOf(at);
}

function plural(n: number, word: string) {
  return `${n} working ${word}${n === 1 ? "" : "s"}`;
}

function explain(slack: number, deadline: string, source: "due" | "neededBy"): string {
  const what = source === "neededBy" ? "customer needs it by" : "due";
  if (slack < 0) return `${plural(-slack, "day")} past ${source === "neededBy" ? "the date the customer needs it" : "the due date"} (${formatDate(deadline)})`;
  if (slack === 0) return `${what} today (${formatDate(deadline)})`;
  return `${what} ${formatDate(deadline)}, ${plural(slack, "day")} left`;
}

export function rankForToday<T extends PriorityInput>(orders: T[], today: string): PriorityPick<T>[] {
  const scored = orders
    .filter((o) => o.stage !== "DELIVERED")
    .map((o) => {
      const useNeeded = o.neededBy !== null && o.neededBy < o.due;
      const deadline = useNeeded ? (o.neededBy as string) : o.due;
      const source: "due" | "neededBy" = useNeeded ? "neededBy" : "due";
      const slack = workingDaysBetween(today, deadline);
      const left = stepsLeft(o);
      const nextAction =
        o.stage === ON_HOLD
          ? o.holdReason
            ? `Unblock the hold: ${o.holdReason}`
            : "Find out why it's on hold (no reason recorded)"
          : NEXT_ACTION[o.stage];
      return {
        order: o,
        rank: 0,
        deadline,
        deadlineSource: source,
        slack,
        stepsLeft: left,
        why: `${explain(slack, deadline, source)}; ${left} step${left === 1 ? "" : "s"} to go`,
        nextAction,
      };
    });

  scored.sort(
    (a, b) =>
      a.slack - b.slack ||
      b.stepsLeft - a.stepsLeft ||
      a.order.receivedOn.localeCompare(b.order.receivedOn) ||
      a.order.reference.localeCompare(b.order.reference),
  );
  scored.forEach((s, i) => (s.rank = i + 1));
  return scored;
}
