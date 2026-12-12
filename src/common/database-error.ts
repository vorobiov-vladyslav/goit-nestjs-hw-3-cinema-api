import { QueryFailedError } from 'typeorm';

export function isDatabaseError(error: unknown, code: string, constraint?: string): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driver = error.driverError as { code?: string; constraint?: string };
  return driver.code === code && (!constraint || driver.constraint === constraint);
}
