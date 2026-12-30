import { z } from "zod";
import { ALL_STAGES, type OrderStage } from "./domain/types";

/** Shapes of what clients may send. Rule checks happen later, in the domain layer. */

const actor = z
  .string({ required_error: "Tell us who is making this change (your name)." })
  .trim()
  .min(1, "Tell us who is making this change (your name).")
  .max(80);

export const ActionRequest = z.object({
  actor,
  expectedVersion: z.number().int().nonnegative().optional(),
  action: z.discriminatedUnion("type", [
    z.object({ type: z.literal("ADVANCE") }),
    z.object({ type: z.literal("HOLD"), reason: z.string().default("") }),
    z.object({ type: z.literal("RESUME") }),
    z.object({ type: z.literal("UPDATE_HOLD_REASON"), reason: z.string().default("") }),
  ]),
});
export type ActionRequest = z.infer<typeof ActionRequest>;

export const StatusRequest = z.object({
  reference: z.string().trim().min(1, "Enter your order reference.").max(40),
  email: z.string().trim().min(1, "Enter your email address.").max(200),
});

export const ListQuery = z.object({
  stage: z
    .enum(ALL_STAGES as [OrderStage, ...OrderStage[]])
    .optional()
    .catch(undefined),
  filter: z.enum(["late", "at_risk", "attention"]).optional().catch(undefined),
});
