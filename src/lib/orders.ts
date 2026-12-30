import type { Order, OrderEvent } from "@prisma/client";
import { appNow, getToday } from "./config";
import { prisma } from "./db";
import { toCustomerView, type CustomerView } from "./domain/customer";
import { rankForToday } from "./domain/priority";
import { dueDate, timeliness, workingDaysToDue, type Timeliness } from "./domain/sla";
import { applyAction, availableActions, type Action, type ActionType } from "./domain/transitions";
import { isOrderStage, isService, isStage, SERVICES, type OrderStage, type Service, type Stage } from "./domain/types";
import { ConflictError, NotFoundError } from "./errors";
import { duplicateKey, normalizeEmail, normalizeReference } from "./import";

/** Service layer: the only code that reads or writes orders. */

export type OrderFlag =
  | { kind: "POSSIBLE_DUPLICATE"; of: string[] }
  | { kind: "HOLD_REASON_MISSING" }
  | { kind: "NEEDED_BEFORE_DUE"; neededBy: string };

export interface OrderView {
  reference: string;
  customerName: string;
  email: string;
  service: Service;
  serviceLabel: string;
  receivedOn: string;
  stage: OrderStage;
  stageSince: string;
  neededBy: string | null;
  heldFrom: Stage | null;
  holdReason: string | null;
  version: number;
  due: string;
  timeliness: Timeliness;
  /** Working days until due; negative = overdue. */
  daysToDue: number;
  flags: OrderFlag[];
  actions: ActionType[];
}

export type ListFilter = "late" | "at_risk" | "attention";

function toDomain(o: Order) {
  if (!isService(o.service)) throw new Error(`Order ${o.reference} has unknown service ${o.service}`);
  if (!isOrderStage(o.stage)) throw new Error(`Order ${o.reference} has unknown stage ${o.stage}`);
  return {
    ...o,
    service: o.service,
    stage: o.stage,
    heldFrom: isStage(o.heldFrom) ? o.heldFrom : null,
  };
}

function buildViews(rows: Order[], today: string, all: Order[] = rows): OrderView[] {
  const dupes = new Map<string, string[]>();
  for (const o of all) {
    const k = duplicateKey(o);
    dupes.set(k, [...(dupes.get(k) ?? []), o.reference]);
  }

  return rows.map((raw) => {
    const o = toDomain(raw);
    const due = dueDate(o.service, o.receivedOn);
    const flags: OrderFlag[] = [];
    const others = (dupes.get(duplicateKey(o)) ?? []).filter((r) => r !== o.reference);
    if (others.length) flags.push({ kind: "POSSIBLE_DUPLICATE", of: others });
    if (o.stage === "ON_HOLD" && !o.holdReason) flags.push({ kind: "HOLD_REASON_MISSING" });
    if (o.neededBy && o.neededBy < due && o.stage !== "DELIVERED") {
      flags.push({ kind: "NEEDED_BEFORE_DUE", neededBy: o.neededBy });
    }
    return {
      reference: o.reference,
      customerName: o.customerName,
      email: o.email,
      service: o.service,
      serviceLabel: SERVICES[o.service].label,
      receivedOn: o.receivedOn,
      stage: o.stage,
      stageSince: o.stageSince,
      neededBy: o.neededBy,
      heldFrom: o.heldFrom,
      holdReason: o.holdReason,
      version: o.version,
      due,
      timeliness: timeliness(o.stage, due, today),
      daysToDue: workingDaysToDue(due, today),
      flags,
      actions: availableActions(o),
    };
  });
}

const TIMELINESS_ORDER: Record<Timeliness, number> = { LATE: 0, AT_RISK: 1, ON_TRACK: 2, DELIVERED: 3 };

