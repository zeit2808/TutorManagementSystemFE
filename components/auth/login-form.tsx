"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, LogIn } from "lucide-react";
import { authApi } from "@/lib/api";
import { resolveLandingPath } from "@/lib/auth/session";
import { useAction } from "@/lib/hooks/use-resource";
import { Button, ButtonLink, ErrorNotice, Field } from "@/components/ui/primitives";

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState(false);
  const action = useAction({ redirectOnUnauthorized: false });

  // The backend accepts a username or the account's email (Google accounts with a backup password have no username).
  const usernameError = username.trim().length < 3 || username.trim().length > 254 ? "Nhập email hoặc tên đăng nhập (3–254 ký tự)." : null;
  const passwordError = password.length < 8 || password.length > 128 ? "Mật khẩu cần 8–128 ký tự." : null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (usernameError || passwordError) return;
    const ok = await action.run(async () => {
      await authApi.login({ username: username.trim(), password });
      return true;
    });
    if (ok) router.replace(await resolveLandingPath(nextPath));
  }

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <Field label="Email hoặc tên đăng nhập" required error={touched ? usernameError : null}>
        {(id) => <input id={id} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(event) => setUsername(event.target.value)} />}
      </Field>
      <Field label="Mật khẩu" required error={touched ? passwordError : null}>
        {(id) => (
          <div className="input-affix">
            <input id={id} name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            <button type="button" className="icon-button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>
        )}
      </Field>
      <div className="row-between">
        <ButtonLink size="sm" variant="ghost" href="/forgot-password" icon={<KeyRound aria-hidden="true" />}>Quên mật khẩu?</ButtonLink>
      </div>
      <ErrorNotice error={action.error} />
      <Button type="submit" variant="primary" className="btn-block" icon={<LogIn aria-hidden="true" />} pending={action.pending} status={action.status}>Đăng nhập</Button>
    </form>
  );
}
