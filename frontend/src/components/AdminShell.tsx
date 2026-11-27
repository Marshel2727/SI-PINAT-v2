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
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  SlidersHorizontal,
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
  { href: "/admin/referensi", label: "Referensi", icon: BookOpen, exact: false },
  { href: "/admin/simulator", label: "Simulator", icon: SlidersHorizontal, exact: false },
  { href: "/admin/log-aktivitas", label: "Log", icon: History, exact: false },
  { href: "/admin/profil", label: "Profil", icon: UserCog, exact: false },
] as const;

interface AdminShellProps {
  admin: AdminProfile;
  onAdminChange: (next: AdminProfile) => void;
  children: ReactNode;
}

export function AdminShell({ admin, onAdminChange, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const navId = useId();
  const navRef = useRef<HTMLElement>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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
  }, [pathname]);

  function handleMenuClick() {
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
      // Proceed to login even if cookie already expired
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  return (
    <AdminSessionContext.Provider value={{ admin, setAdmin: onAdminChange }}>
      <div className="admin-shell">
        <header className="admin-sidebar">
          <div className="admin-sidebar-top">
            <Link href="/admin" className="admin-brand">
              <span className="admin-brand-mark" aria-hidden="true">
                SP
              </span>
              <span>
                <span className="admin-brand-title">SI-PINAT</span>
                <span className="admin-brand-sub">Admin TEKOM</span>
              </span>
            </Link>

            <button
              type="button"
              className="admin-nav-toggle"
              popoverTarget={navId}
              aria-controls={navId}
              aria-expanded={popoverOpen || fallbackOpen}
              onClick={handleMenuClick}
            >
              <Menu size={15} aria-hidden="true" />
              <span>Menu</span>
            </button>
          </div>

          <nav
            id={navId}
            ref={navRef}
            aria-label="Navigasi Admin"
            popover="auto"
            className={`admin-nav${fallbackOpen ? " :popover-open" : ""}`}
            onToggle={(e) => {
              const nextState = (e.nativeEvent as ToggleEvent).newState;
              setPopoverOpen(nextState === "open");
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
                <X size={15} aria-hidden="true" />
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
                  <Icon size={15} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="admin-sidebar-foot">
            <div className="admin-sidebar-user">
              <span className="admin-sidebar-user-name" title={admin.fullName}>
                {admin.fullName}
              </span>
              <span className="admin-sidebar-user-email" title={admin.email}>
                {admin.email}
              </span>
            </div>

            <button
              type="button"
              className="admin-logout-btn"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              title={`Keluar (${admin.fullName})`}
            >
              <LogOut size={14} aria-hidden="true" />
              <span>{loggingOut ? "…" : "Keluar"}</span>
            </button>
          </div>
        </header>

        <main className="admin-main">{children}</main>
      </div>
    </AdminSessionContext.Provider>
  );
}
