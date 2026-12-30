import { z } from "zod";
import { isIsoDate } from "./domain/dates";
import { dueDate } from "./domain/sla";
import { isOrderStage, isService, isStage, type OrderStage, type Service, type Stage } from "./domain/types";
import { isWorkingDay } from "./domain/dates";

/**
 * Turns the raw orders.json rows into clean rows for the database.
 *
 * Rule of thumb: fix what is obviously formatting (whitespace, letter case),
 * refuse what would make the data meaningless (unknown service, bad date),
 * and flag (but keep) what needs a human decision (possible duplicates,
 * a hold with no reason). Every fix and flag comes back as a warning so the
 * seed script can print it.
 */

export interface CleanOrder {
  reference: string;
  customerName: string;
  email: string;
  service: Service;
  receivedOn: string;
  stage: OrderStage;
  stageSince: string;
  neededBy: string | null;
  heldFrom: Stage | null;
  holdReason: string | null;
}

const nullableText = z
  .string()
  .nullish()
  .transform((v) => (v && v.trim() ? v.trim() : null));

const isoDate = z
  .string()
  .transform((v) => v.trim())
  .refine(isIsoDate, { message: "must be a real date in YYYY-MM-DD form" });

const RawOrder = z.object({
  reference: z.string().trim().min(1),
  customerName: z.string().trim().min(1),
  email: z.string(),
  service: z.string().trim(),
  receivedOn: isoDate,
  stage: z.string().trim(),
  stageSince: isoDate,
  neededBy: isoDate.nullish().transform((v) => v ?? null),
  heldFrom: nullableText,
  holdReason: nullableText,
});

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** "pt-1001 " -> "PT-1001"; a bare "1001" is accepted too. */
export function normalizeReference(reference: string): string {
  const ref = reference.trim().toUpperCase().replace(/\s+/g, "");
  return /^\d+$/.test(ref) ? `PT-${ref}` : ref;
}

export function duplicateKey(o: { email: string; service: string; receivedOn: string }): string {
  return `${normalizeEmail(o.email)}|${o.service}|${o.receivedOn}`;
}

export function cleanOrders(raw: unknown): { orders: CleanOrder[]; warnings: string[] } {
  if (!Array.isArray(raw)) throw new Error("orders.json must contain a JSON array");

  const orders: CleanOrder[] = [];
  const warnings: string[] = [];
  const seenRefs = new Set<string>();

  raw.forEach((row, index) => {
    const parsed = RawOrder.safeParse(row);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      throw new Error(`Row ${index + 1} is invalid: ${issues}`);
    }
    const r = parsed.data;
    const ref = normalizeReference(r.reference);
    const warn = (msg: string) => warnings.push(`${ref}: ${msg}`);

    if (seenRefs.has(ref)) throw new Error(`Reference ${ref} appears twice`);
    seenRefs.add(ref);

    if (!isService(r.service)) throw new Error(`${ref}: unknown service "${r.service}"`);
    if (!isOrderStage(r.stage)) throw new Error(`${ref}: unknown stage "${r.stage}"`);

    const email = normalizeEmail(r.email);
    if (email !== r.email) warn(`email cleaned from ${JSON.stringify(r.email)} to "${email}"`);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) warn(`email "${email}" doesn't look valid`);

    let heldFrom: Stage | null = null;
    let holdReason = r.holdReason;

    if (r.stage === "ON_HOLD") {
      if (!isStage(r.heldFrom) || r.heldFrom === "DELIVERED") {
        throw new Error(`${ref}: on hold but heldFrom is "${r.heldFrom}", so we can't know where to return it`);
      }
      heldFrom = r.heldFrom;
      if (!holdReason) {
        warn("on hold with no reason; imported as-is and flagged so the team adds one");
      }
    } else if (r.heldFrom || r.holdReason) {
      warn(`not on hold, so heldFrom/holdReason were dropped`);
      holdReason = null;
    }

    if (!isWorkingDay(r.receivedOn)) {
      warn(`received on a weekend (${r.receivedOn}); the clock starts on the next working day`);
    }
    if (r.stageSince < r.receivedOn) warn("stageSince is before receivedOn");

    const due = dueDate(r.service, r.receivedOn);
    if (r.neededBy && r.neededBy < due) {
      warn(`customer needs it by ${r.neededBy}, before our target date ${due}`);
    }

    orders.push({
      reference: ref,
      customerName: r.customerName,
      email,
      service: r.service,
      receivedOn: r.receivedOn,
      stage: r.stage,
      stageSince: r.stageSince,
      neededBy: r.neededBy,
      heldFrom,
      holdReason: r.stage === "ON_HOLD" ? holdReason : null,
    });
  });

  const byKey = new Map<string, string[]>();
  for (const o of orders) {
    const list = byKey.get(duplicateKey(o)) ?? [];
    list.push(o.reference);
    byKey.set(duplicateKey(o), list);
  }
  for (const refs of byKey.values()) {
    if (refs.length > 1) {
      warnings.push(
        `${refs.join(", ")}: same email, service and received date; possible duplicate. Both kept and flagged; the team decides`,
      );
    }
  }

  return { orders, warnings };
}
