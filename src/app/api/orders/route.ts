import { NextResponse, type NextRequest } from "next/server";
import { errorResponse } from "@/lib/api";
import { getToday } from "@/lib/config";
import { listOrders } from "@/lib/orders";
import { ListQuery } from "@/lib/schemas";

export const dynamic = "force-dynamic";

/** GET /api/orders?stage=ON_HOLD&filter=late|at_risk|attention */
export async function GET(req: NextRequest) {
  try {
    const query = ListQuery.parse(Object.fromEntries(req.nextUrl.searchParams));
    const orders = await listOrders(query);
    return NextResponse.json({ today: getToday(), orders });
  } catch (err) {
    return errorResponse(err);
  }
}
