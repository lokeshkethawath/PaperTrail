import { describe, expect, it } from "vitest";
import { rankForToday, type PriorityInput } from "@/lib/domain/priority";

const TODAY = "2027-01-11";

function order(reference: string, over: Partial<PriorityInput> = {}): PriorityInput {
  return {
    reference,
    stage: "RECEIVED",
    heldFrom: null,
    holdReason: null,
    receivedOn: "2027-01-04",
    due: "2027-01-20",
    neededBy: null,
    ...over,
  };
}

describe("picking today's orders", () => {
  it("leaves out delivered orders", () => {
    const picks = rankForToday([order("A", { stage: "DELIVERED" }), order("B")], TODAY);
    expect(picks.map((p) => p.order.reference)).toEqual(["B"]);
  });

  it("puts the closest deadline first, overdue before due today", () => {
    const picks = rankForToday(
      [order("LATER", { due: "2027-01-20" }), order("TODAY", { due: TODAY }), order("OVERDUE", { due: "2027-01-07" })],
      TODAY,
    );
    expect(picks.map((p) => p.order.reference)).toEqual(["OVERDUE", "TODAY", "LATER"]);
  });

  it("uses the customer's neededBy when it is earlier than our due date", () => {
    const picks = rankForToday(
      [order("DUE_SOON", { due: "2027-01-13" }), order("NEEDED_SOONER", { due: "2027-01-22", neededBy: "2027-01-12" })],
      TODAY,
    );
    expect(picks[0].order.reference).toBe("NEEDED_SOONER");
    expect(picks[0].deadlineSource).toBe("neededBy");
  });

  it("breaks ties by how many steps are left", () => {
    const picks = rankForToday(
      [order("ALMOST_DONE", { stage: "ISSUED" }), order("JUST_STARTED", { stage: "RECEIVED" })],
      TODAY,
    );
    expect(picks.map((p) => p.order.reference)).toEqual(["JUST_STARTED", "ALMOST_DONE"]);
  });

  it("counts an on-hold order's steps from the stage it left, and says what to unblock", () => {
    const [p] = rankForToday([order("H", { stage: "ON_HOLD", heldFrom: "ISSUED", holdReason: "Courier strike" })], TODAY);
    expect(p.stepsLeft).toBe(1);
    expect(p.nextAction).toContain("Courier strike");
  });
});
