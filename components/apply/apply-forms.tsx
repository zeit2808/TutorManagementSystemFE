"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock3, MailCheck, Send, XCircle } from "lucide-react";
import { organizationsApi, type CenterApplicationScale, type CenterApplicationStatusView } from "@/lib/api";
import { useAction, useResource } from "@/lib/hooks/use-resource";
import { formatDateTime } from "@/lib/format";
import { centerApplicationScales, centerApplicationStatus, vietnamProvinces } from "@/lib/labels";
import { validateEmail, validateName, validateOptional, validateRequired, validateVietnamMobile } from "@/lib/validation";
import { Badge, Button, ButtonLink, ErrorNotice, Field, Notice, SkeletonRows } from "@/components/ui/primitives";
import { Turnstile, turnstileSiteKey } from "./turnstile";

const empty = { centerName: "", province: "", contactName: "", email: "", phone: "", scale: "" as CenterApplicationScale | "", note: "" };

/** Public form: a center owner asks to use the platform. Staff call back and check the legal papers later. */
export function ApplyForm() {
  const [values, setValues] = useState(empty);
  const [touched, setTouched] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const action = useAction({ redirectOnUnauthorized: false });

  const errors: Record<keyof typeof empty, string | null> = {
    centerName: validateRequired(values.centerName, 150, "Tên trung tâm"),
    province: values.province ? null : "Chọn tỉnh/thành.",
    contactName: validateName(values.contactName, "Họ tên người liên hệ"),
    email: validateEmail(values.email),
    phone: validateVietnamMobile(values.phone),
    scale: values.scale ? null : "Chọn quy mô.",
    note: validateOptional(values.note, 1000, "Nhu cầu"),
  };
  const invalid = Object.values(errors).some(Boolean);
  const waitingForCaptcha = Boolean(turnstileSiteKey) && !captcha;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (invalid || waitingForCaptcha || !values.scale) return;
    const email = values.email.trim();
    const ok = await action.run(async () => {
      await organizationsApi.submitCenterApplication({
        centerName: values.centerName.trim(),
        province: values.province,
        contactName: values.contactName.trim(),
        email,
        phone: values.phone.replace(/[\s.()-]/g, ""),
        scale: values.scale as CenterApplicationScale,
        note: values.note.trim() || null,
        captchaToken: captcha,
      });
      return true;
    });
    if (ok) setSentTo(email);
    else setResetKey((key) => key + 1); // a Turnstile token works once
  }

  if (sentTo) {
    return (
      <div className="stack">
        <Notice tone="success" title="Kiểm tra hộp thư của bạn">
          Nếu thông tin hợp lệ, một email xác nhận đã được gửi tới <strong>{sentTo}</strong>. Bấm link trong email trong vòng 7 ngày thì đơn mới tới bộ phận duyệt.
        </Notice>
        <p className="col-muted">Không thấy email? Xem thư mục Spam/Quảng cáo. Gửi lại form bằng cùng email sau vài phút sẽ nhận link mới.</p>
        <Button onClick={() => { setSentTo(null); setValues(empty); setTouched(false); setResetKey((key) => key + 1); }}>Gửi đơn khác</Button>
      </div>
    );
  }

  const set = (key: keyof typeof empty) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setValues({ ...values, [key]: event.target.value });
  const show = (key: keyof typeof empty) => (touched ? errors[key] : null);

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <Field label="Tên trung tâm" required error={show("centerName")}>
        {(id, describedBy) => <input id={id} aria-describedby={describedBy} autoComplete="organization" maxLength={150} value={values.centerName} onChange={set("centerName")} />}
      </Field>
      <div className="form-grid">
        <Field label="Tỉnh/thành" required error={show("province")}>
          {(id, describedBy) => (
            <select id={id} aria-describedby={describedBy} value={values.province} onChange={set("province")}>
              <option value="">Chọn…</option>
              {vietnamProvinces.map((province) => <option key={province} value={province}>{province}</option>)}
            </select>
          )}
        </Field>
        <Field label="Quy mô" required error={show("scale")}>
          {(id, describedBy) => (
            <select id={id} aria-describedby={describedBy} value={values.scale} onChange={set("scale")}>
              <option value="">Chọn…</option>
              {centerApplicationScales.map((scale) => <option key={scale.value} value={scale.value}>{scale.label}</option>)}
            </select>
          )}
        </Field>
      </div>
      <Field label="Người liên hệ" required error={show("contactName")}>
        {(id, describedBy) => <input id={id} aria-describedby={describedBy} autoComplete="name" maxLength={100} value={values.contactName} onChange={set("contactName")} />}
      </Field>
      <div className="form-grid">
        <Field label="Email" required hint="Nhận link xác nhận và lời mời." error={show("email")}>
          {(id, describedBy) => <input id={id} aria-describedby={describedBy} type="email" autoComplete="email" maxLength={254} value={values.email} onChange={set("email")} />}
        </Field>
        <Field label="Số điện thoại" required hint="Nhân viên gọi để xác minh." error={show("phone")}>
          {(id, describedBy) => <input id={id} aria-describedby={describedBy} type="tel" autoComplete="tel" value={values.phone} onChange={set("phone")} />}
        </Field>
      </div>
      <Field label="Nhu cầu" hint="Không bắt buộc. Ví dụ: quản lý lịch học, điểm danh, học phí." error={show("note")}>
        {(id, describedBy) => <textarea id={id} aria-describedby={describedBy} rows={3} maxLength={1000} value={values.note} onChange={set("note")} />}
      </Field>
      <Turnstile onToken={setCaptcha} resetKey={resetKey} />
      <ErrorNotice error={action.error} />
      <Button type="submit" variant="primary" className="btn-block" icon={<Send aria-hidden="true" />} pending={action.pending} status={action.status} disabled={waitingForCaptcha}>
        Gửi đơn
      </Button>
      <p className="col-muted">Sau khi duyệt, chủ trung tâm nhận email mời tạo tài khoản. Không cần gửi giấy tờ ở bước này.</p>
    </form>
  );
}

