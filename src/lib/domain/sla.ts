import { addWorkingDays, workingDaysBetween } from "./dates";
import { SERVICES, type OrderStage, type Service } from "./types";

/** How many working days ahead still counts as "at risk" (today + next 2). */
export const AT_RISK_WINDOW_WORKING_DAYS = 2;

export type Timeliness = "LATE" | "AT_RISK" | "ON_TRACK" | "DELIVERED";

/** Due date = receivedOn + the service's target in working days. */
export function dueDate(service: Service, receivedOn: string): string {
  return addWorkingDays(receivedOn, SERVICES[service].targetWorkingDays);
}

/**
 * - LATE:     the due date has passed and the order isn't delivered.
 * - AT_RISK:  due today or within the next 2 working days.
 * - ON_TRACK: everything else that is still open.
 *
 * On-hold orders are judged exactly like any other open order: a hold does
 * not stop the clock (see README, "Choices where the rules were unclear").
 */
export function timeliness(stage: OrderStage, due: string, today: string): Timeliness {
  if (stage === "DELIVERED") return "DELIVERED";
  if (due < today) return "LATE";
  if (due <= addWorkingDays(today, AT_RISK_WINDOW_WORKING_DAYS)) return "AT_RISK";
  return "ON_TRACK";
}

/** Working days until the due date; negative = working days overdue. */
export function workingDaysToDue(due: string, today: string): number {
  return workingDaysBetween(today, due);
}
