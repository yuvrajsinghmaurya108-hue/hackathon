export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Playwright errors have long call logs; the first line is the useful part. */
export const firstLine = (error: unknown): string => errorMessage(error).split('\n')[0];
