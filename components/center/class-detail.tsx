"use client";

import { useMemo, useRef, useState } from "react";
import { Archive, ArchiveRestore, BookOpen, CalendarRange, CheckSquare, DoorClosed, DoorOpen, Pencil, Repeat, Search, Square, UserMinus, UserPlus, UsersRound } from "lucide-react";
import { academicsApi, getApiErrorMessage, type ClassStudent, type ScheduleCheck, type Student, type TeachingClass } from "@/lib/api";
import { useAction, useResource } from "@/lib/hooks/use-resource";
import { fetchAllPages } from "@/lib/hooks/use-lookups";
import { formatDateTime, formatPhone } from "@/lib/format";
import { Badge, Button, ButtonLink, Dialog, EmptyState, ErrorNotice, KeyValue, Meter, Notice, PageHeader, Pagination, Panel, Segmented, SkeletonRows, BackButton } from "@/components/ui/primitives";
import { ConfirmDialog, ReasonDialog } from "@/components/ui/reason-dialog";
import { ConflictConfirmDialog, scheduleCheckFrom } from "@/components/ui/conflict-dialog";
import { ClassEditor } from "./classes";
import { useCenter } from "./center-frame";
import { ClassInvitesPanel } from "./student-access";
import { NewStudentDialog } from "./new-student";
import { ClassAttendancePanel } from "./class-attendance";

type EnrollmentFilter = "active" | "withdrawn" | "all";

