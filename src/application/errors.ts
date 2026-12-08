import { DomainError } from "../domain/shared/domain-error";

export class ApplicationError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly details?: Readonly<Record<string, unknown>>,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = "ApplicationError";
  }
}

/** Converts domain and infrastructure failures into stable application errors. */
export async function executeApplication<T>(operation: () => Promise<T> | T): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof ApplicationError) throw error;
    if (error instanceof DomainError) {
      throw new ApplicationError(error.message, error.code, error.details, { cause: error });
    }
    throw new ApplicationError(
      "The requested operation could not be completed. Reload the record and retry if appropriate.",
      "APPLICATION_OPERATION_FAILED",
      undefined,
      { cause: error }
    );
  }
}
