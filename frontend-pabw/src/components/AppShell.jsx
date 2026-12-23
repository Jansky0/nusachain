import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { getInitials, roleLabel } from "../utils/format";
import {
  AnchorIcon,
  InboxAlertIcon,
  LayoutGridIcon,
  LogoutIcon,
  ShipIcon,
  TagIcon,
  UsersIcon,
  WarehouseIcon,
} from "./Icons";

function sidebarLinkClass({ isActive }) {
  return `flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] transition-colors whitespace-nowrap ${
    isActive
      ? "bg-white/12 text-white font-medium"
      : "text-slate-300 hover:bg-white/6 hover:text-white"
  }`;
}

function resolveSectionTitle(pathname) {
  if (pathname === "/") return "Ringkasan & Peta";
  if (pathname.startsWith("/armada/new")) return "Armada Kapal / Tambah";
  if (pathname.startsWith("/armada/")) return "Armada Kapal / Edit";
  if (pathname.startsWith("/armada")) return "Armada Kapal";
  if (pathname.startsWith("/gudang")) return "Stok Gudang";
  if (pathname.startsWith("/aduan/new")) return "Aduan Harga / Tambah";
  if (pathname.endsWith("/edit") && pathname.startsWith("/aduan/"))
    return "Aduan Harga / Edit";
  if (pathname.startsWith("/aduan/")) return "Aduan Harga / Detail";
  if (pathname.startsWith("/aduan")) return "Aduan Harga";
  if (pathname.startsWith("/komoditas/new")) return "Komoditas & Berita / Tambah";
  if (pathname.startsWith("/komoditas/")) return "Komoditas & Berita / Edit";
  if (pathname.startsWith("/komoditas")) return "Komoditas & Berita";
  if (pathname.startsWith("/petugas/new")) return "Akun Petugas / Tambah";
  if (pathname.startsWith("/petugas/")) return "Akun Petugas / Edit";
  if (pathname.startsWith("/petugas")) return "Akun Petugas";
  return "Halaman";
}

function SidebarContent({ isAdmin, user, onNavigate, onLogout }) {
  return (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 flex items-center gap-2.5 border-b border-white/10 shrink-0">
        <AnchorIcon className="w-4.5 h-4.5 text-sky-300 shrink-0" />
        <div className="leading-tight min-w-0">
          <div className="text-sm font-semibold text-white tracking-tight">
            NusaChain
          </div>
          <div className="text-[11px] text-slate-400">Command Center</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        <div>
          <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400">
            Pemantauan
          </div>
          <div className="space-y-0.5">
            <NavLink to="/" end className={sidebarLinkClass} onClick={onNavigate}>
              <LayoutGridIcon className="w-4 h-4 shrink-0 opacity-85" />
              Ringkasan &amp; Peta
            </NavLink>
            <NavLink to="/armada" className={sidebarLinkClass} onClick={onNavigate}>
              <ShipIcon className="w-4 h-4 shrink-0 opacity-85" />
              Armada Kapal
            </NavLink>
            <NavLink to="/gudang" className={sidebarLinkClass} onClick={onNavigate}>
              <WarehouseIcon className="w-4 h-4 shrink-0 opacity-85" />
              Stok Gudang
            </NavLink>
          </div>
        </div>

        <div>
          <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400">
            Pengawasan Pasar
          </div>
          <div className="space-y-0.5">
            <NavLink to="/aduan" className={sidebarLinkClass} onClick={onNavigate}>
              <InboxAlertIcon className="w-4 h-4 shrink-0 opacity-85" />
              Aduan Harga
            </NavLink>
            <NavLink
              to="/komoditas"
              className={sidebarLinkClass}
              onClick={onNavigate}
            >
              <TagIcon className="w-4 h-4 shrink-0 opacity-85" />
              Komoditas &amp; Berita
            </NavLink>
          </div>
        </div>

        {isAdmin && (
          <div>
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400">
              Administrasi
            </div>
            <div className="space-y-0.5">
              <NavLink
                to="/petugas"
                className={sidebarLinkClass}
                onClick={onNavigate}
              >
                <UsersIcon className="w-4 h-4 shrink-0 opacity-85" />
                Akun Petugas
              </NavLink>
            </div>
          </div>
        )}
      </nav>

      <div className="p-3 border-t border-white/10 shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-white/10 text-white text-xs font-semibold inline-flex items-center justify-center shrink-0">
            {getInitials(user?.name)}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-xs font-medium text-white truncate">
              {user?.name || "Petugas"}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {roleLabel(user?.role)} · {user?.wilayah_kerja || "Nasional"}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Keluar"
            aria-label="Keluar"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <LogoutIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AppShell({ children }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  async function handleLogout() {
    setDrawerOpen(false);
    await logout();
    navigate("/login");
  }

  const sectionTitle = resolveSectionTitle(location.pathname);

  return (
    <div className="min-h-screen bg-[#f6f8fa] text-slate-900">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0c233c] text-slate-200 border-r border-slate-900/20 no-print">
        <SidebarContent
          isAdmin={isAdmin}
          user={user}
          onNavigate={() => {}}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-64 max-w-[85vw] bg-[#0c233c] text-slate-200 shadow-xl z-10">
            <SidebarContent
              isAdmin={isAdmin}
              user={user}
              onNavigate={() => setDrawerOpen(false)}
              onLogout={handleLogout}
            />
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="lg:pl-60 min-h-screen flex flex-col print-main">
        <header className="sticky top-0 z-40 h-14 bg-white border-b border-[#dfe4ea] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <Link
                to="/"
                className="text-slate-500 hover:text-slate-800 transition-colors hidden sm:inline"
              >
                NusaChain
              </Link>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-medium text-slate-900 truncate">
                {sectionTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0">
            <span className="hidden md:inline truncate max-w-[260px]">
              {user?.instansi || "Satgas Pangan & Tol Laut"}
            </span>
            <span className="hidden md:inline text-slate-300">·</span>
            <span className="font-medium text-slate-700">
              {user?.wilayah_kerja || "Nasional (Pusat)"}
            </span>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
