"use client";

import { useCallback, useEffect, useRef } from "react";
import Script from "next/script";
import { Notice } from "@/components/ui/primitives";

declare global {
  interface Window {
    turnstile?: {
      render(element: HTMLElement, options: Record<string, unknown>): string;
      reset(widgetId?: string): void;
      remove(widgetId: string): void;
    };
  }
}

export const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Cloudflare Turnstile ("tôi không phải robot", usually invisible to people). Hands the token to `onToken`, and null
 * when it expires. `resetKey` re-runs the check after a failed submission, since a token is single-use.
 * Without NEXT_PUBLIC_TURNSTILE_SITE_KEY nothing renders: the API only accepts that in Development.
 */
export function Turnstile({ onToken, resetKey }: { onToken: (token: string | null) => void; resetKey: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const callback = useRef(onToken);
  useEffect(() => {
    callback.current = onToken;
  });

  const render = useCallback(() => {
    if (!turnstileSiteKey || !ref.current || !window.turnstile || widget.current) return;
    widget.current = window.turnstile.render(ref.current, {
      sitekey: turnstileSiteKey,
      language: "vi",
      callback: (token: string) => callback.current(token),
      "expired-callback": () => callback.current(null),
      "error-callback": () => callback.current(null),
    });
  }, []);

  useEffect(() => {
    render();
    return () => {
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [render]);

  useEffect(() => {
    if (resetKey > 0 && widget.current && window.turnstile) {
      callback.current(null);
      window.turnstile.reset(widget.current);
    }
  }, [resetKey]);

  if (!turnstileSiteKey) {
    return <Notice tone="neutral">Chưa cấu hình ô chống bot (thiếu <code>NEXT_PUBLIC_TURNSTILE_SITE_KEY</code>). Chỉ máy chủ phát triển mới nhận đơn khi thiếu ô này.</Notice>;
  }
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onLoad={render} />
      <div className="turnstile-slot" ref={ref} />
    </>
  );
}
