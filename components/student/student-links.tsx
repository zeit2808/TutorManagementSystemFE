"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, CircleUserRound, GraduationCap, Home, LoaderCircle, LogOut, UserRoundX } from "lucide-react";
import { academicsApi, ApiError, type ScheduleCheck, type WeeklySlot } from "@/lib/api";
import { useAccount } from "@/lib/auth/account";
import { useSessionUser } from "@/lib/auth/session";
import { useLogout } from "@/lib/auth/use-logout";
import { useAction, useResource } from "@/lib/hooks/use-resource";
import { formatDate, formatDateTime } from "@/lib/format";
import { validateName, validateVietnamMobile } from "@/lib/validation";
import { Badge, Button, ButtonLink, ErrorNotice, Field, KeyValue, Notice } from "@/components/ui/primitives";
import { ConflictList, scheduleCheckFrom } from "@/components/ui/conflict-dialog";

const WEEKDAY_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const WEEKDAY_NUMBERS: Record<string, string> = {
  Monday: "2", Tuesday: "3", Wednesday: "4", Thursday: "5", Friday: "6", Saturday: "7",
};

function weekdayRank(weekday: string) {
  const index = WEEKDAY_ORDER.indexOf(weekday);
  return index < 0 ? WEEKDAY_ORDER.length : index;
}

/** "Thứ 2, 4, 6" for weekdays; Sunday (and anything unknown) is spelled out: "Thứ 7, Chủ nhật". */
function weekdaysText(weekdays: string[]) {
  const numbers = weekdays.filter((day) => WEEKDAY_NUMBERS[day]).map((day) => WEEKDAY_NUMBERS[day]);
  const others = weekdays.filter((day) => !WEEKDAY_NUMBERS[day]).map((day) => (day === "Sunday" ? "Chủ nhật" : day));
  return [...(numbers.length ? [`Thứ ${numbers.join(", ")}`] : []), ...others].join(", ");
}

