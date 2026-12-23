"use client";

import { useState, type ReactNode } from "react";
import { KeyRound, UserPlus } from "lucide-react";
import { academicsApi, ApiError, type ActivationLink, type ScheduleCheck, type SimilarStudent, type TeachingClass } from "@/lib/api";
import { useAction } from "@/lib/hooks/use-resource";
import { formatDateTime, formatPhone } from "@/lib/format";
import { validateName, validateVietnamMobile } from "@/lib/validation";
import { Badge, Button, Dialog, ErrorNotice, Field, Notice } from "@/components/ui/primitives";
import { ConflictList, scheduleCheckFrom } from "@/components/ui/conflict-dialog";
import { useCenter } from "./center-frame";
import { activationUrl, CopyButton } from "./student-access";

/** The profiles sent with a 409 student_possible_duplicate, or null for any other error. */
export function similarStudentsFrom(error: unknown): SimilarStudent[] | null {
  if (!(error instanceof ApiError) || !error.hasCode("student_possible_duplicate")) return null;
  return Array.isArray(error.data) ? (error.data as SimilarStudent[]) : null;
}

/** Existing profiles that may be the student being added; `action` adds a button per profile. */
export function SimilarStudentsNotice({ items, action }: { items: SimilarStudent[]; action?: (item: SimilarStudent) => ReactNode }) {
  return (
    <Notice tone="warning" title="Trung tâm có thể đã có hồ sơ của em này">
      <p>Hãy kiểm tra trước khi tạo thêm. Anh chị em thường dùng chung số phụ huynh, nên trùng số chưa chắc là một em.</p>
      <ul className="plain-list">
        {items.map((item) => (
          <li key={item.id} className="copy-row">
            <span>
              <strong>{item.fullName}</strong>
              <span className="col-muted">
                {item.parentPhone && ` · PH ${item.parentName ?? ""} ${formatPhone(item.parentPhone)}`}
                {` · ${item.classNames.length ? item.classNames.join(", ") : "chưa học lớp nào"}`}
              </span>
            </span>
            {item.samePhone && <Badge tone="warning">Trùng số phụ huynh</Badge>}
            {!item.isActive && <Badge tone="neutral">Đã lưu trữ</Badge>}
            {item.hasAccount && <Badge tone="success">Có tài khoản</Badge>}
            {action?.(item)}
          </li>
        ))}
      </ul>
    </Notice>
  );
}

interface Target {
  id: string;
  fullName: string;
  hasAccount: boolean;
  enrolled: boolean;
}

/**
 * "Thêm học sinh mới" on the class page, for a student who signs up at the center or after the class link expired:
 * creates the profile, enrolls it and shows its activation link. Each step is its own request, so `target` keeps how
 * far it got and a retry continues from there instead of creating a second profile.
 */
