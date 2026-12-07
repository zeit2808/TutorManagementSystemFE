"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import { mayHaveSession } from "@/lib/api";
import { ensureSession } from "@/lib/auth/session";
import { BrandHomeLink } from "./brand-home-link";

/** Quietly restores an existing session so returning users go straight to work. Skipped for a browser that never signed in. */
function useHasSession() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!mayHaveSession()) return;
    let active = true;
    ensureSession().then(() => active && setSignedIn(true)).catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return signedIn;
}

export function LandingNav() {
  const signedIn = useHasSession();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`landing-nav${scrolled ? " is-scrolled" : ""}`}>
      <BrandHomeLink />
      <nav aria-label="Trang chủ">
        <a href="#quy-trinh">Quy trình</a>
        <a href="#vai-tro">Vai trò</a>
        <a href="#nguyen-tac">Nguyên tắc</a>
      </nav>
      <div className="landing-nav-actions">
        <Link className="btn btn-outline-light landing-nav-apply" href="/apply">
          <Building2 aria-hidden="true" />
          <span className="landing-nav-long">Đăng ký trung tâm</span>
          <span className="landing-nav-short">Đăng ký</span>
        </Link>
        {signedIn ? (
          <Link className="btn btn-primary" href="/select-center">Vào nơi làm việc <ArrowRight aria-hidden="true" /></Link>
        ) : (
          <Link className="btn btn-light" href="/login">Đăng nhập</Link>
        )}
      </div>
    </header>
  );
}

export function HeroActions() {
  const signedIn = useHasSession();
  return (
    <div className="hero-actions">
      {signedIn ? (
        <Link className="btn btn-primary btn-lg" href="/select-center">Vào nơi làm việc <ArrowRight aria-hidden="true" /></Link>
      ) : (
        <Link className="btn btn-primary btn-lg" href="/login">Đăng nhập <ArrowRight aria-hidden="true" /></Link>
      )}
      <Link className="btn btn-outline-light btn-lg" href="/apply"><Building2 aria-hidden="true" /> Đăng ký trung tâm mới</Link>
      <Link className="btn btn-outline-light btn-lg" href="/accept-invitation">Tôi có lời mời mở trung tâm</Link>
    </div>
  );
}
