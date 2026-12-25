import 'server-only';

export function reportServerError(context: string, error: unknown) {
  const errorId = crypto.randomUUID();
  console.error(
    JSON.stringify({
      level: 'error',
      errorId,
      context,
      message: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    }),
  );
  return errorId;
}

export { hasValidOrigin } from '@/lib/security/origin';
