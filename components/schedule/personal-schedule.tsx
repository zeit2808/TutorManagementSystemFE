"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, RefreshCcw } from "lucide-react";
import { academicsApi, type MySchedule, type MyScheduleEntry } from "@/lib/api";
import { useResource } from "@/lib/hooks/use-resource";
import { useNow } from "@/lib/hooks/use-now";
import { addDays, formatDate, formatDayMonth, formatSlot, formatTime, formatTimeRange, formatWeekday, isSameLocalDay, startOfWeek } from "@/lib/format";
import { centerHues } from "@/lib/labels";
import { Badge, Button, ButtonLink, Dialog, EmptyState, ErrorNotice, Panel, Segmented, SkeletonRows } from "@/components/ui/primitives";
import { clock, dayIndexOf, hourRange, localMinutes, placeWeek, ROW_PX, STEP, type Placed } from "./week-grid-layout";

const LIST_DAYS = 14;
const GRID_DAYS = 7;

type ScheduleView = "list" | "grid";

/** The saved choice; otherwise the grid on wide screens and the day list on phones. */
function initialView(storageKey: string): ScheduleView {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === "list" || saved === "grid") return saved;
  } catch { /* storage blocked */ }
  return window.matchMedia("(min-width: 861px)").matches ? "grid" : "list";
}

export function useCenterColors(schedule: MySchedule | undefined) {
  return useMemo(() => {
    const map = new Map<string, string>();
    (schedule?.centers ?? []).forEach((center, index) => map.set(center.id, centerHues[index % centerHues.length]));
    return map;
  }, [schedule]);
}

/**
 * F1/F2: one person's sessions in every center on the Vietnam calendar — two weeks as a day list, or (when
 * `gridViewKey` is given) one week as an hour grid, the choice remembered under that key. Each center has a colour
 * dot and its name; clashes, moves, cancellations and makeups are labelled in words, not colour alone.
 */
