export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code = "bad_request",
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}
export class NotFoundError extends AppError {
  constructor(what = "Record") {
    super(`${what} not found`, 404, "not_found");
  }
}
export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to do this") {
    super(message, 403, "forbidden");
  }
}
export class UnauthorizedError extends AppError {
  constructor(message = "Please log in") {
    super(message, 401, "unauthorized");
  }
}
export class ValidationError extends AppError {
  constructor(fields: Record<string, string>, message = "Please fix the highlighted fields") {
    super(message, 422, "validation_error", fields);
  }
}
export class RateLimitError extends AppError {
  constructor(message = "Too many attempts. Please wait and try again.") {
    super(message, 429, "rate_limited");
  }
}
