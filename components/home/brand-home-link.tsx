"use client";

import Link from "next/link";
import { BookOpen } from "lucide-react";

/**
 * The logo always leads to the top of the home page. On the home page itself a plain link to "/" would do nothing
 * (or keep the #section in the address), so it scrolls up and drops the hash instead.
 */
export function BrandHomeLink() {
  function onClick(event: React.MouseEvent<HTMLAnchorElement>) {
    if (window.location.pathname !== "/" || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    if (window.location.hash) window.history.replaceState(window.history.state, "", "/");
  }

  return (
    <Link className="brand" href="/" onClick={onClick} aria-label="Quản Lý Dạy Thêm — về đầu trang chủ">
      <span className="brand-mark"><BookOpen aria-hidden="true" /></span>
      <strong>Quản Lý Dạy Thêm</strong>
    </Link>
  );
}
