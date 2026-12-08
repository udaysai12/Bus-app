import { prisma } from '../../config/prisma';

export async function searchLocations(query: string) {
  const q = query.trim();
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

  return cities;
}

export async function getPopularLocations() {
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

  return { cities, popularRoutes };
}

export async function getRecentLocations(userId?: string) {
  if (!userId) {
    return [];
  }
  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { recentSearches: true },
  });
  return Array.isArray(profile?.recentSearches) ? profile.recentSearches : [];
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
  return updated;
}
