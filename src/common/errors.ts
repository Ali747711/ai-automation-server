/**
 * Typed application errors. The global exception filter maps these to
 * HTTP status codes and the safe `{ error: { code, message } }` body
 * (CLAUDE.md section 10).
 */

export abstract class AppError extends Error {
  abstract readonly code: string;
  abstract readonly statusCode: number;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class UnauthorizedError extends AppError {
  readonly code = 'UNAUTHORIZED';
  readonly statusCode = 401;
  constructor(message = 'Unauthorized') {
    super(message);
  }
}

export class ForbiddenError extends AppError {
  readonly code = 'FORBIDDEN';
  readonly statusCode = 403;
  constructor(message = 'Forbidden') {
    super(message);
  }
}

export class NotFoundError extends AppError {
  readonly code = 'NOT_FOUND';
  readonly statusCode = 404;
  constructor(message = 'Not found') {
    super(message);
  }
}

export class QuotaExceededError extends AppError {
  readonly code = 'QUOTA_EXCEEDED';
  readonly statusCode = 402;
  constructor(message = 'Monthly generation quota exceeded') {
    super(message);
  }
}

export class ValidationError extends AppError {
  readonly code = 'VALIDATION_ERROR';
  readonly statusCode = 400;
  constructor(
    message = 'Invalid input',
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export class GenerationFailedError extends AppError {
  readonly code = 'GENERATION_FAILED';
  readonly statusCode = 422;
  constructor(message = 'Workflow generation failed after repair attempts') {
    super(message);
  }
}

export class ExternalServiceError extends AppError {
  readonly code = 'EXTERNAL_SERVICE_ERROR';
  readonly statusCode = 502;
  constructor(
    message = 'Upstream service unavailable',
    public readonly service?: string,
  ) {
    super(message);
  }
}
