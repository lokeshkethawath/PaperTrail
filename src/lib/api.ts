import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, TooManyRequestsError } from "./errors";

/** Turns thrown errors into JSON responses with the right status code. */
export function errorResponse(err: unknown) {
  if (err instanceof TooManyRequestsError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.status, headers: { "Retry-After": String(err.retryAfterSeconds) } },
    );
  }
  if (err instanceof AppError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  }
  if (err instanceof z.ZodError) {
    const message = err.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message)).join("; ");
    return NextResponse.json({ error: message, code: "BAD_REQUEST" }, { status: 400 });
  }
  if (err instanceof SyntaxError) {
    return NextResponse.json({ error: "The request body must be valid JSON.", code: "BAD_REQUEST" }, { status: 400 });
  }
  console.error(err);
  return NextResponse.json({ error: "Something went wrong on our side.", code: "INTERNAL" }, { status: 500 });
}