export function NewStudentDialog({ teachingClass, onClose, onEnrolled }: {
  teachingClass: TeachingClass;
  onClose: () => void;
  onEnrolled: (fullName: string) => void;
}) {
  const { centerId } = useCenter();
  const action = useAction();
  const [values, setValues] = useState({ fullName: "", parentName: "", parentPhone: "" });
  const [touched, setTouched] = useState(false);
  const [similar, setSimilar] = useState<SimilarStudent[] | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [clash, setClash] = useState<ScheduleCheck | null>(null);
  const [link, setLink] = useState<ActivationLink | null>(null);

  const errors = {
    fullName: validateName(values.fullName, "Họ và tên"),
    parentName: validateName(values.parentName, "Tên phụ huynh"),
    parentPhone: validateVietnamMobile(values.parentPhone, true),
  };
  const finished = target?.enrolled && (target.hasAccount || link);

  function change(key: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    // The warning was about the old details.
    setSimilar(null);
  }

  async function finish(start: Target, acknowledgeConflicts = false) {
    setTarget(start);
    setClash(null);
    await action.run(async () => {
      let current = start;
      if (!current.enrolled) {
        try {
          await academicsApi.enrollStudent(centerId, teachingClass.id, current.id, acknowledgeConflicts);
        } catch (error) {
          const check = scheduleCheckFrom(error);
          if (!check) throw error;
          setClash(check);
          return;
        }
        current = { ...current, enrolled: true };
        setTarget(current);
        onEnrolled(current.fullName);
      }
      if (!current.hasAccount) setLink(await academicsApi.createActivationLink(centerId, current.id));
    });
  }

  async function create(acknowledgeDuplicates: boolean) {
    setTouched(true);
    if (Object.values(errors).some(Boolean)) return;
    const created = await action.run(async () => {
      try {
        return await academicsApi.createStudent(centerId, {
          fullName: values.fullName.trim(),
          parentName: values.parentName.trim(),
          parentPhone: values.parentPhone.replace(/[\s.()-]/g, ""),
          acknowledgeDuplicates,
        });
      } catch (error) {
        const items = similarStudentsFrom(error);
        if (!items) throw error;
        setSimilar(items);
        return undefined;
      }
    });
    if (!created) return;
    setSimilar(null);
    await finish({ id: created.id, fullName: created.fullName, hasAccount: false, enrolled: false });
  }

  function existingAction(item: SimilarStudent) {
    const inClass = item.classNames.includes(teachingClass.name);
    if (!item.isActive) return <span className="col-muted">Khôi phục ở trang Học sinh để dùng lại</span>;
    if (inClass && item.hasAccount) return <span className="col-muted">Đang học lớp này</span>;
    return (
      <Button size="sm" disabled={action.pending} onClick={() => void finish({ id: item.id, fullName: item.fullName, hasAccount: item.hasAccount, enrolled: inClass })}>
        {inClass ? "Lấy link kích hoạt" : "Ghi danh hồ sơ này"}
      </Button>
    );
  }

  if (target) {
    return (
      <Dialog
        open
        title={`${target.fullName} · ${teachingClass.name}`}
        onClose={onClose}
        footer={<Button variant={finished ? "primary" : "secondary"} onClick={onClose} disabled={action.pending}>{finished ? "Xong" : "Đóng"}</Button>}
      >
        <div className="stack">
          {target.enrolled && <Notice tone="success">{target.fullName} đã ở trong lớp.{target.hasAccount && " Em đã có tài khoản nên thấy lịch ngay."}</Notice>}
          {link && (
            <>
              <p>Gửi link này riêng cho em hoặc phụ huynh. Em đăng nhập Google và xác nhận tên là thấy lịch học. Chép ngay: link không xem lại được sau khi đóng.</p>
              <div className="copy-row">
                <code className="code copy-value">{activationUrl(link.token)}</code>
                <CopyButton text={activationUrl(link.token)} label="Chép link" />
              </div>
              <p className="cell-note">Dùng một lần, hết hạn {formatDateTime(link.expiresAtUtc)}. Link kích hoạt cũ của em (nếu có) đã ngừng hoạt động.</p>
            </>
          )}
          {clash && (
            <>
              <Notice tone="warning" title="Lớp này trùng giờ với lớp khác của em"><ConflictList items={clash.sameCenterConflicts} /></Notice>
              <div><Button variant="primary" pending={action.pending} onClick={() => void finish(target, true)}>Vẫn ghi danh</Button></div>
            </>
          )}
          {action.pending && <p role="status">{target.enrolled ? "Đang tạo link kích hoạt…" : "Đang ghi danh…"}</p>}
          {action.error != null && (
            <>
              <ErrorNotice error={action.error} />
              <p className="cell-note">{target.enrolled ? "Em đã vào lớp, chỉ chưa tạo được link kích hoạt." : "Hồ sơ của em đã có ở trang Học sinh, nhưng em chưa vào lớp."}</p>
              <div><Button icon={target.enrolled ? <KeyRound aria-hidden="true" /> : <UserPlus aria-hidden="true" />} onClick={() => void finish(target)}>Thử lại</Button></div>
            </>
          )}
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      open
      title="Thêm học sinh mới"
      description={`Tạo hồ sơ, ghi danh vào ${teachingClass.name} và lấy link kích hoạt trong một lượt. Dành cho em đăng ký tại trung tâm hoặc vào muộn.`}
      onClose={onClose}
      onSubmit={() => void create(similar !== null)}
      footer={
        <>
          <Button onClick={onClose} disabled={action.pending}>Hủy</Button>
          <Button type="submit" variant="primary" icon={<UserPlus aria-hidden="true" />} pending={action.pending} status={similar ? undefined : action.status}>{similar ? "Vẫn tạo hồ sơ mới" : "Thêm vào lớp"}</Button>
        </>
      }
    >
      <div className="stack">
        <Field label="Họ và tên học sinh" required error={touched ? errors.fullName : null}>
          {(id, describedBy) => <input id={id} aria-describedby={describedBy} value={values.fullName} maxLength={100} onChange={(event) => change("fullName", event.target.value)} />}
        </Field>
        <Field label="Tên phụ huynh" required error={touched ? errors.parentName : null}>
          {(id, describedBy) => <input id={id} aria-describedby={describedBy} value={values.parentName} maxLength={100} onChange={(event) => change("parentName", event.target.value)} />}
        </Field>
        <Field label="Số điện thoại phụ huynh" required hint="Số di động Việt Nam, ví dụ 0912 345 678." error={touched ? errors.parentPhone : null}>
          {(id, describedBy) => <input id={id} aria-describedby={describedBy} value={values.parentPhone} inputMode="tel" maxLength={20} onChange={(event) => change("parentPhone", event.target.value)} />}
        </Field>
        {similar && <SimilarStudentsNotice items={similar} action={existingAction} />}
        <ErrorNotice error={action.error} onDismiss={action.clearError} />
      </div>
    </Dialog>
  );
}