function endTime(start: string, minutes: number) {
  const [hours, mins] = start.split(":").map(Number);
  const total = ((hours * 60 + mins + minutes) % 1440 + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** One line per time slot, weekdays sharing the same start and length grouped: "Thứ 2, 4, 6 · 18:00–19:30". */
function weeklyLines(slots: WeeklySlot[]) {
  const groups = new Map<string, { start: string; minutes: number; days: string[] }>();
  for (const slot of [...slots].sort((a, b) => weekdayRank(a.weekday) - weekdayRank(b.weekday) || a.startTime.localeCompare(b.startTime))) {
    const start = slot.startTime.slice(0, 5);
    const key = `${start}|${slot.durationMinutes}`;
    const group = groups.get(key) ?? { start, minutes: slot.durationMinutes, days: [] };
    if (!group.days.includes(slot.weekday)) group.days.push(slot.weekday);
    groups.set(key, group);
  }
  return [...groups.values()].map((group) => ({
    key: `${group.start}|${group.minutes}`,
    days: weekdaysText(group.days),
    time: `${group.start}–${endTime(group.start, group.minutes)}`,
  }));
}

function WeeklySchedule({ slots }: { slots: WeeklySlot[] }) {
  if (slots.length === 0) return <>Chưa có lịch cố định</>;
  return (
    <ul className="schedule-lines">
      {weeklyLines(slots).map((line) => (
        <li key={line.key}><span>{line.days}</span><span className="schedule-lines-sep" aria-hidden="true">·</span><time>{line.time}</time></li>
      ))}
    </ul>
  );
}

/** Both link pages need a signed-in student login; staff logins are told to switch account. */
function useStudentGate() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, status } = useSessionUser();
  useEffect(() => {
    if (status === "anonymous") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [pathname, router, status]);
  return { ready: status === "ready" && Boolean(user), isStudent: Boolean(user?.isStudent) };
}

function Waiting({ text }: { text: string }) {
  return <p className="col-muted inline-status"><LoaderCircle className="spin" aria-hidden="true" />{text}</p>;
}

function StaffAccountNotice() {
  const { logout, pending } = useLogout();
  return (
    <div className="stack">
      <Notice tone="warning" title="Trang này dành cho tài khoản học sinh">
        Bạn đang đăng nhập bằng tài khoản nhân sự trung tâm. Đăng xuất rồi đăng nhập bằng tài khoản Google của học sinh để tiếp tục.
      </Notice>
      <Button icon={<LogOut aria-hidden="true" />} pending={pending} onClick={() => void logout(`/login?next=${encodeURIComponent(window.location.pathname)}`)}>
        Đăng xuất và đổi tài khoản
      </Button>
    </div>
  );
}

// ---------------- /activate/[token] ----------------

/** Lower-case, no Vietnamese marks, single spaces: "Lê  Minh Châu" and "le minh chau" compare equal. */
function comparableName(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * True when the account has a name of its own and it is not the profile's. A parent's Google account legitimately
 * differs from the child's profile, so this only asks for a deliberate confirmation; it never blocks.
 */
function namesDiffer(accountDisplayName: string | null | undefined, profileName: string) {
  const account = accountDisplayName?.trim();
  return Boolean(account) && comparableName(account!) !== comparableName(profileName);
}

export function ActivationPage({ token }: { token: string }) {
  const gate = useStudentGate();
  const preview = useResource(() => (gate.ready && gate.isStudent ? academicsApi.previewActivation(token) : Promise.resolve(null)), [token, gate.ready, gate.isStudent]);
  const action = useAction({ redirectOnUnauthorized: false });
  const [result, setResult] = useState<"linked" | "declined" | null>(null);
  const [confirmedOther, setConfirmedOther] = useState(false);
  const { account } = useAccount(gate.ready && gate.isStudent);
  const { logout, pending: loggingOut } = useLogout();

  if (!gate.ready) return <Waiting text="Đang kiểm tra đăng nhập…" />;
  if (!gate.isStudent) return <StaffAccountNotice />;

  const accountLabel = account?.displayName?.trim() || account?.email || null;
  const mismatch = Boolean(preview.data && account && namesDiffer(account.displayName, preview.data.fullName));

  async function accept() {
    if (mismatch && !confirmedOther) return;
    if (await action.run(() => academicsApi.acceptActivation(token))) setResult("linked");
  }
  async function decline() {
    if (await action.run(() => academicsApi.declineActivation(token))) setResult("declined");
  }

  if (result === "linked" || preview.data?.alreadyLinkedToYou) {
    return (
      <div className="stack">
        <Notice tone="success" title="Đã kích hoạt">
          Hồ sơ <strong>{preview.data?.fullName}</strong> ở <strong>{preview.data?.centerName}</strong> đã gắn với tài khoản của bạn.
          Từ nay chỉ cần bấm “Đăng nhập bằng Google” là thấy lịch học.
        </Notice>
        <ButtonLink href="/student" variant="primary" icon={<CalendarDays aria-hidden="true" />}>Xem lịch học</ButtonLink>
      </div>
    );
  }
  if (result === "declined") {
    return (
      <Notice tone="info" title="Đã báo trung tâm">
        Link này đã ngừng hoạt động. Trung tâm sẽ kiểm tra lại và gửi link cho đúng người.
      </Notice>
    );
  }

  const hasProfile = action.error instanceof ApiError && action.error.hasCode("activation_account_has_profile");
  return (
    <div className="stack">
      <ErrorNotice error={preview.error} />
      {!preview.data && !preview.error && <Waiting text="Đang mở link kích hoạt…" />}
      {preview.data && (
        <>
          <p className="lead">Trung tâm <strong>{preview.data.centerName}</strong> mời bạn kích hoạt tài khoản cho hồ sơ:</p>
          <div className="identity-card">
            <GraduationCap aria-hidden="true" />
            <div>
              <strong>{preview.data.fullName}</strong>
              {preview.data.classNames.length > 0 && <span>Đang học {preview.data.classNames.join(", ")}</span>}
            </div>
          </div>
          {accountLabel && (
            <p className="inline-status col-muted">
              <CircleUserRound aria-hidden="true" />
              <span>Bạn đang đăng nhập bằng <strong>{accountLabel}</strong>{account?.displayName?.trim() && account.email ? ` (${account.email})` : ""}</span>
            </p>
          )}
          {mismatch && !hasProfile && (
            <Notice tone="warning" title="Tên tài khoản khác tên hồ sơ">
              <p>
                Hồ sơ này tên <strong>{preview.data.fullName}</strong>, còn tài khoản bạn đang dùng tên <strong>{account?.displayName?.trim()}</strong>.
                Kích hoạt xong, tài khoản này sẽ xem được lịch học, điểm danh và học phí của hồ sơ.
              </p>
              <p>Nếu đây là tài khoản của phụ huynh, hãy đánh dấu xác nhận bên dưới. Nếu mở nhầm tài khoản, hãy đổi tài khoản.</p>
              <div className="notice-inline-action">
                <Button size="sm" icon={<LogOut aria-hidden="true" />} pending={loggingOut} onClick={() => void logout(`/login?next=${encodeURIComponent(window.location.pathname)}`)}>
                  Đổi tài khoản
                </Button>
              </div>
            </Notice>
          )}
          <p>Đây có phải là bạn{mismatch ? " hoặc con bạn" : ""} không?</p>
          {mismatch && !hasProfile && (
            <label className="choice-inline">
              <input type="checkbox" checked={confirmedOther} onChange={(event) => setConfirmedOther(event.target.checked)} />
              <span>Tôi xác nhận hồ sơ <strong>{preview.data.fullName}</strong> là của tôi hoặc con tôi.</span>
            </label>
          )}
          {hasProfile ? (
            <Notice tone="warning" title="Tài khoản của bạn đã có hồ sơ khác ở trung tâm này">
              Trung tâm đã được báo để hợp nhất hai hồ sơ. Bạn không cần làm gì thêm; sau khi trung tâm xử lý, lịch của bạn sẽ đầy đủ.
            </Notice>
          ) : (
            <div className="inline-action">
              <Button variant="primary" icon={<CheckCircle2 aria-hidden="true" />} pending={action.pending} status={action.status} disabled={mismatch && !confirmedOther} onClick={() => void accept()}>Đúng là tôi</Button>
              <Button icon={<UserRoundX aria-hidden="true" />} disabled={action.pending} onClick={() => void decline()}>Không phải tôi</Button>
            </div>
          )}
          {!hasProfile && <ErrorNotice error={action.error} onDismiss={action.clearError} />}
        </>
      )}
    </div>
  );
}

// ---------------- /join/[token] ----------------

export function JoinClassPage({ token }: { token: string }) {
  const gate = useStudentGate();
  const router = useRouter();
  const preview = useResource(() => (gate.ready && gate.isStudent ? academicsApi.previewClassInvite(token) : Promise.resolve(null)), [token, gate.ready, gate.isStudent]);
  const action = useAction({ redirectOnUnauthorized: false });
  const [code, setCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [parentName, setParentName] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [before, setBefore] = useState<"" | "yes" | "no">("no");
  const [touched, setTouched] = useState(false);
  const [clash, setClash] = useState<ScheduleCheck | null>(null);

  if (!gate.ready) return <Waiting text="Đang kiểm tra đăng nhập…" />;
  if (!gate.isStudent) return <StaffAccountNotice />;

  const data = preview.data;
  const needsProfile = Boolean(data && !data.hasProfileHere);
  const errors = {
    code: code.trim().length === 6 ? null : "Nhập đủ 6 ký tự mã lớp.",
    before: needsProfile && !before ? "Hãy trả lời câu hỏi này." : null,
    fullName: needsProfile ? validateName(fullName, "Họ và tên") : null,
    parentName: needsProfile ? validateName(parentName, "Tên phụ huynh") : null,
    parentPhone: needsProfile ? validateVietnamMobile(parentPhone, true) : null,
  };
  const invalid = Object.values(errors).some(Boolean);

  async function join(acknowledgeConflicts = false) {
    setTouched(true);
    if (invalid || before === "yes") return;
    let blocked: ScheduleCheck | null = null;
    const result = await action.run(async () => {
      try {
        return await academicsApi.joinClassInvite(token, {
          code: code.trim(),
          fullName: needsProfile ? fullName : null,
          parentName: needsProfile ? parentName : null,
          parentPhone: needsProfile ? parentPhone.replace(/[\s.()-]/g, "") : null,
          studiedHereBefore: false,
          acknowledgeConflicts,
        });
      } catch (error) {
        blocked = scheduleCheckFrom(error);
        if (blocked) return undefined;
        throw error;
      }
    });
    if (blocked) setClash(blocked);
    else if (result) router.replace(`/student?joined=${encodeURIComponent(data?.className ?? "")}`);
  }

  return (
    <div className="stack">
      <ErrorNotice error={preview.error} />
      {!data && !preview.error && <Waiting text="Đang mở thông tin lớp…" />}
      {data && (
        <>
          <div className="identity-card">
            <GraduationCap aria-hidden="true" />
            <div>
              <strong>{data.className}</strong>
              <span>{data.subjectName} · {data.centerName}</span>
            </div>
          </div>
          <KeyValue
            items={[
              { label: "Giáo viên", value: data.teacherNames.length ? data.teacherNames.join(", ") : "Chưa phân công" },
              { label: "Lịch học", value: <WeeklySchedule slots={data.weeklySchedule} /> },
              { label: "Thời gian", value: data.startDate ? `${formatDate(data.startDate)}${data.endDate ? ` – ${formatDate(data.endDate)}` : ""}` : "Chưa có buổi" },
              { label: "Còn chỗ", value: data.seatsLeft > 0 ? `${data.seatsLeft} chỗ` : <Badge tone="danger">Đã đủ</Badge> },
              { label: "Link hết hạn", value: formatDateTime(data.expiresAtUtc) },
            ]}
          />

          {data.alreadyInClass ? (
            <div className="stack">
              <Notice tone="success">Bạn đã ở trong lớp này.</Notice>
              <ButtonLink href="/student" variant="primary" icon={<CalendarDays aria-hidden="true" />}>Xem lịch học</ButtonLink>
            </div>
          ) : (
            <form className="stack" noValidate onSubmit={(event) => { event.preventDefault(); void join(); }}>
              {data.hasProfileHere ? (
                <Notice tone="info">Bạn đã có hồ sơ <strong>{data.profileName}</strong> ở trung tâm này; lớp mới sẽ được thêm vào đúng hồ sơ đó.</Notice>
              ) : (
                <fieldset className="choice-group" aria-describedby="studied-before-hint">
                  <legend className="field-label">{data.centerName} đã gửi riêng cho bạn link kích hoạt tài khoản chưa?</legend>
                  <p id="studied-before-hint" className="field-hint">
                    Hầu hết học sinh vào lớp bằng link này đều chọn “Chưa”, kể cả khi đã đăng ký qua Zalo hay với thầy cô. Chỉ chọn “Rồi” nếu trung tâm đã nhập sẵn hồ sơ và gửi riêng cho bạn một link kích hoạt.
                  </p>
                  <div className="choice-options">
                    <label className={`choice-card${before === "no" ? " is-selected" : ""}`}>
                      <input type="radio" name="before" checked={before === "no"} onChange={() => setBefore("no")} />
                      <span>Chưa, tôi vào lớp lần đầu bằng link này<small>Hệ thống tạo hồ sơ cho bạn và cho vào lớp ngay.</small></span>
                    </label>
                    <label className={`choice-card${before === "yes" ? " is-selected" : ""}`}>
                      <input type="radio" name="before" checked={before === "yes"} onChange={() => setBefore("yes")} />
                      <span>Rồi, trung tâm đã gửi link kích hoạt riêng cho tôi<small>Bạn cần mở link kích hoạt đó để vào đúng hồ sơ trung tâm đã nhập.</small></span>
                    </label>
                  </div>
                  {touched && errors.before && <p className="field-error">{errors.before}</p>}
                </fieldset>
              )}

              {before === "yes" && !data.hasProfileHere ? (
                <Notice tone="warning" title="Hãy dùng link kích hoạt riêng">
                  Trung tâm đã nhập sẵn hồ sơ của bạn, nên vào lớp ở đây sẽ tạo thêm một hồ sơ trùng. Hãy mở link kích hoạt trung tâm gửi riêng cho bạn; không tìm thấy link thì hỏi trung tâm gửi lại.
                  Sau khi kích hoạt, trung tâm có thể thêm bạn vào lớp này. Nếu bạn chưa từng nhận link nào như vậy, hãy chọn “Chưa”.
                </Notice>
              ) : (
                <>
                  <Field label="Mã lớp" required error={touched ? errors.code : null} hint="6 ký tự trung tâm gửi kèm link.">
                    {(id, describedBy) => <input id={id} aria-describedby={describedBy} value={code} maxLength={8} autoComplete="off" className="code-input" onChange={(event) => setCode(event.target.value.toUpperCase())} />}
                  </Field>
                  {needsProfile && before === "no" && (
                    <>
                      <Field label="Họ và tên học sinh" required error={touched ? errors.fullName : null}>
                        {(id) => <input id={id} value={fullName} maxLength={100} onChange={(event) => setFullName(event.target.value)} />}
                      </Field>
                      <div className="settings-pair">
                        <Field label="Tên phụ huynh" required error={touched ? errors.parentName : null}>
                          {(id) => <input id={id} value={parentName} maxLength={100} onChange={(event) => setParentName(event.target.value)} />}
                        </Field>
                        <Field label="Số điện thoại phụ huynh" required error={touched ? errors.parentPhone : null}>
                          {(id) => <input id={id} value={parentPhone} inputMode="tel" maxLength={20} onChange={(event) => setParentPhone(event.target.value)} />}
                        </Field>
                      </div>
                    </>
                  )}
                  <ErrorNotice error={action.error} onDismiss={action.clearError} />
                  <Button type="submit" variant="primary" pending={action.pending} status={action.status} disabled={data.seatsLeft <= 0}>Vào lớp</Button>
                </>
              )}
            </form>
          )}

          {clash && (
            <div className="stack">
              <Notice tone="warning" title="Lớp này trùng giờ với lớp khác bạn đang học ở trung tâm">
                <ConflictList items={clash.sameCenterConflicts} />
              </Notice>
              <div className="inline-action">
                <Button variant="primary" pending={action.pending} status={action.status} onClick={() => { setClash(null); void join(true); }}>Vẫn vào lớp</Button>
                <Button onClick={() => setClash(null)}>Không vào nữa</Button>
              </div>
            </div>
          )}
        </>
      )}
      <p className="cell-note help-line">Cần giúp? <ButtonLink size="sm" variant="ghost" href="/student" icon={<Home aria-hidden="true" />}>Về cổng học sinh</ButtonLink></p>
    </div>
  );
}
