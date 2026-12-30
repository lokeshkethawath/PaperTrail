import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api";
import { TooManyRequestsError } from "@/lib/errors";
import { lookupForCustomer } from "@/lib/orders";
import { clientIp, statusLookupLimiter } from "@/lib/rate-limit";
import { StatusRequest } from "@/lib/schemas";

export const dynamic = "force-dynamic";

/**
 * POST /api/status { "reference": "PT-1003", "email": "mei.tanaka@example.com" }
 * POST, not GET, so the email doesn't end up in URLs, browser history or logs.
 * Rate limited per IP (429 + Retry-After) so references and emails can't be guessed at speed.
 */
export async function POST(req: Request) {
  try {
    const limit = statusLookupLimiter.check(clientIp(req.headers));
    if (!limit.allowed) throw new TooManyRequestsError(limit.retryAfterSeconds);

    const { reference, email } = StatusRequest.parse(await req.json());
    return NextResponse.json(await lookupForCustomer(reference, email));
  } catch (err) {
    return errorResponse(err);
  }
}
