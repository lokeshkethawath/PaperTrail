import { describe, expect, it } from "vitest";
import { applyAction, availableActions } from "@/lib/domain/transitions";
import type { StageState } from "@/lib/domain/types";
import { RuleError } from "@/lib/errors";

const at = (stage: StageState["stage"], heldFrom: StageState["heldFrom"] = null, holdReason: string | null = null) => ({
  stage,
  heldFrom,
  holdReason,
});

function code(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof RuleError) return e.code;
    throw e;
  }
  throw new Error("expected a RuleError");
}

describe("moving an order on", () => {
  it("goes one stage at a time through all five stages", () => {
    let state: StageState = at("RECEIVED");
    const seen = [state.stage];
    while (state.stage !== "DELIVERED") {
      state = applyAction(state, { type: "ADVANCE" }).next;
      seen.push(state.stage);
    }
    expect(seen).toEqual(["RECEIVED", "DOCS_CHECKED", "SUBMITTED", "ISSUED", "DELIVERED"]);
  });

  it("can't move past delivered", () => {
    expect(code(() => applyAction(at("DELIVERED"), { type: "ADVANCE" }))).toBe("ALREADY_DELIVERED");
  });

  it("can't move an on-hold order on without resuming it first", () => {
    expect(code(() => applyAction(at("ON_HOLD", "SUBMITTED", "x"), { type: "ADVANCE" }))).toBe("ON_HOLD");
  });
});

describe("holds", () => {
  it("can be put on hold from any stage except delivered, and remembers the stage", () => {
    for (const stage of ["RECEIVED", "DOCS_CHECKED", "SUBMITTED", "ISSUED"] as const) {
      const r = applyAction(at(stage), { type: "HOLD", reason: "Waiting for customer" });
      expect(r.next).toEqual({ stage: "ON_HOLD", heldFrom: stage, holdReason: "Waiting for customer" });
    }
    expect(code(() => applyAction(at("DELIVERED"), { type: "HOLD", reason: "x" }))).toBe("ALREADY_DELIVERED");
  });

  it("requires a real reason (blank or whitespace is rejected)", () => {
    expect(code(() => applyAction(at("RECEIVED"), { type: "HOLD", reason: "" }))).toBe("REASON_REQUIRED");
    expect(code(() => applyAction(at("RECEIVED"), { type: "HOLD", reason: "   \n " }))).toBe("REASON_REQUIRED");
    expect(code(() => applyAction(at("RECEIVED"), { type: "HOLD", reason: "x".repeat(501) }))).toBe(
      "REASON_TOO_LONG",
    );
  });

  it("can't be held twice", () => {
    expect(code(() => applyAction(at("ON_HOLD", "RECEIVED", "a"), { type: "HOLD", reason: "b" }))).toBe(
      "ALREADY_ON_HOLD",
    );
  });

  it("returns to the stage it left when the hold ends", () => {
    const r = applyAction(at("ON_HOLD", "DOCS_CHECKED", "Waiting"), { type: "RESUME" });
    expect(r.next).toEqual({ stage: "DOCS_CHECKED", heldFrom: null, holdReason: null });
  });

  it("can't resume an order that isn't on hold", () => {
    expect(code(() => applyAction(at("SUBMITTED"), { type: "RESUME" }))).toBe("NOT_ON_HOLD");
  });

  it("lets the team add a reason to a hold imported without one", () => {
    const r = applyAction(at("ON_HOLD", "DOCS_CHECKED", null), { type: "UPDATE_HOLD_REASON", reason: "Missing form" });
    expect(r.next).toEqual({ stage: "ON_HOLD", heldFrom: "DOCS_CHECKED", holdReason: "Missing form" });
    expect(r.stageChanged).toBe(false);
  });

  it("offers only the actions the rules allow", () => {
    expect(availableActions(at("RECEIVED"))).toEqual(["ADVANCE", "HOLD"]);
    expect(availableActions(at("ON_HOLD", "RECEIVED", "x"))).toEqual(["RESUME", "UPDATE_HOLD_REASON"]);
    expect(availableActions(at("DELIVERED"))).toEqual([]);
  });
});
