/** The five working stages, in the only order an order may move through them. */
export const STAGES = [
  "RECEIVED",
  "DOCS_CHECKED",
  "SUBMITTED",
  "ISSUED",
  "DELIVERED",
] as const;

export type Stage = (typeof STAGES)[number];
export const ON_HOLD = "ON_HOLD" as const;
export type OrderStage = Stage | typeof ON_HOLD;

export const ALL_STAGES: readonly OrderStage[] = [...STAGES, ON_HOLD];

export const STAGE_LABELS: Record<OrderStage, string> = {
  RECEIVED: "Received",
  DOCS_CHECKED: "Documents checked",
  SUBMITTED: "Submitted",
  ISSUED: "Issued",
  DELIVERED: "Delivered",
  ON_HOLD: "On hold",
};

export const SERVICES = {
  POLICE_CERT: { label: "Police certificate", targetWorkingDays: 10 },
  APOSTILLE: { label: "Apostille", targetWorkingDays: 7 },
  FINGERPRINT: { label: "Fingerprinting", targetWorkingDays: 3 },
} as const;

export type Service = keyof typeof SERVICES;

export function isStage(value: unknown): value is Stage {
  return typeof value === "string" && (STAGES as readonly string[]).includes(value);
}

export function isOrderStage(value: unknown): value is OrderStage {
  return isStage(value) || value === ON_HOLD;
}

export function isService(value: unknown): value is Service {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(SERVICES, value);
}

/** The order's lifecycle state: everything the transition rules look at. */
export interface StageState {
  stage: OrderStage;
  /** Only set while on hold: the stage the order will return to. */
  heldFrom: Stage | null;
  holdReason: string | null;
}
