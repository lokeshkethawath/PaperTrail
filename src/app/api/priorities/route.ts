import { NextResponse, type NextRequest } from "next/server";
import { errorResponse } from "@/lib/api";
import { getToday } from "@/lib/config";
import { prioritiesForToday } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** GET /api/priorities?n=10: every open order ranked, the first n marked as today's picks. */
export async function GET(req: NextRequest) {
  try {
    const n = Math.max(1, Math.min(100, Number(req.nextUrl.searchParams.get("n")) || 10));
    const ranked = await prioritiesForToday();
    return NextResponse.json({
      today: getToday(),
      n,
      picks: ranked.slice(0, n).map(({ order, ...rest }) => ({ reference: order.reference, ...rest })),
      later: ranked.slice(n).map(({ order, ...rest }) => ({ reference: order.reference, ...rest })),
    });
  } catch (err) {
    return errorResponse(err);
  }
}