export async function listOrders(
  opts: { stage?: OrderStage; filter?: ListFilter } = {},
  today = getToday(),
): Promise<OrderView[]> {
  const all = await prisma.order.findMany();
  let views = buildViews(all, today);
  if (opts.stage) views = views.filter((v) => v.stage === opts.stage);
  if (opts.filter === "late") views = views.filter((v) => v.timeliness === "LATE");
  if (opts.filter === "at_risk") views = views.filter((v) => v.timeliness === "AT_RISK");
  if (opts.filter === "attention") {
    views = views.filter((v) => v.timeliness === "LATE" || v.timeliness === "AT_RISK");
  }
  // Most urgent first; delivered at the bottom.
  return views.sort(
    (a, b) =>
      TIMELINESS_ORDER[a.timeliness] - TIMELINESS_ORDER[b.timeliness] ||
      a.due.localeCompare(b.due) ||
      a.reference.localeCompare(b.reference),
  );
}

export interface OrderDetail {
  order: OrderView;
  history: Pick<OrderEvent, "id" | "at" | "actor" | "action" | "fromStage" | "toStage" | "detail">[];
}

export async function getOrder(reference: string, today = getToday()): Promise<OrderDetail> {
  const ref = normalizeReference(reference);
  const row = await prisma.order.findUnique({
    where: { reference: ref },
    include: { events: { orderBy: [{ at: "desc" }, { id: "desc" }] } },
  });
  if (!row) throw new NotFoundError(`No order ${ref}`);
  const all = await prisma.order.findMany();
  const [order] = buildViews([row], today, all);
  return {
    order,
    history: row.events.map(({ id, at, actor, action, fromStage, toStage, detail }) => ({
      id,
      at,
      actor,
      action,
      fromStage,
      toStage,
      detail,
    })),
  };
}

export interface ActionInput {
  action: Action;
  actor: string;
  /** The version the caller saw. If the order changed since, we refuse. */
  expectedVersion?: number;
}

export async function performAction(
  reference: string,
  input: ActionInput,
  today = getToday(),
  now = appNow(),
): Promise<OrderDetail> {
  const ref = normalizeReference(reference);
  const actor = input.actor.trim();

  await prisma.$transaction(async (tx) => {
    const raw = await tx.order.findUnique({ where: { reference: ref } });
    if (!raw) throw new NotFoundError(`No order ${ref}`);
    if (input.expectedVersion !== undefined && input.expectedVersion !== raw.version) {
      throw new ConflictError();
    }
    const order = toDomain(raw);

    // All rule checks happen here; throws RuleError if the move isn't allowed.
    const result = applyAction(order, input.action);

    // Conditional update = optimistic lock: only succeeds if nobody else
    // changed the row between our read and this write.
    const { count } = await tx.order.updateMany({
      where: { id: raw.id, version: raw.version },
      data: {
        stage: result.next.stage,
        heldFrom: result.next.heldFrom,
        holdReason: result.next.holdReason,
        stageSince: result.stageChanged ? today : raw.stageSince,
        version: { increment: 1 },
      },
    });
    if (count === 0) throw new ConflictError();

    await tx.orderEvent.create({
      data: {
        orderId: raw.id,
        at: now,
        actor,
        action: result.event.kind,
        fromStage: result.event.fromStage,
        toStage: result.event.toStage,
        detail: result.event.detail,
      },
    });
  });

  return getOrder(ref, today);
}

/**
 * Customer lookup. Reference and email must both match. Any failure gives
 * the same answer, so the page can't be used to discover which references
 * exist or whose email is on an order.
 */
export const CUSTOMER_NOT_FOUND =
  "We couldn't find an order with that reference and email address. Please check both and try again.";

export async function lookupForCustomer(
  reference: string,
  email: string,
  today = getToday(),
): Promise<CustomerView> {
  const ref = normalizeReference(reference);
  const mail = normalizeEmail(email);
  const raw = await prisma.order.findUnique({ where: { reference: ref } });
  if (!raw || normalizeEmail(raw.email) !== mail) throw new NotFoundError(CUSTOMER_NOT_FOUND);
  const o = toDomain(raw);
  return toCustomerView(o, dueDate(o.service, o.receivedOn), today);
}

export async function prioritiesForToday(today = getToday()) {
  const views = await listOrders({}, today);
  return rankForToday(views, today);
}
