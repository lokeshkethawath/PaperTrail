import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api";
import { lookupForCustomer } from "@/lib/orders";
import { StatusRequest } from "@/lib/schemas";

export const dynamic = "force-dynamic";

/**
 * POST /api/status { "reference": "PT-1003", "email": "mei.tanaka@example.com" }
 * POST, not GET, so the email doesn't end up in URLs, browser history or logs.
 */
export async function POST(req: Request) {
  try {
    const { reference, email } = StatusRequest.parse(await req.json());
    return NextResponse.json(await lookupForCustomer(reference, email));
  } catch (err) {
    return errorResponse(err);
  }
}
