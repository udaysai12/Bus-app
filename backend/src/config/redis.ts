import Redis from 'ioredis';
import type { ClientRateLimitInfo, Options, Store } from 'express-rate-limit';
import { env } from './env';

let client: Redis | null = null;
let loggedDisconnect = false;

function buildClient(): Redis | null {
  if (!env.REDIS_URL || env.NODE_ENV === 'test') {
    return null;
  }

  const isTls = env.REDIS_URL.startsWith('rediss://');
  const instance = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 5000,
    ...(isTls ? { tls: { rejectUnauthorized: false } } : {}),
    retryStrategy: (times) => Math.min(times * 1000, 30_000),
  });

  instance.on('ready', () => {
    loggedDisconnect = false;
    console.log('[Redis] Connected');
  });

  instance.on('error', (err) => {
    if (!loggedDisconnect) {
      loggedDisconnect = true;
      console.warn('[Redis] Unavailable, using fail-open fallback:', err.message);
    }
  });

  return instance;
}

export function initRedis(): Redis | null {
  if (client) return client;
  client = buildClient();
  if (client) {
    client.connect().catch(() => {
      // Handled via error listener + fail-open cache helpers
    });
  }
  return client;
}

export function getRedisClient(): Redis | null {
  return client;
}

export function isRedisReady(): boolean {
  return client?.status === 'ready';
}

export async function pingRedis(): Promise<'connected' | 'disabled' | 'disconnected'> {
  if (!env.REDIS_URL || env.NODE_ENV === 'test') return 'disabled';
  if (!client || client.status !== 'ready') return 'disconnected';
  try {
    const res = await client.ping();
    return res === 'PONG' ? 'connected' : 'disconnected';
  } catch {
    return 'disconnected';
  }
}

export async function disconnectRedis(): Promise<void> {
  if (!client) return;
  const active = client;
  client = null;
  try {
    await active.quit();
  } catch {
    active.disconnect();
  }
}

export const redisCache = {
  async getJson<T>(key: string): Promise<T | null> {
    if (!isRedisReady()) return null;
    try {
      const raw = await client!.get(key);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },

  async setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (!isRedisReady() || ttlSeconds <= 0) return;
    try {
      await client!.set(key, JSON.stringify(value), 'EX', Math.round(ttlSeconds));
    } catch {
      // Ignore transient cache write errors
    }
  },

  async del(...keys: string[]): Promise<void> {
    if (!isRedisReady() || keys.length === 0) return;
    try {
      await client!.del(...keys);
    } catch {
      // Ignore transient cache delete errors
    }
  },

  async delByPrefix(prefix: string): Promise<void> {
    if (!isRedisReady()) return;
    try {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await client!.scan(
          cursor,
          'MATCH',
          `${prefix}*`,
          'COUNT',
          100
        );
        cursor = nextCursor;
        if (keys.length > 0) {
          await client!.del(...keys);
        }
      } while (cursor !== '0');
    } catch {
      // Ignore transient scan/delete errors
    }
  },
};

export function createRedisRateLimitStore(prefix = 'rl:api:'): Store {
  let windowMs = 15 * 60 * 1000;
  const memoryFallback = new Map<string, { hits: number; resetAt: number }>();

  const incrementMemory = (key: string): ClientRateLimitInfo => {
    const now = Date.now();
    const existing = memoryFallback.get(key);
    if (!existing || existing.resetAt <= now) {
      const resetAt = now + windowMs;
      memoryFallback.set(key, { hits: 1, resetAt });
      return { totalHits: 1, resetTime: new Date(resetAt) };
    }
    existing.hits += 1;
    return { totalHits: existing.hits, resetTime: new Date(existing.resetAt) };
  };

  return {
    localKeys: false,
    prefix,
    init(options: Options) {
      windowMs = options.windowMs;
    },
    async increment(key: string): Promise<ClientRateLimitInfo> {
      const fullKey = `${prefix}${key}`;
      if (!isRedisReady()) {
        return incrementMemory(fullKey);
      }
      try {
        const totalHits = await client!.incr(fullKey);
        let ttlMs = await client!.pttl(fullKey);
        if (ttlMs < 0) {
          await client!.pexpire(fullKey, windowMs);
          ttlMs = windowMs;
        }
        return {
          totalHits,
          resetTime: new Date(Date.now() + ttlMs),
        };
      } catch {
        return incrementMemory(fullKey);
      }
    },
    async decrement(key: string): Promise<void> {
      const fullKey = `${prefix}${key}`;
      if (isRedisReady()) {
        try {
          await client!.decr(fullKey);
          return;
        } catch {
          // fallback below
        }
      }
      const existing = memoryFallback.get(fullKey);
      if (existing && existing.hits > 0) {
        existing.hits -= 1;
      }
    },
    async resetKey(key: string): Promise<void> {
      const fullKey = `${prefix}${key}`;
      memoryFallback.delete(fullKey);
      if (isRedisReady()) {
        try {
          await client!.del(fullKey);
        } catch {
          // ignore
        }
      }
    },
  };
}
