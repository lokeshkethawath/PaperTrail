import { describe, expect, it } from "vitest";
import { addWorkingDays, isIsoDate, workingDaysBetween } from "@/lib/domain/dates";
import { dueDate, timeliness } from "@/lib/domain/sla";

const TODAY = "2027-01-11"; // Monday

describe("working days", () => {
  it("day 1 is the first working day after receipt", () => {
    expect(addWorkingDays("2027-01-07", 1)).toBe("2027-01-08"); // Thu -> Fri
    expect(addWorkingDays("2027-01-08", 1)).toBe("2027-01-11"); // Fri -> Mon
  });

  it("an order received at the weekend starts counting on Monday", () => {
    expect(addWorkingDays("2027-01-02", 1)).toBe("2027-01-04"); // Sat -> Mon
    expect(addWorkingDays("2027-01-03", 1)).toBe("2027-01-04"); // Sun -> Mon
  });

  it("ignores public holidays (25 Dec and 1 Jan count as working days)", () => {
    expect(addWorkingDays("2026-12-24", 1)).toBe("2026-12-25");
    expect(addWorkingDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("counts working days between dates, negative when in the past", () => {
    expect(workingDaysBetween(TODAY, TODAY)).toBe(0);
    expect(workingDaysBetween(TODAY, "2027-01-13")).toBe(2);
    expect(workingDaysBetween(TODAY, "2027-01-08")).toBe(-1); // last Friday
    expect(workingDaysBetween("2027-01-08", "2027-01-11")).toBe(1); // over a weekend
  });

  it("rejects impossible dates", () => {
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(isIsoDate("2027-1-5")).toBe(false);
    expect(isIsoDate("2027-01-05")).toBe(true);
  });
});

describe("due dates for the sample data", () => {
  it.each([
    ["PT-1001", "POLICE_CERT", "2026-12-24", "2027-01-07"],
    ["PT-1002", "APOSTILLE", "2026-12-31", "2027-01-11"],
    ["PT-1003", "FINGERPRINT", "2027-01-07", "2027-01-12"],
    ["PT-1006", "POLICE_CERT", "2027-01-02", "2027-01-15"],
    ["PT-1010", "APOSTILLE", "2026-12-30", "2027-01-08"],
    ["PT-1011", "POLICE_CERT", "2027-01-08", "2027-01-22"],
  ] as const)("%s (%s received %s) is due %s", (_ref, service, received, due) => {
    expect(dueDate(service, received)).toBe(due);
  });
});

describe("late / at risk", () => {
  it("due yesterday and not delivered = late", () => {
    expect(timeliness("ISSUED", "2027-01-08", TODAY)).toBe("LATE");
  });
  it("due today = at risk, not late", () => {
    expect(timeliness("DOCS_CHECKED", TODAY, TODAY)).toBe("AT_RISK");
  });
  it("due in exactly 2 working days = at risk; 3 = on track", () => {
    expect(timeliness("RECEIVED", "2027-01-13", TODAY)).toBe("AT_RISK");
    expect(timeliness("RECEIVED", "2027-01-14", TODAY)).toBe("ON_TRACK");
  });
  it("the at-risk window skips weekends (Thu -> next Mon)", () => {
    expect(timeliness("RECEIVED", "2027-01-18", "2027-01-14")).toBe("AT_RISK");
    expect(timeliness("RECEIVED", "2027-01-19", "2027-01-14")).toBe("ON_TRACK");
  });
  it("a delivered order is never late, even if delivered after its due date", () => {
    expect(timeliness("DELIVERED", "2026-12-30", TODAY)).toBe("DELIVERED");
  });
  it("on-hold orders still go late (a hold doesn't stop the clock)", () => {
    expect(timeliness("ON_HOLD", "2027-01-06", TODAY)).toBe("LATE");
  });
});
