import { prisma } from '../../config/prisma';
import { redisCache } from '../../config/redis';

export async function searchLocations(query: string) {
  const q = query.trim();
  const cacheKey = `locations:search:${q.toLowerCase() || 'all'}`;
  const cached = await redisCache.getJson<Awaited<ReturnType<typeof prisma.city.findMany>>>(cacheKey);
  if (cached) return cached;

  const cities = await prisma.city.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { state: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
            { stations: { some: { name: { contains: q, mode: 'insensitive' } } } },
          ],
        }
      : undefined,
    include: {
      stations: {
        orderBy: { name: 'asc' },
      },
    },
    orderBy: [{ isPopular: 'desc' }, { name: 'asc' }],
    take: 20,
  });

  await redisCache.setJson(cacheKey, cities, 300);
  return cities;
}

export async function getPopularLocations() {
  const cacheKey = 'locations:popular';
  const cached = await redisCache.getJson<{
    cities: unknown[];
    popularRoutes: unknown[];
  }>(cacheKey);
  if (cached) return cached;

  const cities = await prisma.city.findMany({
    where: { isPopular: true },
    include: { stations: true },
    orderBy: { name: 'asc' },
  });

  const popularRoutes = await prisma.busRoute.findMany({
    where: { isPopular: true, isActive: true },
    include: {
      originCity: true,
      destinationCity: true,
    },
    take: 8,
  });

  const result = { cities, popularRoutes };
  await redisCache.setJson(cacheKey, result, 600);
  return result;
}

export async function getRecentLocations(userId?: string) {
  if (!userId) {
    return [];
  }
  const cacheKey = `locations:recent:${userId}`;
  const cached = await redisCache.getJson<unknown[]>(cacheKey);
  if (cached) return cached;

  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { recentSearches: true },
  });
  const list = Array.isArray(profile?.recentSearches) ? profile.recentSearches : [];
  await redisCache.setJson(cacheKey, list, 120);
  return list;
}

export async function recordRecentSearch(
  userId: string,
  entry: {
    originCityId: string;
    originName: string;
    destinationCityId: string;
    destinationName: string;
    date: string;
  }
) {
  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { recentSearches: true },
  });
  const current = Array.isArray(profile?.recentSearches)
    ? (profile!.recentSearches as Array<Record<string, unknown>>)
    : [];
  const filtered = current.filter(
    (item) =>
      !(
        item.originCityId === entry.originCityId &&
        item.destinationCityId === entry.destinationCityId
      )
  );
  const updated = [{ ...entry, searchedAt: new Date().toISOString() }, ...filtered].slice(0, 8);
  await prisma.userProfile.updateMany({
    where: { userId },
    data: { recentSearches: updated as never },
  });
  await redisCache.setJson(`locations:recent:${userId}`, updated, 120);
  return updated;
}
