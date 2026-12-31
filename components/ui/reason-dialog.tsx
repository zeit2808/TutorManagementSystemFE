"use client";

import { useState, type ReactNode } from "react";
import { useAction } from "@/lib/hooks/use-resource";
import { Button, Dialog, ErrorNotice, Field } from "./primitives";

interface ReasonDialogProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  label?: string;
  placeholder?: string;
  confirmLabel: string;
  variant?: "primary" | "danger";
  minLength?: number;
  maxLength?: number;
  optional?: boolean;
  /** Money steps: asks for the signed-in person's password and passes it on. */
  askPassword?: boolean;
  onClose: () => void;
  onConfirm: (reason: string, password: string) => Promise<unknown>;
  children?: ReactNode;
}

function PasswordField({ value, missing, onChange }: { value: string; missing: boolean; onChange: (value: string) => void }) {
  return (
    <Field label="Mật khẩu của bạn" required error={missing ? "Nhập mật khẩu để xác nhận." : null}>
      {(id, describedBy) => <input id={id} type="password" autoComplete="current-password" value={value} aria-describedby={describedBy} onChange={(event) => onChange(event.target.value)} />}
    </Field>
  );
}

/** Every reasoned transition (reject, suspend, cancel, correct…) uses the same confirm surface. */
export function ReasonDialog({ open, title, description, label = "Lý do", placeholder, confirmLabel, variant = "primary", minLength = 1, maxLength = 1000, optional, askPassword, onClose, onConfirm, children }: ReasonDialogProps) {
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const [touched, setTouched] = useState(false);
  const action = useAction();
  const trimmed = reason.trim();
  const invalid = !optional && (trimmed.length < minLength || trimmed.length > maxLength);
  const fieldError = touched && invalid
    ? minLength > 1 ? `Cần ${minLength}–${maxLength} ký tự (hiện ${trimmed.length}).` : "Vui lòng nhập lý do."
    : null;

  function close() {
    setReason("");
    setPassword("");
    setTried(false);
    setTouched(false);
    action.clearError();
    onClose();
  }

  async function confirm() {
    setTouched(true);
    setTried(true);
    if (invalid || (askPassword && !password)) return;
    const ok = await action.run(async () => {
      await onConfirm(trimmed, password);
      return true;
    });
    setPassword("");
    setTried(false);
    if (ok) close();
  }

  return (
    <Dialog
      open={open}
      title={title}
      description={description}
      onClose={close}
      onSubmit={confirm}
      size="sm"
      footer={
        <>
          <Button onClick={close} disabled={action.pending}>Đóng</Button>
          <Button type="submit" variant={variant} pending={action.pending} status={action.status}>{confirmLabel}</Button>
        </>
      }
    >
      {children}
      <Field label={label} required={!optional} error={fieldError} hint={minLength > 1 ? `Tối thiểu ${minLength} ký tự.` : undefined}>
        {(id, describedBy) => (
          <textarea
            id={id}
            aria-describedby={describedBy}
            rows={3}
            value={reason}
            maxLength={maxLength}
            placeholder={placeholder}
            onChange={(event) => setReason(event.target.value)}
            onBlur={() => setTouched(true)}
          />
        )}
      </Field>
      {askPassword && <PasswordField value={password} missing={tried && !password} onChange={setPassword} />}
      <ErrorNotice error={action.error} />
    </Dialog>
  );
}

/** Plain confirmation for reversible but consequential actions. */
export function ConfirmDialog({ open, title, children, confirmLabel, variant = "primary", askPassword, onClose, onConfirm }: { open: boolean; title: string; children?: ReactNode; confirmLabel: string; variant?: "primary" | "danger"; askPassword?: boolean; onClose: () => void; onConfirm: (password: string) => Promise<unknown> }) {
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const action = useAction();
  function close() {
    setPassword("");
    setTried(false);
    action.clearError();
    onClose();
  }
  async function confirm() {
    setTried(true);
    if (askPassword && !password) return;
    const ok = await action.run(async () => {
      await onConfirm(password);
      return true;
    });
    setPassword("");
    setTried(false);
    if (ok) close();
  }
  return (
    <Dialog
      open={open}
      title={title}
      onClose={close}
      onSubmit={confirm}
      size="sm"
      footer={
        <>
          <Button onClick={close} disabled={action.pending}>Đóng</Button>
          <Button type="submit" variant={variant} pending={action.pending} status={action.status}>{confirmLabel}</Button>
        </>
      }
    >
      {children}
      {askPassword && <PasswordField value={password} missing={tried && !password} onChange={setPassword} />}
      <ErrorNotice error={action.error} />
    </Dialog>
  );
}
