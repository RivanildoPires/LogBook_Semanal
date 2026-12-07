export class AppError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class ValidationError extends AppError {
  constructor(public readonly fieldErrors: Record<string, string>) {
    super('Verifique os campos destacados.');
    this.name = 'ValidationError';
  }
}

export function getErrorMessage(error: unknown, fallback = 'Ocorreu um erro inesperado.'): string {
  if (error instanceof AppError) return error.message;
  return fallback;
}
