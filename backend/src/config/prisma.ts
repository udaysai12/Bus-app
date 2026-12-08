import { Prisma, PrismaClient } from '@prisma/client';
import { env } from './env';

const TRANSIENT_PRISMA_CODES = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024']);

const TRANSIENT_MESSAGE_PATTERNS = [
  "Can't reach database server",
  'Server has closed the connection',
  'Connection terminated unexpectedly',
  'Timed out fetching a new connection from the connection pool',
  'ECONNRESET',
  'ETIMEDOUT',
  'ECONNREFUSED',
  'ENOTFOUND',
];

/**
 * Ensures PostgreSQL pooler URLs include conservative pool and timeout settings
 * so Supabase session pooler limits are not exceeded by Prisma's default pool size.
 */
export function buildDatabaseUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    if (!url.searchParams.has('connection_limit')) {
      url.searchParams.set('connection_limit', '5');
    }
    if (!url.searchParams.has('pool_timeout')) {
      url.searchParams.set('pool_timeout', '20');
    }
    if (!url.searchParams.has('connect_timeout')) {
      url.searchParams.set('connect_timeout', '15');
    }
    return url.toString();
  } catch {
    return rawUrl;
  }
}

export function getDatabaseErrorCode(err: unknown): string | undefined {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return err.code;
  }
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

export function isDatabaseConnectivityError(err: unknown): boolean {
  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientRustPanicError
  ) {
    return true;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && TRANSIENT_PRISMA_CODES.has(err.code)) {
    return true;
  }
  const message = err instanceof Error ? err.message : '';
  return TRANSIENT_MESSAGE_PATTERNS.some((pattern) => message.includes(pattern));
}

export const prisma = new PrismaClient({
  datasources: {
    db: {
      url: buildDatabaseUrl(env.DATABASE_URL),
    },
  },
  log:
    env.NODE_ENV === 'development'
      ? [
          { level: 'warn', emit: 'stdout' },
          { level: 'error', emit: 'event' },
        ]
      : [{ level: 'error', emit: 'event' }],
});

prisma.$on('error', (event) => {
  if (env.NODE_ENV === 'test') return;
  const isTransient = TRANSIENT_MESSAGE_PATTERNS.some((p) => event.message.includes(p));
  if (isTransient) {
    // Callers (errorHandler / background workers) handle transient disconnect logging with backoff.
    return;
  }
  const summary = event.message.split('\n').find((line) => line.trim().length > 0) ?? event.message;
  console.error('[PrismaError]', summary);
});

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
