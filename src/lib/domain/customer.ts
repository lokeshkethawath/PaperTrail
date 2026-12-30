import { formatDateLong } from "./dates";
import { timeliness } from "./sla";
import { ON_HOLD, SERVICES, STAGES, type OrderStage, type Service, type Stage } from "./types";

/**
 * What a customer is allowed to see about their order.
 *
 * Deliberately NOT included: the internal hold reason (it is written for
 * colleagues and may be blunt or mention third parties), staff names and the
 * change history, "late"/"at risk" labels, the customer's own full email
 * address, and anything about other orders.
 */
export interface CustomerView {
  reference: string;
  firstName: string;
  service: string;
  headline: string;
  message: string;
  /** Shown only when we can still stand behind it. */
  expectedBy: string | null;
  steps: { label: string; state: "done" | "current" | "upcoming" }[];
  paused: boolean;
}

const CUSTOMER_STEP_LABELS: Record<Stage, string> = {
  RECEIVED: "Order received",
  DOCS_CHECKED: "Documents checked",
  SUBMITTED: "Sent to the issuing authority",
  ISSUED: "Document issued",
  DELIVERED: "Delivered to you",
};

const STAGE_COPY: Record<Stage, { headline: string; message: string }> = {
  RECEIVED: {
    headline: "We've received your order",
    message: "Our team will check your documents next. We'll email you if we need anything from you.",
  },
  DOCS_CHECKED: {
    headline: "Your documents have been checked",
    message: "Everything is in order. We're preparing your application to send to the issuing authority.",
  },
  SUBMITTED: {
    headline: "Your application is with the issuing authority",
    message: "This is usually the longest step. We're following it up and will let you know as soon as it's issued.",
  },
  ISSUED: {
    headline: "Your document has been issued",
    message: "We're arranging delivery to you now.",
  },
  DELIVERED: {
    headline: "Your document has been delivered",
    message: "Your order is complete. If anything is wrong with your document, reply to your order confirmation email.",
  },
};

export function toCustomerView(
  order: {
    reference: string;
    customerName: string;
    service: Service;
    stage: OrderStage;
    heldFrom: Stage | null;
  },
  due: string,
  today: string,
): CustomerView {
  const paused = order.stage === ON_HOLD;
  const current: Stage = paused ? (order.heldFrom ?? "RECEIVED") : (order.stage as Stage);
  const currentIndex = STAGES.indexOf(current);

  const steps = STAGES.map((s, i) => ({
    label: CUSTOMER_STEP_LABELS[s],
    state:
      i < currentIndex || current === "DELIVERED"
        ? ("done" as const)
        : i === currentIndex
          ? ("current" as const)
          : ("upcoming" as const),
  }));

  let { headline, message } = STAGE_COPY[current];
  let expectedBy: string | null = null;

  if (paused) {
    headline = "Your order is paused";
    message =
      "We need to sort something out before we can continue. Our team will contact you by email. " +
      "If you haven't heard from us within one working day, please reply to your order confirmation email.";
  } else if (current !== "DELIVERED") {
    if (timeliness(order.stage, due, today) === "LATE") {
      message +=
        " This is taking longer than we planned, and we're sorry for the wait. We're on it and will update you by email.";
    } else {
      expectedBy = formatDateLong(due);
    }
  }

  return {
    reference: order.reference,
    firstName: order.customerName.trim().split(/\s+/)[0] ?? "",
    service: SERVICES[order.service].label,
    headline,
    message,
    expectedBy,
    steps,
    paused,
  };
}
