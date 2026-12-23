import Redis from 'ioredis';
import { env } from '../config/env.ts';
import { db } from '../db/repository.ts';

/**
 * Distributed Rate Limiter
 * Uses Redis when REDIS_URL is configured; otherwise falls back to PostgreSQL rate_limit_buckets table
 * (never relies on ephemeral in-memory counters in production).
 */
class RateLimiterService {
  private redis: Redis | null = null;

  constructor() {
    if (env.redisUrl) {
      this.redis = new Redis(env.redisUrl, {
        maxRetriesPerRequest: 2,
        lazyConnect: true,
        enableOfflineQueue: false,
      });
      this.redis.on('error', err => {
        console.warn('[REDIS] Rate limiter fallback active:', err.message);
      });
    }
  }

  async consume(
    namespace: string,
    identifier: string,
    maxRequests: number,
    windowMs: number
  ): Promise<{ allowed: boolean; count: number; remaining: number; retryAfterSeconds: number }> {
    const key = `rl:${namespace}:${identifier}`;
    const now = Date.now();

    if (this.redis) {
      try {
        const count = await this.redis.incr(key);
        if (count === 1) {
          await this.redis.pexpire(key, windowMs);
        }
        const pttl = await this.redis.pttl(key);
        const retryAfterSeconds = Math.max(1, Math.ceil((pttl > 0 ? pttl : windowMs) / 1000));
        return {
          allowed: count <= maxRequests,
          count,
          remaining: Math.max(0, maxRequests - count),
          retryAfterSeconds,
        };
      } catch {
        // Fall through to PostgreSQL-backed rate limiter
      }
    }

    const bucket = await db.incrementRateLimit(key, windowMs);
    const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    return {
      allowed: bucket.count <= maxRequests,
      count: bucket.count,
      remaining: Math.max(0, maxRequests - bucket.count),
      retryAfterSeconds,
    };
  }
}

export const rateLimiter = new RateLimiterService();
