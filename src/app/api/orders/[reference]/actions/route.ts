import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api";
import { performAction } from "@/lib/orders";
import { ActionRequest } from "@/lib/schemas";

export const dynamic = "force-dynamic";

/**
 * POST /api/orders/PT-1001/actions
 * { "actor": "Riya", "expectedVersion": 0, "action": { "type": "ADVANCE" } }
 * { "actor": "Riya", "action": { "type": "HOLD", "reason": "Passport scan unreadable" } }
 *
 * 200 with the updated order; 400 bad body; 404 unknown order;
 * 409 changed by someone else; 422 the move breaks a rule.
 */
export async function POST(req: Request, { params }: { params: Promise<{ reference: string }> }) {
  try {
    const { reference } = await params;
    const body = ActionRequest.parse(await req.json());
    return NextResponse.json(await performAction(reference, body));
  } catch (err) {
    return errorResponse(err);
  }
}