export function PersonalSchedule({ title, description, role, actions, detail, linkFor, onLoaded, reloadToken = 0, gridViewKey }: {
  title: string;
  description?: ReactNode;
  /** Show only one role's entries (e.g. teaching inside a center); both by default. */
  role?: "Student" | "Teacher";
  actions?: (entry: MyScheduleEntry, now: number) => ReactNode;
  /** The grid's session dialog: a main action for its footer and a line explaining what can be done. Replaces `actions` there. */
  detail?: (entry: MyScheduleEntry, now: number) => EntryDetail;
  linkFor?: (entry: MyScheduleEntry) => string | null;
  onLoaded?: (schedule: MySchedule) => void;
  reloadToken?: number;
  /** Offer the week grid next to the list and remember the choice in this browser under this key. */
  gridViewKey?: string;
}) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [view, setViewState] = useState<ScheduleView>("list");
  const [opened, setOpened] = useState<MyScheduleEntry | null>(null);
  useEffect(() => {
    if (!gridViewKey) return;
    // Read the browser's preference after hydration so server and client render the same first frame.
    const timer = window.setTimeout(() => setViewState(initialView(gridViewKey)), 0);
    return () => window.clearTimeout(timer);
  }, [gridViewKey]);
  function setView(next: ScheduleView) {
    setViewState(next);
    if (gridViewKey) try { window.localStorage.setItem(gridViewKey, next); } catch { /* storage blocked */ }
  }

  const rangeDays = view === "grid" ? GRID_DAYS : LIST_DAYS;
  const now = useNow();
  const schedule = useResource(async () => {
    const result = await academicsApi.mySchedule(weekStart.toISOString(), addDays(weekStart, rangeDays).toISOString());
    onLoaded?.(result);
    return result;
  }, [weekStart.getTime(), rangeDays, reloadToken]);
  const colors = useCenterColors(schedule.data);
  const entries = (schedule.data?.entries ?? []).filter((entry) => !role || entry.role === role);
  const mixedRoles = new Set(entries.map((entry) => entry.role)).size > 1;
  const days = Array.from({ length: rangeDays }, (_, index) => addDays(weekStart, index));
  const today = new Date(now);
  const clashes = entries.filter((entry) => entry.overlapsWith.length > 0).length;
  const span = view === "grid" ? "Tuần" : "Hai tuần";

  return (
    <Panel
      title={title}
      description={description}
      flush
      actions={
        <div className="week-nav personal-week-nav">
          {gridViewKey && <Segmented label="Kiểu xem" value={view} onChange={setView} options={[{ value: "list", label: "Danh sách" }, { value: "grid", label: "Lưới" }]} />}
          <Button size="sm" icon={<ChevronLeft aria-hidden="true" />} aria-label={`${span} trước`} onClick={() => setWeekStart(addDays(weekStart, -rangeDays))} />
          <strong>{formatDayMonth(weekStart)} – {formatDate(addDays(weekStart, rangeDays - 1))}</strong>
          <Button size="sm" icon={<ChevronRight aria-hidden="true" />} aria-label={`${span} sau`} onClick={() => setWeekStart(addDays(weekStart, rangeDays))} />
          <Button size="sm" variant="ghost" onClick={() => setWeekStart(startOfWeek(new Date()))}>Tuần này</Button>
          <Button size="sm" variant="ghost" icon={<RefreshCcw aria-hidden="true" />} aria-label="Làm mới" onClick={() => void schedule.reload()} pending={schedule.loading && Boolean(schedule.data)} />
        </div>
      }
    >
      <ErrorNotice error={schedule.error} onReload={() => void schedule.reload()} />
      {schedule.data && (schedule.data.centers.length > 1 || clashes > 0) && (
        <ul className="center-legend" aria-label="Trung tâm">
          {schedule.data.centers.length > 1 && schedule.data.centers.map((center) => (
            <li key={center.id}><span className="center-dot" style={{ background: colors.get(center.id) }} aria-hidden="true" />{center.name}</li>
          ))}
          {clashes > 0 && <li><Badge tone="danger">{clashes} buổi trùng giờ</Badge></li>}
        </ul>
      )}
      {!schedule.data ? (
        <SkeletonRows rows={5} columns={3} />
      ) : entries.length === 0 ? (
        <EmptyState icon={<CalendarDays aria-hidden="true" />} title={view === "grid" ? "Không có buổi nào trong tuần này" : "Không có buổi nào trong hai tuần này"}>
          Lịch hiện các buổi của lớp bạn học (trong thời gian đang học) và buổi bạn được phân công dạy, ở mọi trung tâm.
        </EmptyState>
      ) : view === "grid" ? (
        <>
          <p className="week-grid-hint">Bấm vào một buổi để xem chi tiết và thao tác. Viền xanh lá: buổi học bù · viền xanh dương: buổi đã đổi lịch · nền gạch chéo: buổi đã hủy hoặc không diễn ra.</p>
          <PersonalWeekGrid weekStart={weekStart} entries={entries} colors={colors} showRole={mixedRoles} now={now} onOpen={setOpened} />
        </>
      ) : (
        <div className="agenda personal-agenda">
          {days.map((day) => {
            const items = entries.filter((entry) => isSameLocalDay(new Date(entry.startUtc), day));
            if (!items.length) return null;
            return (
              <section className={`agenda-day${isSameLocalDay(day, today) ? " is-today" : ""}`} key={day.toISOString()}>
                <h3><span>{isSameLocalDay(day, today) ? "Hôm nay" : formatWeekday(day)}</span><small>{formatDayMonth(day)}</small></h3>
                <ul>
                  {items.map((entry) => (
                    <EntryRow key={`${entry.sessionId}-${entry.role}`} entry={entry} color={colors.get(entry.centerId)} showRole={mixedRoles}
                      href={linkFor?.(entry) ?? null} actions={actions?.(entry, now)} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {opened && (
        <EntryDialog entry={opened} color={colors.get(opened.centerId)} showRole={mixedRoles} href={linkFor?.(opened) ?? null}
          actions={detail ? undefined : actions?.(opened, now)} detail={detail?.(opened, now)} onClose={() => setOpened(null)} />
      )}
    </Panel>
  );
}

function entryKey(entry: MyScheduleEntry) {
  return `${entry.sessionId}-${entry.role}`;
}

/** Read-only Mon–Sun hour grid, same look as the center's schedule grid; a click opens the session's details. */
function PersonalWeekGrid({ weekStart, entries, colors, showRole, now, onOpen }: {
  weekStart: Date;
  entries: MyScheduleEntry[];
  colors: Map<string, string>;
  showRole: boolean;
  now: number;
  onOpen: (entry: MyScheduleEntry) => void;
}) {
  const days = Array.from({ length: GRID_DAYS }, (_, index) => addDays(weekStart, index));
  const today = new Date(now);
  const { from, to } = useMemo(() => hourRange(entries), [entries]);
  const rows = (to - from) / STEP;
  const placed = useMemo(() => placeWeek(entries, weekStart, from), [entries, weekStart, from]);
  const nowDay = dayIndexOf(new Date(now).toISOString(), weekStart);
  const nowMinutes = localMinutes(new Date(now).toISOString());

  return (
    <div className="week-grid-scroll">
      <div className="week-grid personal-week-grid" style={{ ["--rows" as string]: rows, ["--row" as string]: `${ROW_PX}px` }}>
        <div className="week-grid-corner" />
        {days.map((day) => (
          <div key={day.toISOString()} className={`week-grid-head${isSameLocalDay(day, today) ? " is-today" : ""}`}>
            <span>{formatWeekday(day, true)}</span><small>{formatDayMonth(day)}</small>
          </div>
        ))}
        <div className="week-grid-hours" aria-hidden="true">
          {Array.from({ length: rows / 2 }, (_, index) => <span key={index} style={{ top: index * 2 * ROW_PX }}>{clock(from + index * 60)}</span>)}
        </div>
        {days.map((day, dayIndex) => (
          <div key={day.toISOString()} className={`week-grid-day${isSameLocalDay(day, today) ? " is-today" : ""}`}>
            {nowDay === dayIndex && nowMinutes >= from && nowMinutes < to && (
              <div className="week-grid-now" style={{ top: ((nowMinutes - from) / STEP) * ROW_PX }} aria-hidden="true" />
            )}
            {placed.filter((item) => item.day === dayIndex).map((item) => (
              <EntryBlock key={entryKey(item.session)} item={item} color={colors.get(item.session.centerId)} showRole={showRole} onOpen={() => onOpen(item.session)} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Words for the session's state, most important first; shown on the block and read out with it. */
function entryFlags(entry: MyScheduleEntry, showRole: boolean) {
  const flags: Array<{ label: string; tone: "danger" | "warning" | "info" | "brand" | "neutral" }> = [];
  const inactive = entry.status !== "Scheduled";
  if (entry.status === "Cancelled") flags.push({ label: "Đã hủy", tone: "danger" });
  if (entry.status === "NotHeld") flags.push({ label: "Không diễn ra", tone: "warning" });
  if (entry.isMakeup) flags.push({ label: "Học bù", tone: "brand" });
  if (!inactive && entry.isRescheduled) flags.push({ label: "Đã đổi lịch", tone: "info" });
  if (!inactive && entry.overlapsWith.length > 0) flags.push({ label: "Trùng giờ", tone: "danger" });
  if (entry.absenceRequestStatus === "Approved") flags.push({ label: "Vắng có phép", tone: "info" });
  if (entry.absenceRequestStatus === "Pending") flags.push({ label: "Đã xin vắng", tone: "warning" });
  if (showRole) flags.push({ label: entry.role === "Teacher" ? "Dạy" : "Học", tone: "neutral" });
  return flags;
}

function EntryBlock({ item, color, showRole, onOpen }: { item: Placed<MyScheduleEntry>; color?: string; showRole: boolean; onOpen: () => void }) {
  const entry = item.session;
  const state = entry.status === "NotHeld" ? "is-not-held" : entry.status !== "Scheduled" ? "is-cancelled"
    : entry.isMakeup ? "is-makeup" : entry.isRescheduled ? "is-moved" : "";
  const name = entry.className ?? "Lớp";
  const flags = entryFlags(entry, showRole);
  const width = 100 / item.lanes;
  const details = [entry.centerName, entry.roomName, entry.teacherName].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      className={`week-grid-block ${state}${entry.overlapsWith.length > 0 && entry.status === "Scheduled" ? " is-clash" : ""}`}
      style={{ top: item.top, height: item.height - 2, left: `calc(${item.lane * width}% + 2px)`, width: `calc(${width}% - 4px)` }}
      onClick={onOpen}
      title={`${name} · ${formatSlot(entry.startUtc, entry.endUtc)}${details ? `\n${details}` : ""}${flags.length ? `\n${flags.map((flag) => flag.label).join(" · ")}` : ""}`}
      aria-label={`${name}, ${formatWeekday(entry.startUtc)} ${formatTimeRange(entry.startUtc, entry.endUtc)}${details ? `, ${details}` : ""}${flags.length ? `, ${flags.map((flag) => flag.label).join(", ")}` : ""}`}
    >
      <strong className="week-grid-time">
        <span className="week-grid-wide">{formatTimeRange(entry.startUtc, entry.endUtc)}</span>
        <span className="week-grid-narrow">{formatTime(entry.startUtc)}</span>
        <span className="week-grid-stack">{formatTime(entry.startUtc).split(":").map((part, index) => <span key={index}>{part}</span>)}</span>
      </strong>
      <span className="week-grid-title">{name}</span>
      {flags.length > 0 && (
        <span className="week-grid-flags week-grid-wide">
          {flags.map((flag) => <span key={flag.label} className={`week-grid-flag is-${flag.tone}`}>{flag.label}</span>)}
        </span>
      )}
      {entry.centerName && <span className="week-grid-meta week-grid-wide"><span className="center-dot" style={{ background: color }} aria-hidden="true" />{entry.centerName}</span>}
      {entry.roomName && <span className="week-grid-meta week-grid-wide">{entry.roomName}</span>}
      {entry.teacherName && <span className="week-grid-meta week-grid-wide">{entry.teacherName}</span>}
    </button>
  );
}

export interface EntryDetail {
  /** The main action, shown in the dialog footer; it usually opens its own dialog, so this one closes when it is used. */
  action?: ReactNode;
  /** Why the action is (not) offered, e.g. "the session has started, so it is too late to ask for leave". */
  note?: ReactNode;
  noteTone?: "info" | "success" | "warning" | "neutral";
}

/** One session from the grid: everything the list row shows, plus the same actions (e.g. "Xin vắng"). */
function EntryDialog({ entry, color, showRole, href, actions, detail, onClose }: {
  entry: MyScheduleEntry;
  color?: string;
  showRole: boolean;
  href: string | null;
  actions?: ReactNode;
  detail?: EntryDetail;
  onClose: () => void;
}) {
  const name = entry.className ?? "Lớp";
  const flags = entryFlags(entry, showRole);
  const inactive = entry.status !== "Scheduled";
  return (
    <Dialog open size="sm" title={name} description={`${formatWeekday(entry.startUtc)} ${formatDayMonth(entry.startUtc)} · ${formatTimeRange(entry.startUtc, entry.endUtc)}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Đóng</Button>
          {detail?.action && <span className="entry-dialog-main" onClick={onClose}>{detail.action}</span>}
        </>
      }>
      {flags.length > 0 && <p className="entry-tags entry-dialog-tags">{flags.map((flag) => <Badge key={flag.label} tone={flag.tone}>{flag.label}</Badge>)}</p>}
      <dl className="entry-dialog-facts">
        <dt>Trung tâm</dt><dd><span className="center-dot" style={{ background: color }} aria-hidden="true" />{entry.centerName ?? "—"}</dd>
        <dt>Phòng</dt><dd>{entry.roomName ?? "—"}</dd>
        <dt>Giáo viên</dt><dd>{entry.teacherName ?? "—"}</dd>
        {entry.isRescheduled && entry.previousStartUtc && entry.previousEndUtc && (
          <><dt>Lịch cũ</dt><dd>{formatSlot(entry.previousStartUtc, entry.previousEndUtc)}{entry.rescheduleReason ? ` · Lý do: ${entry.rescheduleReason}` : ""}</dd></>
        )}
        {inactive && entry.statusReason && <><dt>Lý do</dt><dd>{entry.statusReason}</dd></>}
      </dl>
      {detail?.note && <p className={`entry-dialog-note is-${detail.noteTone ?? "neutral"}`}>{detail.note}</p>}
      {(actions || href) && (
        // An action usually opens its own dialog (e.g. "Xin vắng"), so this one steps aside once it is used.
        <div className="entry-dialog-actions" onClick={onClose}>
          {href && <ButtonLink size="sm" href={href}>Mở buổi học</ButtonLink>}
          {actions}
        </div>
      )}
    </Dialog>
  );
}

function EntryRow({ entry, color, showRole, href, actions }: { entry: MyScheduleEntry; color?: string; showRole: boolean; href: string | null; actions?: ReactNode }) {
  const inactive = entry.status !== "Scheduled";
  const name = entry.className ?? "Lớp";
  return (
    <li className={inactive ? "is-cancelled" : ""}>
      <time>{formatTimeRange(entry.startUtc, entry.endUtc)}</time>
      <div>
        <strong>{href ? <Link href={href}>{name}</Link> : name}</strong>
        <span>
          <span className="center-dot" style={{ background: color }} aria-hidden="true" />
          {[entry.centerName, entry.teacherName, entry.roomName].filter(Boolean).join(" · ")}
        </span>
        {entry.isRescheduled && entry.previousStartUtc && entry.previousEndUtc && (
          <span className="entry-note">Đã dời từ {formatSlot(entry.previousStartUtc, entry.previousEndUtc)}{entry.rescheduleReason ? ` · ${entry.rescheduleReason}` : ""}</span>
        )}
        {inactive && entry.statusReason && <span className="entry-note">Lý do: {entry.statusReason}</span>}
      </div>
      <div className="entry-tags">
        {showRole && <Badge tone="neutral">{entry.role === "Teacher" ? "Dạy" : "Học"}</Badge>}
        {entry.status === "Cancelled" && <Badge tone="danger">Đã hủy</Badge>}
        {entry.status === "NotHeld" && <Badge tone="warning">Không diễn ra</Badge>}
        {!inactive && entry.overlapsWith.length > 0 && <Badge tone="danger">Trùng giờ</Badge>}
        {!inactive && entry.isRescheduled && <Badge tone="info">Đã đổi</Badge>}
        {entry.isMakeup && <Badge tone="brand">Học bù</Badge>}
        {entry.absenceRequestStatus === "Approved" && <Badge tone="info">Vắng có phép</Badge>}
        {entry.absenceRequestStatus === "Pending" && <Badge tone="warning">Đã xin vắng</Badge>}
        {actions}
      </div>
    </li>
  );
}
