"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";

const NAV_LINKS = [
  { href: "#peminatan", label: "Peminatan" },
  { href: "#alur", label: "Alur" },
  { href: "#metode", label: "Metode" },
  { href: "#kurikulum", label: "Kurikulum" },
  { href: "#faq", label: "FAQ" },
] as const;

export interface PublicNavbarProps {
  sessionRole: "student" | "admin" | null;
}

export function PublicNavbar({ sessionRole }: PublicNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);

  const ctaHref =
    sessionRole === "student" ? "/workspace" : sessionRole === "admin" ? "/admin" : "/login";
  const ctaLabel =
    sessionRole === "student"
      ? "Buka Workspace"
      : sessionRole === "admin"
        ? "Buka Panel Admin"
        : "Masuk";

  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        menuBtnRef.current?.focus();
      }
    };

    const mediaQuery = window.matchMedia("(min-width: 900px)");
    const handleViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setMobileOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    mediaQuery.addEventListener("change", handleViewportChange);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      mediaQuery.removeEventListener("change", handleViewportChange);
    };
  }, [mobileOpen]);

  return (
    <header className="pub-header">
      <div className="pub-header-inner">
        <Link href="/" className="pub-brand" style={{ textDecoration: "none" }}>
          <img
            src="/images/logo-unm-white.png"
            alt="Logo Universitas Negeri Makassar"
            width={36}
            height={36}
            style={{ objectFit: "contain", flexShrink: 0 }}
          />
          <span className="pub-brand-divider" aria-hidden="true" />
          <div className="pub-brand-text">
            <strong>SI-PINAT</strong>
            <small>Teknik Komputer • UNM</small>
          </div>
        </Link>

        <nav className="pub-nav" aria-label="Navigasi halaman publik">
          {NAV_LINKS.map((item) => (
            <a key={item.href} href={item.href} className="pub-nav-link">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="pub-header-actions">
          <Link href={ctaHref} className="btn btn-gold btn-sm">
            <span>{ctaLabel}</span>
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
          <button
            ref={menuBtnRef}
            type="button"
            className="pub-menu-btn"
            aria-expanded={mobileOpen}
            aria-controls="pub-mobile-nav"
            aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? (
              <X size={18} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Menu size={18} strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div id="pub-mobile-nav" className="pub-mobile-nav" hidden={!mobileOpen}>
        <div className="pub-mobile-nav-inner">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="pub-mobile-nav-link"
              onClick={() => setMobileOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <Link
            href={ctaHref}
            className="btn btn-gold pub-mobile-nav-cta"
            onClick={() => setMobileOpen(false)}
          >
            <span>{ctaLabel}</span>
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}

export default PublicNavbar;
