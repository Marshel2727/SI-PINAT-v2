"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  SlidersHorizontal,
  User,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { adminFetch } from "@/lib/adminApi";
import type { AdminProfile } from "@/lib/adminTypes";

interface AdminSessionContextValue {
  admin: AdminProfile;
  setAdmin: (next: AdminProfile) => void;
}

const AdminSessionContext = createContext<AdminSessionContextValue | null>(null);

export function useAdminSession(): AdminSessionContextValue {
  const ctx = useContext(AdminSessionContext);
  if (!ctx) {
    throw new Error("useAdminSession harus dipanggil di dalam AdminShell.");
  }
  return ctx;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard, exact: true },
  { href: "/admin/mahasiswa", label: "Mahasiswa", icon: Users, exact: false },
  { href: "/admin/referensi", label: "MK & Referensi", icon: BookOpen, exact: false },
  { href: "/admin/simulator", label: "Simulator", icon: SlidersHorizontal, exact: false },
  { href: "/admin/log-aktivitas", label: "Log", icon: History, exact: false },
] as const;

const SECTION_PREFIX_LABELS: ReadonlyArray<readonly [string, string]> = [
  ["/admin/referensi", "MK & Referensi"],
  ["/admin/simulator", "Simulator"],
  ["/admin/log-aktivitas", "Log Aktivitas"],
  ["/admin/profil", "Profil Admin"],
];

function getSectionLabel(pathname: string): string {
  if (pathname === "/admin") return "Ringkasan";
  if (pathname === "/admin/mahasiswa") return "Mahasiswa";
  if (pathname.startsWith("/admin/mahasiswa/")) return "Detail Mahasiswa";
  for (const [prefix, label] of SECTION_PREFIX_LABELS) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return label;
    }
  }
  return "Dashboard";
}

function getInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "AD";
  if (words.length === 1) {
    return words[0].slice(0, 1).toUpperCase() || "AD";
  }
  const first = words[0].slice(0, 1);
  const last = words[words.length - 1].slice(0, 1);
  return `${first}${last}`.toUpperCase() || "AD";
}

interface AdminShellProps {
  admin: AdminProfile;
  onAdminChange: (next: AdminProfile) => void;
  children: ReactNode;
}

