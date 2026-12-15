"use client";

import { useMemo, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { academicsApi, type ClassAttendanceStudent } from "@/lib/api";
import { useResource } from "@/lib/hooks/use-resource";
import { formatDate, formatPhone } from "@/lib/format";
import { Badge, EmptyState, ErrorNotice, Panel, Segmented, SkeletonRows } from "@/components/ui/primitives";

type Range = "all" | "30d";
type Scope = "active" | "all";
type Order = "name" | "absent";

const absences = (row: ClassAttendanceStudent) => row.excusedAbsent + row.unexcusedAbsent;

/** Share of marked sessions the student came to (present or late); null before any marked session. */
function attendanceRate(row: ClassAttendanceStudent) {
  const marked = row.sessions - row.unmarked;
  return marked > 0 ? Math.round(((row.present + row.late) * 100) / marked) : null;
}

/**
 * Per-student attendance of one class, from submitted sheets only (drafts are not counted, as for tuition).
 * An approved absence request appears as "Vắng có phép" once the session's sheet is submitted.
 */
export function ClassAttendancePanel({ centerId, classId }: { centerId: string; classId: string }) {
  const [range, setRange] = useState<Range>("all");
  const [scope, setScope] = useState<Scope>("active");
  const [order, setOrder] = useState<Order>("name");

  const summary = useResource(() => {
    const fromUtc = range === "30d" ? new Date(Date.now() - 30 * 86_400_000).toISOString() : undefined;
    return academicsApi.classAttendanceSummary(centerId, classId, { fromUtc });
  }, [centerId, classId, range]);

  const rows = useMemo(() => {
    const list = (summary.data?.students ?? []).filter((row) => scope === "all" || row.isEnrolled);
    // Default order comes from the server (by name); "Vắng nhiều nhất" puts the students to follow up first.
    return order === "absent"
      ? [...list].sort((a, b) => absences(b) - absences(a) || b.unexcusedAbsent - a.unexcusedAbsent)
      : list;
  }, [summary.data, scope, order]);

  return (
    <Panel
      className="attendance-summary"
      title="Chuyên cần"
      description={
        summary.data
          ? `${summary.data.submittedSessions} buổi đã nộp điểm danh${range === "30d" ? " trong 30 ngày qua" : ""}. Phiếu nháp chưa được tính; đơn xin vắng đã duyệt được tính là vắng có phép.`
          : "Tính từ các phiếu điểm danh đã nộp."
      }
      flush
      actions={
        <>
          <Segmented label="Khoảng thời gian" value={range} onChange={setRange} options={[{ value: "all", label: "Từ đầu" }, { value: "30d", label: "30 ngày qua" }]} />
          <Segmented label="Học sinh" value={scope} onChange={setScope} options={[{ value: "active", label: "Đang học" }, { value: "all", label: "Cả em đã rút" }]} />
          <Segmented label="Sắp xếp" value={order} onChange={setOrder} options={[{ value: "name", label: "Theo tên" }, { value: "absent", label: "Vắng nhiều nhất" }]} />
        </>
      }
    >
      <ErrorNotice error={summary.error} onReload={() => void summary.reload()} />
      {!summary.data ? (
        !summary.error && <SkeletonRows rows={4} columns={6} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<ClipboardCheck aria-hidden="true" />} title="Chưa có học sinh để thống kê">
          {scope === "active" ? "Lớp chưa có học sinh đang học. Chọn “Cả em đã rút” để xem các em đã rời lớp." : undefined}
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Họ và tên</th>
                <th className="num">Buổi đã nộp</th>
                <th className="num">Có mặt</th>
                <th className="num">Đi muộn</th>
                <th className="num">Vắng có phép</th>
                <th className="num">Vắng không phép</th>
                <th className="num">Chuyên cần</th>
                <th>Vắng gần nhất</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const rate = attendanceRate(row);
                return (
                  <tr key={row.studentId}>
                    <td>
                      <strong>{row.fullName}</strong>
                      {!row.isEnrolled && <> <Badge tone="neutral">Đã rút</Badge></>}
                      {/* Two students may share a name; the parent's phone tells them apart. */}
                      {row.parentPhone && <p className="cell-note">Phụ huynh {formatPhone(row.parentPhone)}</p>}
                    </td>
                    <td className="num">
                      {row.sessions}
                      {row.unmarked > 0 && <p className="cell-note">{row.unmarked} chưa điểm danh</p>}
                    </td>
                    <td className="num">{row.present}</td>
                    <td className="num">{row.late}</td>
                    <td className="num">{row.excusedAbsent}</td>
                    <td className="num">{row.unexcusedAbsent > 0 ? <Badge tone="danger">{row.unexcusedAbsent}</Badge> : 0}</td>
                    <td className="num">{rate === null ? <span className="col-muted">—</span> : `${rate}%`}</td>
                    <td className="col-muted">{row.lastAbsentAtUtc ? formatDate(row.lastAbsentAtUtc) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
