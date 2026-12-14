export function segmentsOverlap(
  aFrom: number,
  aTo: number,
  bFrom: number,
  bTo: number
): boolean {
  return aFrom < bTo && bFrom < aTo;
}

export function normalizeSegmentRange(
  fromStopOrder?: number,
  toStopOrder?: number
): { fromStopOrder: number; toStopOrder: number } {
  const from = typeof fromStopOrder === 'number' && fromStopOrder >= 1 ? Math.floor(fromStopOrder) : 1;
  const to =
    typeof toStopOrder === 'number' && toStopOrder > from
      ? Math.floor(toStopOrder)
      : 999;
  return { fromStopOrder: from, toStopOrder: to };
}

export function isPastBookingCutoff(
  departureTime: Date,
  cutoffMinutes: number,
  now = new Date()
): boolean {
  const cutoffMs = Math.max(0, cutoffMinutes) * 60_000;
  return departureTime.getTime() - now.getTime() <= cutoffMs;
}