/** The link in the confirmation email. Confirms once, then shows where the application stands. */
export function ConfirmApplication({ token }: { token: string }) {
  const action = useAction({ redirectOnUnauthorized: false });
  const [result, setResult] = useState<CenterApplicationStatusView | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    void action.run(() => organizationsApi.confirmCenterApplication(token)).then((view) => { if (view) setResult(view); });
  }, [action, token]);

  if (!token) return <Notice tone="danger">Link thiếu mã xác nhận. Hãy mở đúng link trong email.</Notice>;
  if (action.error) {
    return (
      <div className="stack">
        <ErrorNotice error={action.error} />
        <ButtonLink href="/apply">Gửi lại đơn</ButtonLink>
      </div>
    );
  }
  if (!result) return <SkeletonRows rows={3} columns={1} />;
  return (
    <div className="stack">
      {result.statusToken && (
        <Notice tone="success" title="Đã xác nhận email">
          Đơn đã tới bộ phận duyệt. Nhân viên sẽ liên hệ để kiểm tra giấy tờ. Link xem trạng thái đơn cũng đã được gửi qua email.
        </Notice>
      )}
      <ApplicationSummary view={result} />
      {result.statusToken && (
        <ButtonLink variant="primary" href={`/apply/status?token=${encodeURIComponent(result.statusToken)}`}>Xem trạng thái đơn</ButtonLink>
      )}
    </div>
  );
}

/** The private status link: no sign-in, only the center name and where the application stands. */
export function ApplicationStatus({ token }: { token: string }) {
  const view = useResource(
    () => (token ? organizationsApi.centerApplicationStatus(token) : Promise.resolve(null)),
    [token],
  );
  if (!token) return <Notice tone="danger">Link thiếu mã. Hãy mở đúng link trong email.</Notice>;
  if (view.error) return <ErrorNotice error={view.error} />;
  if (!view.data) return <SkeletonRows rows={3} columns={1} />;
  return <ApplicationSummary view={view.data} />;
}

function ApplicationSummary({ view }: { view: CenterApplicationStatusView }) {
  const status = centerApplicationStatus[view.status] ?? { label: view.status, tone: "neutral" as const };
  const steps = [
    { done: true, icon: Send, label: "Đã gửi đơn", at: view.createdAtUtc },
    { done: Boolean(view.emailConfirmedAtUtc), icon: MailCheck, label: "Đã xác nhận email", at: view.emailConfirmedAtUtc },
    view.status === "Rejected"
      ? { done: true, danger: true, icon: XCircle, label: "Chưa được chấp nhận", at: view.reviewedAtUtc }
      : { done: view.status === "Approved", icon: view.status === "Approved" ? CheckCircle2 : Clock3, label: view.status === "Approved" ? "Đã duyệt" : "Chờ duyệt", at: view.reviewedAtUtc },
  ];
  return (
    <div className="stack application-summary">
      <div className="application-summary-head">
        <strong>{view.centerName}</strong>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      <ol className="application-steps">
        {steps.map((step) => (
          <li key={step.label} className={"danger" in step && step.danger ? "is-done is-danger" : step.done ? "is-done" : undefined}>
            <step.icon aria-hidden="true" />
            <span>{step.label}{step.at && <small>{formatDateTime(step.at)}</small>}</span>
          </li>
        ))}
      </ol>
      {view.status === "Approved" && <Notice tone="success">Hãy mở email mời làm chủ trung tâm để tạo tài khoản. Lời mời có hạn 48 giờ.</Notice>}
      {view.status === "Rejected" && (
        <Notice tone="danger" title="Lý do" action={<Link className="btn btn-sm btn-secondary" href="/apply">Gửi đơn mới</Link>}>
          {view.rejectionReason ?? "Không có ghi chú."}
        </Notice>
      )}
      {view.status === "Expired" && (
        <Notice tone="warning" action={<Link className="btn btn-sm btn-secondary" href="/apply">Gửi lại đơn</Link>}>
          Đơn đã hết hạn vì email không được xác nhận trong 7 ngày.
        </Notice>
      )}
    </div>
  );
}
