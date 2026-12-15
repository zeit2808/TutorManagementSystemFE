"use client";

import { useState } from "react";
import { Check, RefreshCcw, UserX, X } from "lucide-react";
import { academicsApi, type StudentRequest, type TeachingSession } from "@/lib/api";
import { useAction, useResource } from "@/lib/hooks/use-resource";
import { formatDateTime } from "@/lib/format";
import { requestStatus } from "@/lib/labels";
import { Badge, Button, ErrorNotice, Field, Notice, SkeletonRows } from "@/components/ui/primitives";

const MAX_REASON = 500;

/**
 * Absence requests ("Xin vắng có phép") students sent for one session, inside the session detail. Owners and managers
 * review them here as on the "Phản hồi học sinh" page: approving fills "Vắng có phép" on the attendance sheet.
 */
export function SessionAbsenceRequests({ centerId, session }: { centerId: string; session: TeachingSession }) {
  const list = useResource(
    () => academicsApi.listStudentRequests(centerId, { sessionId: session.id, kind: "ExcusedAbsence", pageSize: 100 }),
    [centerId, session.id],
  );
  const action = useAction();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const items = list.data?.items ?? [];
  // Pending first (oldest first, as sent), then handled ones newest first.
  const sorted = [...items].sort((a, b) =>
    a.status === "Pending" && b.status !== "Pending" ? -1
      : b.status === "Pending" && a.status !== "Pending" ? 1
        : a.status === "Pending" ? a.submittedAtUtc.localeCompare(b.submittedAtUtc) : b.submittedAtUtc.localeCompare(a.submittedAtUtc));
  const pending = items.filter((item) => item.status === "Pending").length;
  const approved = items.filter((item) => item.status === "Approved").length;

  async function approve(item: StudentRequest) {
    setBusyId(item.id);
    setNotice(null);
    const result = await action.run(() => academicsApi.approveStudentRequest(centerId, item.id, { expectedVersion: item.version }));
    setBusyId(null);
    if (result) {
      setNotice(`Đã duyệt cho ${item.studentName ?? "học sinh"} vắng có phép. Phiếu điểm danh sẽ ghi sẵn “Vắng có phép”.`);
      void list.reload();
    }
  }

  function startReject(item: StudentRequest) {
    action.clearError();
    setRejecting(item.id);
    setReason("");
    setTouched(false);
  }

  async function confirmReject(item: StudentRequest) {
    setTouched(true);
    const trimmed = reason.trim();
    if (!trimmed || trimmed.length > MAX_REASON) return;
    setBusyId(item.id);
    setNotice(null);
    const result = await action.run(() => academicsApi.rejectStudentRequest(centerId, item.id, { expectedVersion: item.version, reason: trimmed }));
    setBusyId(null);
    if (result) {
      setRejecting(null);
      setNotice(`Đã từ chối đơn của ${item.studentName ?? "học sinh"}. Học sinh sẽ thấy lý do trong cổng học sinh.`);
      void list.reload();
    }
  }

  return (
    <section className="session-absences" aria-labelledby={`absences-${session.id}`}>
      <header className="session-absences-head">
        <h3 id={`absences-${session.id}`}><UserX aria-hidden="true" />Đơn xin vắng</h3>
        {pending > 0 && <Badge tone="warning">{pending} chờ duyệt</Badge>}
        {approved > 0 && <Badge tone="success">{approved} vắng có phép</Badge>}
        <Button size="sm" variant="ghost" className="session-absences-reload" icon={<RefreshCcw aria-hidden="true" />}
          onClick={() => void list.reload()} pending={list.loading && Boolean(list.data)} aria-label="Tải lại đơn xin vắng" title="Tải lại" />
      </header>

      {notice && <Notice tone="success" onDismiss={() => setNotice(null)}>{notice}</Notice>}
      <ErrorNotice error={list.error ?? action.error} onDismiss={list.error ? undefined : action.clearError} onReload={() => void list.reload()} />

      {!list.data ? (
        list.error ? null : <SkeletonRows rows={2} columns={2} />
      ) : sorted.length === 0 ? (
        <p className="cell-note">Chưa có học sinh nào xin vắng buổi này. Học sinh gửi đơn từ cổng học sinh, trước giờ học.</p>
      ) : (
        <ul className="absence-list">
          {sorted.map((item) => {
            const state = requestStatus[item.status] ?? { label: item.status, tone: "neutral" as const };
            const isPending = item.status === "Pending";
            const isRejecting = rejecting === item.id;
            const reasonError = touched && isRejecting && (!reason.trim() || reason.trim().length > MAX_REASON) ? "Vui lòng nhập lý do từ chối." : null;
            return (
              <li key={item.id} className={isPending ? "is-pending" : undefined}>
                <div className="absence-main">
                  <div className="absence-who">
                    <strong>{item.studentName ?? "Học sinh"}</strong>
                    {item.studentCode && <span className="cell-note">{item.studentCode}</span>}
                    <Badge tone={state.tone}>{state.label}</Badge>
                  </div>
                  <p className="absence-reason">{item.reason}</p>
                  <p className="cell-note">
                    Gửi {formatDateTime(item.submittedAtUtc)}
                    {item.reviewedAtUtc && item.status !== "Cancelled" && <> · {item.status === "Approved" ? "Duyệt" : "Xử lý"} {formatDateTime(item.reviewedAtUtc)}{item.reviewedByName ? ` bởi ${item.reviewedByName}` : ""}</>}
                  </p>
                  {item.reviewNote && <p className="cell-note">{item.status === "Rejected" ? "Lý do từ chối" : "Ghi chú"}: {item.reviewNote}</p>}
                </div>
                {isPending && !isRejecting && (
                  <div className="absence-actions">
                    <Button size="sm" variant="soft" icon={<Check aria-hidden="true" />} disabled={action.pending}
                      pending={busyId === item.id && action.pending} status={busyId === item.id ? action.status : undefined}
                      onClick={() => void approve(item)}>Duyệt</Button>
                    <Button size="sm" variant="ghost" icon={<X aria-hidden="true" />} disabled={action.pending} onClick={() => startReject(item)}>Từ chối</Button>
                  </div>
                )}
                {isRejecting && (
                  <div className="absence-reject">
                    <Field label="Lý do từ chối" required error={reasonError} hint="Học sinh sẽ thấy lý do này.">
                      {(id, describedBy) => (
                        <textarea id={id} aria-describedby={describedBy} rows={2} maxLength={MAX_REASON} value={reason} autoFocus
                          placeholder="Ví dụ: buổi này có bài kiểm tra, không nhận đơn vắng…"
                          onChange={(event) => setReason(event.target.value)} onBlur={() => setTouched(true)} />
                      )}
                    </Field>
                    <div className="absence-actions">
                      <Button size="sm" onClick={() => setRejecting(null)} disabled={action.pending}>Thôi</Button>
                      <Button size="sm" variant="danger" icon={<X aria-hidden="true" />} pending={busyId === item.id && action.pending}
                        onClick={() => void confirmReject(item)}>Từ chối đơn</Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
