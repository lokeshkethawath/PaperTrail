import { RuleError } from "../errors";
import { ON_HOLD, STAGES, STAGE_LABELS, type OrderStage, type Stage, type StageState } from "./types";

/**
 * Every rule about how an order may move lives here, as a pure function.
 * The API calls this before writing anything, so the rules hold no matter
 * who calls the API (the UI, curl, a script).
 */

export const MAX_REASON_LENGTH = 500;

export type Action =
  | { type: "ADVANCE" }
  | { type: "HOLD"; reason: string }
  | { type: "RESUME" }
  | { type: "UPDATE_HOLD_REASON"; reason: string };

export type ActionType = Action["type"];

export type EventKind = "ADVANCED" | "HELD" | "RESUMED" | "HOLD_REASON_UPDATED";

export interface TransitionResult {
  next: StageState;
  event: {
    kind: EventKind;
    fromStage: OrderStage;
    toStage: OrderStage;
    detail: string | null;
  };
  /** True when the order entered a different stage (so stageSince resets). */
  stageChanged: boolean;
}

export function nextStage(stage: Stage): Stage | null {
  const i = STAGES.indexOf(stage);
  return i >= 0 && i < STAGES.length - 1 ? STAGES[i + 1] : null;
}

/** The stage an order is "really" at: for on-hold orders, the stage it left. */
export function workingStage(state: StageState): Stage | null {
  return state.stage === ON_HOLD ? state.heldFrom : state.stage;
}

function cleanReason(reason: unknown): string {
  const text = typeof reason === "string" ? reason.trim().replace(/\s+/g, " ") : "";
  if (!text) throw new RuleError("A reason is required to put an order on hold.", "REASON_REQUIRED");
  if (text.length > MAX_REASON_LENGTH) {
    throw new RuleError(`The reason must be ${MAX_REASON_LENGTH} characters or fewer.`, "REASON_TOO_LONG");
  }
  return text;
}

export function applyAction(state: StageState, action: Action): TransitionResult {
  switch (action.type) {
    case "ADVANCE": {
      if (state.stage === ON_HOLD) {
        throw new RuleError("This order is on hold. Take it off hold before moving it on.", "ON_HOLD");
      }
      const to = nextStage(state.stage);
      if (!to) throw new RuleError("This order is already delivered.", "ALREADY_DELIVERED");
      return {
        next: { stage: to, heldFrom: null, holdReason: null },
        event: { kind: "ADVANCED", fromStage: state.stage, toStage: to, detail: null },
        stageChanged: true,
      };
    }

    case "HOLD": {
      if (state.stage === ON_HOLD) throw new RuleError("This order is already on hold.", "ALREADY_ON_HOLD");
      if (state.stage === "DELIVERED") {
        throw new RuleError("A delivered order can't be put on hold.", "ALREADY_DELIVERED");
      }
      const reason = cleanReason(action.reason);
      return {
        next: { stage: ON_HOLD, heldFrom: state.stage, holdReason: reason },
        event: { kind: "HELD", fromStage: state.stage, toStage: ON_HOLD, detail: reason },
        stageChanged: true,
      };
    }

    case "RESUME": {
      if (state.stage !== ON_HOLD) throw new RuleError("This order isn't on hold.", "NOT_ON_HOLD");
      if (!state.heldFrom || state.heldFrom === "DELIVERED") {
        // Shouldn't happen with data written by this app; guards bad imports.
        throw new RuleError(
          "We don't know which stage this order was held from, so it can't be resumed automatically.",
          "UNKNOWN_HELD_FROM",
        );
      }
      return {
        next: { stage: state.heldFrom, heldFrom: null, holdReason: null },
        event: {
          kind: "RESUMED",
          fromStage: ON_HOLD,
          toStage: state.heldFrom,
          detail: state.holdReason ? `Hold was: ${state.holdReason}` : null,
        },
        stageChanged: true,
      };
    }

    case "UPDATE_HOLD_REASON": {
      if (state.stage !== ON_HOLD) throw new RuleError("This order isn't on hold.", "NOT_ON_HOLD");
      const reason = cleanReason(action.reason);
      const before = state.holdReason ?? "(none recorded)";
      return {
        next: { ...state, holdReason: reason },
        event: {
          kind: "HOLD_REASON_UPDATED",
          fromStage: ON_HOLD,
          toStage: ON_HOLD,
          detail: `${before} → ${reason}`,
        },
        stageChanged: false,
      };
    }

    default: {
      const unknown: never = action;
      throw new RuleError(`Unknown action ${JSON.stringify(unknown)}`, "UNKNOWN_ACTION");
    }
  }
}

/** Which actions the UI should offer. Mirrors applyAction's checks. */
export function availableActions(state: StageState): ActionType[] {
  if (state.stage === "DELIVERED") return [];
  if (state.stage === ON_HOLD) return ["RESUME", "UPDATE_HOLD_REASON"];
  return ["ADVANCE", "HOLD"];
}

export function describeAdvance(state: StageState): string | null {
  if (state.stage === ON_HOLD) return null;
  const to = nextStage(state.stage);
  return to ? `Move to “${STAGE_LABELS[to]}”` : null;
}
