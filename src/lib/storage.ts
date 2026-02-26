/**
 * Upstash Redis storage for manga reading progress.
 *
 * Data model:
 * - Hash "progress:{user_id}" -> field: title, value: JSON {number, unit, date, updatedAt}
 * - Set "all_users" -> user IDs that have at least one record
 */

import { Redis } from "@upstash/redis";

export interface ProgressRecord {
  number: number;
  unit: string;
  date: string | null;
  updatedAt: string;
}

export interface UserProgress {
  userId: string;
  title: string;
  record: ProgressRecord;
}

const redis = Redis.fromEnv();

function userKey(userId: string): string {
  return `progress:${userId}`;
}

export async function recordProgress(
  userId: string,
  title: string,
  number: number,
  unit: string,
  date: string | null
): Promise<boolean> {
  const existing = await redis.hget<ProgressRecord>(userKey(userId), title);

  // Only update if new number is >= existing (progress should go forward)
  if (existing && existing.number > number) {
    return false;
  }

  const record: ProgressRecord = {
    number,
    unit,
    date,
    updatedAt: new Date().toISOString(),
  };

  await Promise.all([
    redis.hset(userKey(userId), { [title]: JSON.stringify(record) }),
    redis.sadd("all_users", userId),
  ]);

  return true;
}

export async function getUserProgress(
  userId: string
): Promise<{ title: string; record: ProgressRecord }[]> {
  const data = await redis.hgetall<Record<string, string>>(userKey(userId));
  if (!data) return [];

  return Object.entries(data).map(([title, value]) => ({
    title,
    record: typeof value === "string" ? JSON.parse(value) : value as unknown as ProgressRecord,
  }));
}

export async function getAllProgress(): Promise<UserProgress[]> {
  const userIds = await redis.smembers("all_users");
  if (!userIds.length) return [];

  const results: UserProgress[] = [];

  for (const userId of userIds) {
    const entries = await getUserProgress(userId);
    for (const entry of entries) {
      results.push({ userId, ...entry });
    }
  }

  return results;
}

export async function deleteUserTitle(
  userId: string,
  title: string
): Promise<boolean> {
  const deleted = await redis.hdel(userKey(userId), title);
  if (deleted > 0) {
    // Check if user has any remaining records
    const remaining = await redis.hlen(userKey(userId));
    if (remaining === 0) {
      await redis.srem("all_users", userId);
    }
    return true;
  }
  return false;
}
