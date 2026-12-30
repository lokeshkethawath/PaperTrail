/**
 * Integration tests: the real service layer against a real (test) SQLite
 * database. These prove the server rejects bad moves no matter who calls it,
 * and that every accepted change is written to the history.
 */
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { seed } from "@/lib/seed";
import { prisma } from "@/lib/db";
import { ConflictError, NotFoundError, RuleError } from "@/lib/errors";
import { CUSTOMER_NOT_FOUND, getOrder, listOrders, lookupForCustomer, performAction, prioritiesForToday } from "@/lib/orders";

const TODAY = "2027-01-11";

beforeEach(async () => {
  await seed(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("order list", () => {
  it("flags late and at-risk orders as of Monday 11 January 2027", async () => {
    const late = (await listOrders({ filter: "late" }, TODAY)).map((o) => o.reference).sort();
    const atRisk = (await listOrders({ filter: "at_risk" }, TODAY)).map((o) => o.reference).sort();
    expect(late).toEqual(["PT-1001", "PT-1009", "PT-1010", "PT-1012"]);
    expect(atRisk).toEqual(["PT-1002", "PT-1003", "PT-1007", "PT-1008"]);
  });

  it("filters by stage", async () => {
    const held = await listOrders({ stage: "ON_HOLD" }, TODAY);
    expect(held.map((o) => o.reference).sort()).toEqual(["PT-1004", "PT-1009"]);
  });

  it("marks data problems for the team", async () => {
    const all = await listOrders({}, TODAY);
    const flags = (ref: string) => all.find((o) => o.reference === ref)!.flags.map((f) => f.kind);
    expect(flags("PT-1007")).toContain("POSSIBLE_DUPLICATE");
    expect(flags("PT-1009")).toContain("HOLD_REASON_MISSING");
    expect(flags("PT-1011")).toContain("NEEDED_BEFORE_DUE");
  });
});

describe("changing an order", () => {
  it("moves to the next stage, resets stageSince and records who did it", async () => {
    const { order, history } = await performAction("PT-1003", { action: { type: "ADVANCE" }, actor: "  Riya " }, TODAY);
    expect(order.stage).toBe("DOCS_CHECKED");
    expect(order.stageSince).toBe(TODAY);
    expect(history[0]).toMatchObject({ actor: "Riya", action: "ADVANCED", fromStage: "RECEIVED", toStage: "DOCS_CHECKED" });
  });

  it("rejects a broken rule and changes nothing", async () => {
    await expect(
      performAction("PT-1005", { action: { type: "ADVANCE" }, actor: "Riya" }, TODAY),
    ).rejects.toBeInstanceOf(RuleError);
    await expect(
      performAction("PT-1001", { action: { type: "HOLD", reason: "  " }, actor: "Riya" }, TODAY),
    ).rejects.toBeInstanceOf(RuleError);

    const { order, history } = await getOrder("PT-1001", TODAY);
    expect(order.stage).toBe("SUBMITTED");
    expect(history.map((h) => h.action)).toEqual(["IMPORTED"]);
  });

  it("hold then resume returns the order to the stage it left", async () => {
    await performAction("PT-1010", { action: { type: "HOLD", reason: "Courier delayed" }, actor: "Riya" }, TODAY);
    const held = await getOrder("PT-1010", TODAY);
    expect(held.order).toMatchObject({ stage: "ON_HOLD", heldFrom: "ISSUED", holdReason: "Courier delayed" });

    const { order, history } = await performAction("PT-1010", { action: { type: "RESUME" }, actor: "Sam" }, TODAY);
    expect(order).toMatchObject({ stage: "ISSUED", heldFrom: null, holdReason: null });
    expect(history.map((h) => h.action)).toEqual(["RESUMED", "HELD", "IMPORTED"]);
  });

  it("refuses a change made from a stale screen", async () => {
    const { order } = await getOrder("PT-1002", TODAY);
    await performAction("PT-1002", { action: { type: "ADVANCE" }, actor: "A", expectedVersion: order.version }, TODAY);
    // Second person still has the old version on screen and clicks "next stage" too.
    await expect(
      performAction("PT-1002", { action: { type: "ADVANCE" }, actor: "B", expectedVersion: order.version }, TODAY),
    ).rejects.toBeInstanceOf(ConflictError);
    expect((await getOrder("PT-1002", TODAY)).order.stage).toBe("SUBMITTED");
  });

  it("returns 404 for an unknown order", async () => {
    await expect(
      performAction("PT-9999", { action: { type: "ADVANCE" }, actor: "A" }, TODAY),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("customer lookup", () => {
  it("needs the right email, ignoring case and spaces", async () => {
    const view = await lookupForCustomer("pt-1003", "  MEI.TANAKA@example.com ", TODAY);
    expect(view.reference).toBe("PT-1003");
  });

  it("gives the same answer for a wrong email and an unknown reference", async () => {
    await expect(lookupForCustomer("PT-1003", "someone@else.com", TODAY)).rejects.toThrow(CUSTOMER_NOT_FOUND);
    await expect(lookupForCustomer("PT-9999", "mei.tanaka@example.com", TODAY)).rejects.toThrow(CUSTOMER_NOT_FOUND);
  });
});

describe("today's priorities on the sample data", () => {
  it("starts with the most overdue order", async () => {
    const picks = await prioritiesForToday(TODAY);
    expect(picks).toHaveLength(11); // 12 orders minus the delivered one
    expect(picks[0].order.reference).toBe("PT-1009"); // due 6 Jan, still on hold with no reason
  });
});
