/** A verdict about the file itself. Never retried: the same bytes always fail the same way. */
export class IpaValidationError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "IpaValidationError";
  }
}