export function ClassDetail({ classId }: { classId: string }) {
  const { centerId, canManage } = useCenter();
  const [filter, setFilter] = useState<EnrollmentFilter>("active");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<"archive" | "reactivate" | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [addingNew, setAddingNew] = useState(false);
  const [withdrawing, setWithdrawing] = useState<ClassStudent | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const registration = useAction();

  const detail = useResource(async () => {
    const [teachingClass, subjects] = await Promise.all([academicsApi.getClass(centerId, classId), academicsApi.listAllSubjects(centerId, true)]);
    return { teachingClass, subjects };
  }, [centerId, classId]);
  const enrollments = useResource(() => academicsApi.listEnrollments(centerId, classId, { status: filter, page, pageSize: 25 }), [centerId, classId, filter, page]);

  const teachingClass = detail.data?.teachingClass;
  const subject = detail.data?.subjects.find((item) => item.id === teachingClass?.subjectId);

  function patchClass(next: TeachingClass) {
    detail.setData((current) => (current ? { ...current, teachingClass: next } : current!));
  }

  async function toggleRegistration() {
    if (!teachingClass) return;
    const result = await registration.run(() =>
      academicsApi.setClassRegistration(centerId, classId, !teachingClass.registrationOpen, teachingClass.version),
    );
    if (result) {
      // The endpoint returns the class with its new version, so later edits keep a fresh expectedVersion.
      patchClass(result);
      setNotice(result.registrationOpen ? "Lớp đã mở nhận đơn đăng ký trực tuyến." : "Lớp đã đóng đăng ký. Đơn đang chờ vẫn được giữ để duyệt.");
    }
  }

  if (!teachingClass) {
    return (
      <>
        <PageHeader title="Chi tiết lớp" />
        <ErrorNotice error={detail.error} onReload={() => void detail.reload()} />
        {!detail.error && <SkeletonRows rows={4} columns={3} />}
      </>
    );
  }

  const full = teachingClass.enrolledCount >= teachingClass.maxStudents;

  return (
    <>
      <BackButton href={`/centers/${centerId}/classes`}>Tất cả lớp</BackButton>
      <PageHeader
        title={teachingClass.name}
        meta={
          // One row of facts under the class name: its subject, where it stands, and how full it is.
          <ul className="class-facts" aria-label="Thông tin lớp">
            <li className="class-fact">
              <BookOpen aria-hidden="true" />
              <span className="sr-only">Môn: </span>
              {subject?.name ?? "Môn không xác định"}
            </li>
            <li>
              {!teachingClass.isActive ? (
                <Badge tone="neutral" icon={<Archive aria-hidden="true" />}>Đã lưu trữ</Badge>
              ) : teachingClass.registrationOpen ? (
                <Badge tone="success" icon={<DoorOpen aria-hidden="true" />}>Đang mở đăng ký</Badge>
              ) : (
                <Badge tone="neutral" icon={<DoorClosed aria-hidden="true" />}>Đóng đăng ký</Badge>
              )}
            </li>
            <li className={`class-fact${full ? " is-full" : ""}`}>
              <UsersRound aria-hidden="true" />
              {teachingClass.enrolledCount}/{teachingClass.maxStudents} học sinh{full && " · đủ sĩ số"}
            </li>
          </ul>
        }
        actions={
          canManage && (
            <>
              <ButtonLink href={`/centers/${centerId}/schedule/series?classId=${classId}`} icon={<CalendarRange aria-hidden="true" />}>Lịch lặp của lớp</ButtonLink>
              {teachingClass.isActive ? (
                <>
                  <Button icon={<Pencil aria-hidden="true" />} onClick={() => setEditing(true)}>Sửa lớp</Button>
                  <Button icon={<Archive aria-hidden="true" />} onClick={() => setConfirm("archive")}>Lưu trữ</Button>
                </>
              ) : (
                <Button variant="primary" icon={<ArchiveRestore aria-hidden="true" />} onClick={() => setConfirm("reactivate")}>Khôi phục lớp</Button>
              )}
            </>
          )
        }
      />
      {notice && <Notice tone="success" onDismiss={() => setNotice(null)}>{notice}</Notice>}
      <ErrorNotice error={detail.error} onReload={() => void detail.reload()} />

      <div className="detail-grid">
        <Panel title="Sĩ số & tuyển sinh">
          <div className="panel-body stack">
            <Meter value={teachingClass.enrolledCount} max={teachingClass.maxStudents} label="Sĩ số" />
            <KeyValue
              items={[
                { label: "Đang học", value: `${teachingClass.enrolledCount} học sinh` },
                { label: "Sĩ số tối đa", value: teachingClass.maxStudents },
                { label: "Còn trống", value: Math.max(0, teachingClass.maxStudents - teachingClass.enrolledCount) },
                { label: "Phiên bản", value: teachingClass.version },
              ]}
            />
            {full && <Notice tone="warning">Lớp đã đủ sĩ số: ghi danh mới và duyệt đơn sẽ bị từ chối cho tới khi tăng sĩ số.</Notice>}
            {canManage && teachingClass.isActive && (
              <div className="inline-action">
                <div>
                  <strong>{teachingClass.registrationOpen ? "Đang nhận đơn trực tuyến" : "Không nhận đơn trực tuyến"}</strong>
                  <p>{teachingClass.registrationOpen ? "Học sinh đăng nhập Google thấy lớp này khi còn chỗ." : "Đóng không xoá các đơn đang chờ duyệt."}</p>
                </div>
                <Button variant={teachingClass.registrationOpen ? "secondary" : "primary"} icon={teachingClass.registrationOpen ? <DoorClosed aria-hidden="true" /> : <DoorOpen aria-hidden="true" />} pending={registration.pending} status={registration.status} onClick={() => void toggleRegistration()}>
                  {teachingClass.registrationOpen ? "Đóng đăng ký" : "Mở đăng ký"}
                </Button>
              </div>
            )}
            <ErrorNotice error={registration.error} onDismiss={registration.clearError} onReload={() => void detail.reload()} />
          </div>
        </Panel>

        <Panel
          title="Học sinh trong lớp"
          description="Rút học giữ lại lịch sử ghi danh và giảm sĩ số."
          flush
          actions={
            <>
              <Segmented label="Lọc ghi danh" value={filter} onChange={(value) => { setFilter(value); setPage(1); }} options={[{ value: "active", label: "Đang học" }, { value: "withdrawn", label: "Đã rút" }, { value: "all", label: "Tất cả" }]} />
              {canManage && teachingClass.isActive && (
                <>
                  <Button size="sm" icon={<UserPlus aria-hidden="true" />} disabled={full} onClick={() => setAddingNew(true)}>Thêm học sinh mới</Button>
                  <Button variant="primary" size="sm" icon={<UserPlus aria-hidden="true" />} disabled={full} onClick={() => setEnrolling(true)}>Ghi danh</Button>
                </>
              )}
            </>
          }
        >
          <ErrorNotice error={enrollments.error} onReload={() => void enrollments.reload()} />
          {!enrollments.data ? (
            <SkeletonRows rows={5} columns={4} />
          ) : enrollments.data.items.length === 0 ? (
            <EmptyState icon={<UsersRound aria-hidden="true" />} title={filter === "withdrawn" ? "Chưa có học sinh rút khỏi lớp" : "Lớp chưa có học sinh"}>
              {filter === "active" ? "Ghi danh hồ sơ tạo tại trung tâm, hoặc duyệt đơn của học sinh có tài khoản." : undefined}
            </EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Họ và tên</th><th>Ghi danh lúc</th><th>Trạng thái</th>{canManage && <th className="col-actions"><span className="sr-only">Thao tác</span></th>}</tr></thead>
                <tbody>
                  {enrollments.data.items.map((row) => (
                    <tr key={row.enrollmentId}>
                      <td><strong>{row.fullName}</strong></td>
                      <td className="col-muted">
                        {formatDateTime(row.enrolledAtUtc)}
                        {row.withdrawnAtUtc && <><br />Rút: {formatDateTime(row.withdrawnAtUtc)}{row.withdrawnByName && ` · ${row.withdrawnByName}`}</>}
                        {row.withdrawalReason && <p className="cell-note">Lý do: {row.withdrawalReason}</p>}
                      </td>
                      <td>{row.status === "Active" ? <Badge tone="success">Đang học</Badge> : <Badge tone="neutral">Đã rút</Badge>}</td>
                      {canManage && <td className="col-actions">{row.status === "Active" && <Button size="sm" variant="ghost" icon={<UserMinus aria-hidden="true" />} onClick={() => setWithdrawing(row)}>Rút khỏi lớp</Button>}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {enrollments.data && <Pagination page={page} pageSize={enrollments.data.pageSize} total={enrollments.data.totalCount} onChange={setPage} />}
        </Panel>
        {canManage && <ClassInvitesPanel teachingClass={teachingClass} />}
      </div>
      {canManage && <ClassAttendancePanel centerId={centerId} classId={classId} />}

      {editing && detail.data && (
        <ClassEditor
          subjects={detail.data.subjects}
          item={teachingClass}
          onClose={() => setEditing(false)}
          onStale={() => void detail.reload()}
          onSaved={(saved) => {
            setEditing(false);
            patchClass(saved);
            setNotice("Đã cập nhật lớp.");
          }}
        />
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "archive" ? "Lưu trữ lớp?" : "Khôi phục lớp?"}
        confirmLabel={confirm === "archive" ? "Lưu trữ" : "Khôi phục"}
        variant={confirm === "archive" ? "danger" : "primary"}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          const saved = confirm === "archive"
            ? await academicsApi.archiveClass(centerId, classId, teachingClass.version)
            : await academicsApi.reactivateClass(centerId, classId, teachingClass.version);
          patchClass(saved);
          setNotice(confirm === "archive" ? "Lớp đã được lưu trữ và đóng đăng ký." : "Lớp đã hoạt động trở lại.");
        }}
      >
        <p>
          {confirm === "archive"
            ? "Chỉ lưu trữ được lớp không còn học sinh đang học và không còn buổi học sắp tới. Lớp lưu trữ tự đóng đăng ký."
            : "Môn học của lớp phải còn hoạt động. Lớp khôi phục vẫn đóng đăng ký cho tới khi bạn mở lại."}
        </p>
      </ConfirmDialog>

      <ReasonDialog
        open={Boolean(withdrawing)}
        title="Rút học sinh khỏi lớp?"
        label="Lý do rút học"
        placeholder="Ví dụ: Gia đình chuyển nhà, xin nghỉ hẳn"
        confirmLabel="Rút khỏi lớp"
        variant="danger"
        maxLength={500}
        onClose={() => setWithdrawing(null)}
        onConfirm={async (reason) => {
          if (!withdrawing) return;
          await academicsApi.withdrawStudent(centerId, classId, withdrawing.studentId, reason);
          setNotice(`Đã rút ${withdrawing.fullName} khỏi lớp.`);
          await Promise.all([detail.reload(), enrollments.reload()]);
        }}
      >
        {withdrawing && <p><strong>{withdrawing.fullName}</strong> rời lớp ngay bây giờ: không còn trong danh sách điểm danh của các buổi bắt đầu sau thời điểm này. Các buổi đã học và lịch sử ghi danh được giữ lại.</p>}
      </ReasonDialog>

      {addingNew && (
        <NewStudentDialog
          teachingClass={teachingClass}
          onClose={() => setAddingNew(false)}
          onEnrolled={(fullName) => {
            setNotice(`Đã ghi danh ${fullName}.`);
            void detail.reload();
            void enrollments.reload();
          }}
        />
      )}

      {enrolling && (
        <EnrollDialog
          teachingClass={teachingClass}
          onClose={() => setEnrolling(false)}
          onChanged={() => Promise.all([detail.reload(), enrollments.reload()])}
          onFinished={(message) => {
            setEnrolling(false);
            setNotice(message);
            setFilter("active");
            setPage(1);
          }}
        />
      )}
    </>
  );
}

type QuickFilter = "all" | "noClass" | "noAccount" | "hasAccount";

type EnrollOutcome =
  | { kind: "enrolled"; student: Student; elsewhere: number }
  | { kind: "skipped"; student: Student }
  | { kind: "failed"; student: Student; message: string };

const names = (items: Array<{ student: Student }>) => items.map((item) => item.student.fullName).join(", ");

/** One line for the page notice once a batch is over. */
function enrollMessage(outcomes: EnrollOutcome[]) {
  const enrolled = outcomes.filter((item) => item.kind === "enrolled");
  const skipped = outcomes.filter((item) => item.kind === "skipped");
  const failed = outcomes.filter((item) => item.kind === "failed");
  const elsewhere = enrolled.filter((item) => item.elsewhere > 0);
  const parts = [enrolled.length > 0 ? `Đã ghi danh ${enrolled.length} học sinh: ${names(enrolled)}.` : "Chưa ghi danh thêm học sinh nào."];
  if (elsewhere.length > 0) parts.push(`${names(elsewhere)} có lịch ở nơi khác trùng buổi của lớp.`);
  if (skipped.length > 0) parts.push(`Bỏ qua vì trùng lịch: ${names(skipped)}.`);
  if (failed.length > 0) parts.push(`Lỗi: ${names(failed)}.`);
  return parts.join(" ");
}

/**
 * Enrolls several students at once. The API takes one student per call, so the batch is sent one by one; students
 * whose schedule clashes here are collected and confirmed one at a time afterwards (B5), like a single enrollment.
 */
function EnrollDialog({ teachingClass, onClose, onChanged, onFinished }: {
  teachingClass: TeachingClass;
  onClose: () => void;
  /** Some students were enrolled: reload the class and its roster (the dialog may stay open). */
  onChanged: () => Promise<unknown>;
  onFinished: (message: string) => void;
}) {
  const { centerId } = useCenter();
  const [query, setQuery] = useState("");
  const [quick, setQuick] = useState<QuickFilter>("all");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [hint, setHint] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [clashes, setClashes] = useState<Array<{ student: Student; check: ScheduleCheck }>>([]);
  const [summary, setSummary] = useState<EnrollOutcome[] | null>(null);
  const outcomes = useRef<EnrollOutcome[]>([]);
  const confirmed = useRef(false);

  const data = useResource(async () => {
    const [students, active, classes] = await Promise.all([
      fetchAllPages((page) => academicsApi.listStudents(centerId, { page, pageSize: 100 })),
      fetchAllPages((page) => academicsApi.listEnrollments(centerId, teachingClass.id, { status: "active", page, pageSize: 100 })),
      fetchAllPages((page) => academicsApi.listClasses(centerId, { page, pageSize: 100 })),
    ]);
    // "Chưa học lớp nào" needs every student's other classes; only classes with students are asked.
    const others = classes.filter((item) => item.id !== teachingClass.id && item.isActive && item.enrolledCount > 0);
    const rosters = await Promise.all(others.map((item) =>
      fetchAllPages((page) => academicsApi.listEnrollments(centerId, item.id, { status: "active", page, pageSize: 100 }))));
    return {
      students: students.filter((student) => student.isActive),
      enrolled: new Set(active.map((row) => row.studentId)),
      inOtherClass: new Set(rosters.flat().map((row) => row.studentId)),
    };
  }, [centerId, teachingClass.id]);

  const free = Math.max(0, teachingClass.maxStudents - teachingClass.enrolledCount);

  const view = useMemo(() => {
    const students = data.data?.students ?? [];
    const enrolled = data.data?.enrolled ?? new Set<string>();
    const inOtherClass = data.data?.inOtherClass ?? new Set<string>();
    const needle = query.trim().toLowerCase();
    const matchesQuery = (student: Student) => !needle || `${student.fullName} ${student.parentPhone ?? ""}`.toLowerCase().includes(needle);
    const tests: Record<QuickFilter, (student: Student) => boolean> = {
      all: () => true,
      noClass: (student) => !inOtherClass.has(student.id),
      noAccount: (student) => !student.hasAccount,
      hasAccount: (student) => student.hasAccount,
    };
    const eligible = students.filter((student) => !enrolled.has(student.id));
    const counts = Object.fromEntries((Object.keys(tests) as QuickFilter[]).map((key) => [key, eligible.filter(tests[key]).length])) as Record<QuickFilter, number>;
    return {
      eligible,
      counts,
      visible: eligible.filter((student) => matchesQuery(student) && tests[quick](student)),
      // Students already here stay in the list, dimmed, so a search for them does not look empty.
      members: quick === "all" ? students.filter((student) => enrolled.has(student.id) && matchesQuery(student)) : [],
      inOtherClass,
    };
  }, [data.data, query, quick]);

  const visibleIds = view.visible.map((student) => student.id);
  const hiddenSelected = [...selected].filter((id) => !visibleIds.includes(id)).length;
  const running = progress !== null || clashes.length > 0;

  function toggle(student: Student) {
    setHint(null);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(student.id)) next.delete(student.id);
      else if (next.size < free) next.add(student.id);
      return next;
    });
  }

  function selectVisible() {
    const missing = visibleIds.filter((id) => !selected.has(id));
    const room = Math.max(0, free - selected.size);
    setSelected(new Set([...selected, ...missing.slice(0, room)]));
    setHint(missing.length > room ? `Lớp chỉ còn ${free} chỗ trống nên chỉ chọn thêm được ${room} trong ${missing.length} học sinh đang hiện.` : null);
  }

  function invertVisible() {
    const next = new Set([...selected].filter((id) => !visibleIds.includes(id)));
    for (const id of visibleIds) if (!selected.has(id)) next.add(id);
    if (next.size > free) {
      setHint(`Đảo chọn sẽ thành ${next.size} học sinh, vượt ${free} chỗ còn trống. Lọc bớt rồi thử lại.`);
      return;
    }
    setHint(null);
    setSelected(next);
  }

  function settle(next: EnrollOutcome[]) {
    if (next.every((item) => item.kind === "enrolled")) onFinished(enrollMessage(next));
    else setSummary(next);
  }

  async function submit() {
    // Keep the list's order so the results read in the same order as the ticks.
    const queue = view.eligible.filter((student) => selected.has(student.id));
    if (queue.length === 0 || running) return;
    setHint(null);
    const results: EnrollOutcome[] = [];
    const blocked: Array<{ student: Student; check: ScheduleCheck }> = [];
    setProgress({ done: 0, total: queue.length });
    for (const [index, student] of queue.entries()) {
      try {
        const result = await academicsApi.enrollStudent(centerId, teachingClass.id, student.id);
        results.push({ kind: "enrolled", student, elsewhere: result.otherCenterConflictCount ?? 0 });
      } catch (error) {
        // B5: clashes with the student's other classes here need an explicit confirmation, asked after the batch.
        const check = scheduleCheckFrom(error);
        if (check) blocked.push({ student, check });
        else results.push({ kind: "failed", student, message: getApiErrorMessage(error) });
      }
      setProgress({ done: index + 1, total: queue.length });
    }
    setProgress(null);
    setSelected(new Set());
    if (results.some((item) => item.kind === "enrolled")) await onChanged();
    void data.reload();
    if (blocked.length > 0) {
      outcomes.current = results;
      confirmed.current = false;
      setClashes(blocked);
    } else settle(results);
  }

  async function confirmClash() {
    const current = clashes[0];
    if (!current) return;
    confirmed.current = true;
    try {
      const result = await academicsApi.enrollStudent(centerId, teachingClass.id, current.student.id, true);
      outcomes.current = [...outcomes.current, { kind: "enrolled", student: current.student, elsewhere: result.otherCenterConflictCount ?? 0 }];
      await onChanged();
    } catch (error) {
      outcomes.current = [...outcomes.current, { kind: "failed", student: current.student, message: getApiErrorMessage(error) }];
    }
  }

  function nextClash() {
    const [current, ...rest] = clashes;
    if (!current) return;
    if (!confirmed.current) outcomes.current = [...outcomes.current, { kind: "skipped", student: current.student }];
    confirmed.current = false;
    setClashes(rest);
    if (rest.length === 0) {
      void data.reload();
      settle(outcomes.current);
    }
  }

  if (summary) {
    const enrolled = summary.filter((item) => item.kind === "enrolled");
    const skipped = summary.filter((item) => item.kind === "skipped");
    const failed = summary.filter((item): item is Extract<EnrollOutcome, { kind: "failed" }> => item.kind === "failed");
    return (
      <Dialog
        open
        size="lg"
        title={`Kết quả ghi danh vào ${teachingClass.name}`}
        description={`${enrolled.length}/${summary.length} học sinh đã được ghi danh.`}
        onClose={() => onFinished(enrollMessage(summary))}
        footer={<Button variant="primary" onClick={() => onFinished(enrollMessage(summary))}>Xong</Button>}
      >
        <div className="stack">
          {enrolled.length > 0 && (
            <Notice tone="success" title={`Đã ghi danh ${enrolled.length} học sinh`}>
              <p>{names(enrolled)}</p>
            </Notice>
          )}
          {skipped.length > 0 && (
            <Notice tone="warning" title={`Trùng lịch, chưa ghi danh (${skipped.length})`}>
              <p>{names(skipped)}. Bấm Ghi danh lại và chọn “Vẫn ghi danh” nếu muốn thêm các em này.</p>
            </Notice>
          )}
          {failed.length > 0 && (
            <Notice tone="danger" title={`Không ghi danh được (${failed.length})`}>
              <ul className="enroll-errors">
                {failed.map((item) => <li key={item.student.id}><strong>{item.student.fullName}</strong>: {item.message}</li>)}
              </ul>
            </Notice>
          )}
        </div>
      </Dialog>
    );
  }

  const current = clashes[0];
  return (
    <>
    <Dialog
      open
      size="lg"
      title={`Ghi danh vào ${teachingClass.name}`}
      description="Tick các học sinh cần thêm vào lớp. Học sinh đã kích hoạt tài khoản sẽ nhận thông báo được thêm vào lớp."
      onClose={() => { if (!running) onClose(); }}
      onSubmit={() => void submit()}
      footer={
        <>
          <Button onClick={onClose} disabled={running}>Hủy</Button>
          <Button type="submit" variant="primary" disabled={selected.size === 0 || running} pending={progress !== null}>
            {progress ? `Đang ghi danh ${progress.done}/${progress.total}…` : selected.size > 0 ? `Ghi danh ${selected.size} học sinh` : "Ghi danh"}
          </Button>
        </>
      }
    >
      <label className="search search-block">
        <Search aria-hidden="true" />
        <span className="sr-only">Tìm học sinh</span>
        <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo họ tên hoặc số điện thoại phụ huynh…" />
      </label>
      <div className="enroll-tools">
        <Segmented
          label="Lọc nhanh học sinh"
          value={quick}
          onChange={setQuick}
          options={[
            { value: "all", label: "Tất cả", count: view.counts.all },
            { value: "noClass", label: "Chưa học lớp nào", count: view.counts.noClass },
            { value: "noAccount", label: "Chưa có tài khoản", count: view.counts.noAccount },
            { value: "hasAccount", label: "Có tài khoản", count: view.counts.hasAccount },
          ]}
        />
        <div className="enroll-actions">
          <Button size="sm" icon={<CheckSquare aria-hidden="true" />} onClick={selectVisible} disabled={running || visibleIds.length === 0 || selected.size >= free}>Chọn tất cả</Button>
          <Button size="sm" icon={<Square aria-hidden="true" />} onClick={() => { setSelected(new Set()); setHint(null); }} disabled={running || selected.size === 0}>Bỏ chọn</Button>
          <Button size="sm" icon={<Repeat aria-hidden="true" />} onClick={invertVisible} disabled={running || visibleIds.length === 0}>Đảo chọn</Button>
        </div>
      </div>
      <p className="enroll-status" aria-live="polite">
        Đã chọn <strong>{selected.size}</strong>/{free} chỗ trống
        {hiddenSelected > 0 && <span className="col-muted"> · {hiddenSelected} em đã chọn đang bị ẩn bởi bộ lọc</span>}
        {free === 0 && <span className="col-muted"> · lớp đã đủ sĩ số</span>}
      </p>
      {hint && <Notice tone="warning" onDismiss={() => setHint(null)}>{hint}</Notice>}
      <ErrorNotice error={data.error} onReload={() => void data.reload()} />
      {!data.data ? (
        <SkeletonRows rows={5} columns={3} />
      ) : view.visible.length === 0 && view.members.length === 0 ? (
        <EmptyState icon={<Search aria-hidden="true" />} title="Không có học sinh phù hợp">
          {view.eligible.length === 0 ? "Mọi học sinh đang hoạt động đã ở trong lớp. Tạo hồ sơ ở mục Học sinh rồi quay lại ghi danh." : "Đổi từ khoá hoặc bộ lọc để thấy thêm học sinh."}
        </EmptyState>
      ) : (
        <ul className="choice-list enroll-pick" aria-label="Chọn học sinh">
          {view.visible.map((student) => {
            const checked = selected.has(student.id);
            const locked = running || (!checked && selected.size >= free);
            return (
              <li key={student.id}>
                <label className={`choice${checked ? " checked" : ""}${locked && !checked ? " disabled" : ""}`}>
                  <input type="checkbox" checked={checked} disabled={locked} onChange={() => toggle(student)} />
                  {/* Two students may share a name; the parent's phone tells them apart without showing internal codes. */}
                  <span className="pick-main">
                    <strong>{student.fullName}</strong>
                    {student.parentPhone && <small>Phụ huynh {formatPhone(student.parentPhone)}</small>}
                  </span>
                  <span className="enroll-badges">
                    {!view.inOtherClass.has(student.id) && <Badge>Chưa học lớp nào</Badge>}
                    {student.hasAccount ? <Badge tone="info">Có tài khoản · sẽ được báo</Badge> : null}
                  </span>
                </label>
              </li>
            );
          })}
          {view.members.map((student) => (
            <li key={student.id}>
              <label className="choice disabled is-member">
                <input type="checkbox" checked disabled />
                <span className="pick-main">
                  <strong>{student.fullName}</strong>
                  {student.parentPhone && <small>Phụ huynh {formatPhone(student.parentPhone)}</small>}
                </span>
                <Badge tone="success">Đã trong lớp</Badge>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
      <ConflictConfirmDialog
        check={current?.check ?? null}
        title={clashes.length > 1 ? `Học sinh bị trùng lịch (còn ${clashes.length} em)` : "Học sinh bị trùng lịch"}
        lead={`${current?.student.fullName ?? "Học sinh"} đang học lớp khác của trung tâm vào cùng giờ với ${teachingClass.name}:`}
        confirmLabel="Vẫn ghi danh"
        onClose={nextClash}
        onConfirm={confirmClash}
      />
    </>
  );
}
