/**
 * Shared geometry of the Mon–Sun week grids (the center's schedule and a person's own schedule): Vietnam-time
 * minutes, which day column an instant falls in, and side-by-side lanes for sessions that overlap.
 */

/** Grid step: drops snap to 30 minutes (chốt 23/10). */
export const STEP = 30;
export const ROW_PX = 30;
export const DAY_MS = 24 * 3600 * 1000;
const VIETNAM_OFFSET_MS = 7 * 3600 * 1000;

/** Minutes after Vietnam midnight of the day the instant falls in. */
export function localMinutes(iso: string) {
  const shifted = new Date(new Date(iso).getTime() + VIETNAM_OFFSET_MS);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

export function dayIndexOf(iso: string, weekStart: Date) {
  return Math.floor((new Date(iso).getTime() - weekStart.getTime()) / DAY_MS);
}

export function clock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function lengthMinutes(item: { startUtc: string; endUtc: string }) {
  return (new Date(item.endUtc).getTime() - new Date(item.startUtc).getTime()) / 60000;
}

/** Hours shown: 06:00–22:00, widened to whole hours around anything earlier or later. */
export function hourRange(items: Array<{ startUtc: string; endUtc: string }>) {
  let first = 6 * 60;
  let last = 22 * 60;
  for (const item of items) {
    const start = localMinutes(item.startUtc);
    first = Math.min(first, Math.floor(start / 60) * 60);
    last = Math.max(last, Math.min(24 * 60, Math.ceil((start + lengthMinutes(item)) / 60) * 60));
  }
  return { from: first, to: last };
}

export interface Placed<T> { session: T; day: number; top: number; height: number; lane: number; lanes: number }

/** Sessions of one day side by side when they overlap (e.g. two rooms at once). */
function placeDay<T>(items: Array<{ session: T; start: number; end: number }>, day: number, from: number): Placed<T>[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const placed: Placed<T>[] = [];
  let cluster: Array<{ item: (typeof sorted)[number]; lane: number }> = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((x) => x.lane + 1));
    for (const { item, lane } of cluster) {
      placed.push({ session: item.session, day, lane, lanes, top: ((item.start - from) / STEP) * ROW_PX, height: Math.max(ROW_PX, ((item.end - item.start) / STEP) * ROW_PX) });
    }
    cluster = [];
  };
  for (const item of sorted) {
    if (cluster.length > 0 && item.start >= clusterEnd) { flush(); clusterEnd = -1; }
    const laneEnds: number[] = [];
    for (const x of cluster) laneEnds[x.lane] = Math.max(laneEnds[x.lane] ?? -1, x.item.end);
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane < 0) lane = laneEnds.length;
    cluster.push({ item, lane });
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  if (cluster.length > 0) flush();
  return placed;
}

/** Every session of the week that starts Mon–Sun, placed in its day column. */
export function placeWeek<T extends { startUtc: string; endUtc: string }>(sessions: T[], weekStart: Date, from: number): Placed<T>[] {
  const byDay = new Map<number, Array<{ session: T; start: number; end: number }>>();
  for (const session of sessions) {
    const day = dayIndexOf(session.startUtc, weekStart);
    if (day < 0 || day > 6) continue;
    const start = localMinutes(session.startUtc);
    const end = Math.min(24 * 60, start + lengthMinutes(session));
    byDay.set(day, [...(byDay.get(day) ?? []), { session, start, end }]);
  }
  return [...byDay.entries()].flatMap(([day, items]) => placeDay(items, day, from));
}
