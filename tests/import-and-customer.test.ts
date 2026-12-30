import { describe, expect, it } from "vitest";
import sample from "../data/orders.json";
import { toCustomerView } from "@/lib/domain/customer";
import { cleanOrders, normalizeReference } from "@/lib/import";

describe("importing the sample data", () => {
  const { orders, warnings } = cleanOrders(sample);
  const byRef = Object.fromEntries(orders.map((o) => [o.reference, o]));

  it("loads all 12 orders", () => {
    expect(orders).toHaveLength(12);
  });

  it("trims and lower-cases emails", () => {
    expect(byRef["PT-1003"].email).toBe("mei.tanaka@example.com");
  });

  it("keeps both possible duplicates but warns about them", () => {
    expect(byRef["PT-1007"]).toBeDefined();
    expect(byRef["PT-1008"]).toBeDefined();
    expect(warnings.some((w) => w.includes("PT-1007, PT-1008") && w.includes("duplicate"))).toBe(true);
  });

  it("keeps an on-hold order with no reason, and warns", () => {
    expect(byRef["PT-1009"]).toMatchObject({ stage: "ON_HOLD", heldFrom: "DOCS_CHECKED", holdReason: null });
    expect(warnings.some((w) => w.startsWith("PT-1009") && w.includes("no reason"))).toBe(true);
  });

  it("refuses rows that would be meaningless", () => {
    const bad = { ...sample[0], service: "VISA" };
    expect(() => cleanOrders([bad])).toThrow(/unknown service/);
    const noHeldFrom = { ...sample[3], heldFrom: null };
    expect(() => cleanOrders([noHeldFrom])).toThrow(/heldFrom/);
  });
});

describe("references typed by customers", () => {
  it("accepts any case, spaces, or just the number", () => {
    expect(normalizeReference(" pt-1001 ")).toBe("PT-1001");
    expect(normalizeReference("1001")).toBe("PT-1001");
  });
});

describe("what customers see", () => {
  const base = {
    reference: "PT-1004",
    customerName: "Lucas Pereira",
    service: "POLICE_CERT" as const,
  };

  it("does not reveal the internal hold reason", () => {
    const view = toCustomerView({ ...base, stage: "ON_HOLD", heldFrom: "RECEIVED" }, "2027-01-18", "2027-01-11");
    expect(view.paused).toBe(true);
    expect(JSON.stringify(view)).not.toContain("Passport");
    expect(view.expectedBy).toBeNull();
  });

  it("shows a target date only while we're on track, never a date already missed", () => {
    const onTrack = toCustomerView({ ...base, stage: "SUBMITTED", heldFrom: null }, "2027-01-15", "2027-01-11");
    expect(onTrack.expectedBy).toBe("15 January 2027");
    const late = toCustomerView({ ...base, stage: "SUBMITTED", heldFrom: null }, "2027-01-07", "2027-01-11");
    expect(late.expectedBy).toBeNull();
    expect(late.message).toMatch(/longer than we planned/);
  });

  it("marks the steps done / current / upcoming", () => {
    const v = toCustomerView({ ...base, stage: "SUBMITTED", heldFrom: null }, "2027-01-15", "2027-01-11");
    expect(v.steps.map((s) => s.state)).toEqual(["done", "done", "current", "upcoming", "upcoming"]);
  });
});
