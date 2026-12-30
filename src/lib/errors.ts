/** Errors that are safe to show to the caller, each with its HTTP status. */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** The request breaks a business rule (e.g. skipping a stage). */
export class RuleError extends AppError {
  constructor(message: string, code = "RULE_VIOLATION") {
    super(message, 422, code);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found") {
    super(message, 404, "NOT_FOUND");
  }
}

/** Someone else changed the order since the caller last looked at it. */
export class ConflictError extends AppError {
  constructor(message = "This order was changed by someone else. Reload and try again.") {
    super(message, 409, "CONFLICT");
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super(message, 400, "BAD_REQUEST");
  }
}

/** The caller has made too many requests; try again after `retryAfterSeconds`. */
export class TooManyRequestsError extends AppError {
  constructor(
    public readonly retryAfterSeconds: number,
    message = "Too many attempts. Please wait a minute and try again.",
  ) {
    super(message, 429, "TOO_MANY_REQUESTS");
  }
}