export function AdminShell({ admin, onAdminChange, children }: AdminShellProps) {
  const pathname = usePathname();
  const navId = useId();
  const navRef = useRef<HTMLElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const sectionLabel = getSectionLabel(pathname);
  const isProfilePage =
    pathname === "/admin/profil" || pathname.startsWith("/admin/profil/");
  const initials = getInitials(admin.fullName);

  function closeNavPopover() {
    setFallbackOpen(false);
    const el = navRef.current as (HTMLElement & { hidePopover?: () => void }) | null;
    try {
      if (el && typeof el.hidePopover === "function" && el.matches(":popover-open")) {
        el.hidePopover();
      }
    } catch {
      // Ignore if native popover state already closed
    }
  }

  useEffect(() => {
    closeNavPopover();
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!profileOpen) return;

    function handlePointerDown(e: PointerEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setProfileOpen(false);
        profileTriggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileOpen]);

  function handleMenuClick() {
    setProfileOpen(false);
    if (typeof HTMLElement !== "undefined" && "popover" in HTMLElement.prototype) {
      return;
    }
    setFallbackOpen((prev) => !prev);
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await adminFetch<{ loggedOut: boolean }>("/auth/logout", { method: "POST" });
    } catch {
      // Proceed to landing even if cookie already expired
    } finally {
      window.location.assign("/");
    }
  }

  return (
    <AdminSessionContext.Provider value={{ admin, setAdmin: onAdminChange }}>
      <div className="admin-shell">
        <aside className="admin-sidebar">
          <div className="admin-sidebar-top">
            <Link href="/admin" className="admin-brand">
              <img
                src="/images/logo-unm-white.png"
                alt="Logo Universitas Negeri Makassar"
                width={32}
                height={32}
                style={{ objectFit: "contain", flexShrink: 0 }}
              />
              <span className="pub-brand-divider" aria-hidden="true" />
              <span>
                <span className="admin-brand-title">SI-PINAT</span>
                <span className="admin-brand-sub">Admin TEKOM</span>
              </span>
            </Link>
          </div>

          <nav
            id={navId}
            ref={navRef}
            aria-label="Navigasi Admin"
            popover="auto"
            className={`admin-nav${fallbackOpen ? " :popover-open" : ""}`}
            onToggle={(e) => {
              const nextState = (e.nativeEvent as ToggleEvent).newState;
              const nextOpen = nextState === "open";
              setPopoverOpen(nextOpen);
              if (nextOpen) {
                setProfileOpen(false);
              }
            }}
          >
            <div className="admin-nav-drawer-head">
              <span>Menu Admin</span>
              <button
                type="button"
                className="admin-nav-close"
                aria-label="Tutup menu"
                onClick={closeNavPopover}
              >
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="admin-nav-link"
                  aria-current={active ? "page" : undefined}
                  onClick={closeNavPopover}
                >
                  <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="admin-content-col">
          <header className="admin-topbar">
            <div className="admin-topbar-left">
              <button
                type="button"
                className="admin-nav-toggle"
                popoverTarget={navId}
                aria-controls={navId}
                aria-expanded={popoverOpen || fallbackOpen}
                onClick={handleMenuClick}
              >
                <Menu size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Menu</span>
              </button>

              <Link href="/admin" className="admin-topbar-brand">
                <img
                  src="/images/logo-unm-white.png"
                  alt="Logo Universitas Negeri Makassar"
                  width={26}
                  height={26}
                  style={{ objectFit: "contain", flexShrink: 0 }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    width: 2,
                    height: 20,
                    background: "var(--gold)",
                    borderRadius: 999,
                    flexShrink: 0,
                  }}
                />
                <span className="admin-topbar-brand-text">SI-PINAT</span>
              </Link>

              <div className="admin-topbar-context">
                <span className="admin-topbar-section">{sectionLabel}</span>
              </div>
            </div>

            <div className="admin-topbar-profile" ref={profileMenuRef}>
              <button
                ref={profileTriggerRef}
                type="button"
                className={`admin-profile-trigger${profileOpen ? " is-open" : ""}${isProfilePage ? " is-active" : ""}`}
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                aria-label="Menu profil admin"
                onClick={() => setProfileOpen((prev) => !prev)}
              >
                <span className="admin-profile-avatar" aria-hidden="true">
                  <User size={16} strokeWidth={2} />
                </span>
                <span className="admin-profile-meta">
                  <span className="admin-profile-name" title={admin.fullName}>
                    {admin.fullName}
                  </span>
                  <span className="admin-profile-role">Administrator</span>
                </span>
                <ChevronDown size={16} strokeWidth={1.5} className="admin-profile-chevron" aria-hidden="true" />
              </button>

              {profileOpen && (
                <div
                  className="admin-profile-menu"
                  role="menu"
                  aria-label="Menu profil dan keluar admin"
                >
                  <div className="admin-profile-menu-head">
                    <div className="admin-profile-menu-name" title={admin.fullName}>
                      {admin.fullName}
                    </div>
                    <div className="admin-profile-menu-email" title={admin.email}>
                      {admin.email}
                    </div>
                  </div>

                  <div className="admin-profile-menu-divider" role="separator" />

                  <Link
                    href="/"
                    role="menuitem"
                    className="admin-profile-menu-item"
                    onClick={() => setProfileOpen(false)}
                  >
                    <Home size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Beranda Publik</span>
                  </Link>

                  <Link
                    href="/admin/profil"
                    role="menuitem"
                    className="admin-profile-menu-item"
                    aria-current={isProfilePage ? "page" : undefined}
                    onClick={() => setProfileOpen(false)}
                  >
                    <UserCog size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Profil Admin</span>
                  </Link>

                  <button
                    type="button"
                    role="menuitem"
                    className="admin-profile-menu-item is-danger"
                    disabled={loggingOut}
                    onClick={() => {
                      setProfileOpen(false);
                      void handleLogout();
                    }}
                  >
                    <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>{loggingOut ? "Keluar…" : "Keluar"}</span>
                  </button>
                </div>
              )}
            </div>
          </header>

          <main className="admin-main">
            <div key={pathname} className="admin-page-stage">
              {children}
            </div>
          </main>
        </div>
      </div>
    </AdminSessionContext.Provider>
  );
}
