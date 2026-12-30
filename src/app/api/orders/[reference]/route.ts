import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api";
import { getOrder } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** GET /api/orders/PT-1001: the order plus its full history. */
export async function GET(_req: Request, { params }: { params: Promise<{ reference: string }> }) {
  try {
    const { reference } = await params;
    return NextResponse.json(await getOrder(reference));
  } catch (err) {
    return errorResponse(err);
  }
}
