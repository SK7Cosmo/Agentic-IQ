import 'server-only';
import { z } from 'zod';

export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export function requireSameOrigin(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    throw new HttpError(403, 'Invalid request origin');
  }
}

export async function readJson<T>(request: Request, schema: z.ZodType<T>) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    throw new HttpError(400, 'Expected application/json');
  }
  const parsed = schema.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) throw new HttpError(400, 'Invalid request data');
  return parsed.data;
}

export function apiError(error: unknown, operation: string) {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  console.error(`${operation} failed`);
  return Response.json({ error: `${operation} failed` }, { status: 500 });
}
