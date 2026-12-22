import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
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

function navItemClass({ isActive }) {
  return `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
    isActive
      ? "bg-white/15 text-white ring-1 ring-white/20"
      : "text-sky-100/85 hover:bg-white/10 hover:text-white"
  }`;
}

export default function Navbar() {
  const { token, user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!token) return null;

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    navigate("/login");
  }

  return (
    <header className="sticky top-0 z-50 bg-[#0c4a6e] text-white border-b border-sky-950/90 shadow-sm no-print">
      <nav className="max-w-screen-2xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
        <div className="flex items-center gap-5 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-8 h-8 rounded-lg bg-white/15 border border-white/25 text-white inline-flex items-center justify-center shadow-2xs">
              <AnchorIcon className="w-4 h-4" />
            </span>
            <div className="leading-tight">
              <div className="text-sm font-semibold text-white tracking-tight">
                NusaChain
              </div>
              <div className="hidden xl:block text-[11px] text-sky-200/90">
                Logistik &amp; Pangan 3T
              </div>
            </div>
          </Link>

          <div className="hidden lg:flex items-center gap-1">
            <NavLink to="/" end className={navItemClass}>
              <LayoutGridIcon className="w-3.5 h-3.5 opacity-90" />
              Overview
            </NavLink>
            <NavLink to="/armada" className={navItemClass}>
              <ShipIcon className="w-3.5 h-3.5 opacity-90" />
              Armada
            </NavLink>
            <NavLink to="/gudang" className={navItemClass}>
              <WarehouseIcon className="w-3.5 h-3.5 opacity-90" />
              Stok Gudang
            </NavLink>
            <NavLink to="/aduan" className={navItemClass}>
              <InboxAlertIcon className="w-3.5 h-3.5 opacity-90" />
              Aduan
            </NavLink>
            <NavLink to="/komoditas" className={navItemClass}>
              <TagIcon className="w-3.5 h-3.5 opacity-90" />
              Komoditas &amp; Berita
            </NavLink>
            {isAdmin && (
              <NavLink to="/petugas" className={navItemClass}>
                <UsersIcon className="w-3.5 h-3.5 opacity-90" />
                Petugas
              </NavLink>
            )}
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-3 shrink-0 pl-3 border-l border-white/15">
          <span className="w-8 h-8 rounded-full bg-white/15 border border-white/25 text-white text-xs font-semibold inline-flex items-center justify-center shrink-0">
            {getInitials(user?.name)}
          </span>
          <div className="text-xs text-sky-100 leading-tight max-w-[190px]">
            <div className="font-medium text-white truncate">
              {user?.name || "Petugas"}
            </div>
            <div className="text-sky-200/90 truncate">
              {roleLabel(user?.role)}
              {user?.wilayah_kerja ? ` · ${user.wilayah_kerja}` : ""}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-red-600 border border-white/15 hover:border-red-500 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <LogoutIcon className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="lg:hidden p-2 rounded-lg border border-white/20 text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Menu"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            {menuOpen ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 6h16M4 12h16M4 18h16"
              />
            )}
          </svg>
        </button>
      </nav>

      {menuOpen && (
        <div className="lg:hidden px-4 pb-3 pt-2 border-t border-sky-800 bg-[#0c4a6e] flex flex-col gap-1">
          <div className="px-3 py-2.5 mb-1 flex items-center gap-2.5 text-xs text-sky-100 bg-white/10 rounded-lg border border-white/15">
            <span className="w-8 h-8 rounded-full bg-white/15 border border-white/25 text-white font-semibold inline-flex items-center justify-center shrink-0">
              {getInitials(user?.name)}
            </span>
            <div className="min-w-0">
              <div className="font-medium text-white truncate">{user?.name}</div>
              <div className="text-sky-200 truncate">
                {roleLabel(user?.role)}
                {user?.wilayah_kerja ? ` · ${user.wilayah_kerja}` : ""}
              </div>
            </div>
          </div>
          <NavLink to="/" end className={navItemClass} onClick={() => setMenuOpen(false)}>
            <LayoutGridIcon className="w-4 h-4" />
            Overview
          </NavLink>
          <NavLink to="/armada" className={navItemClass} onClick={() => setMenuOpen(false)}>
            <ShipIcon className="w-4 h-4" />
            Armada
          </NavLink>
          <NavLink to="/gudang" className={navItemClass} onClick={() => setMenuOpen(false)}>
            <WarehouseIcon className="w-4 h-4" />
            Stok Gudang
          </NavLink>
          <NavLink to="/aduan" className={navItemClass} onClick={() => setMenuOpen(false)}>
            <InboxAlertIcon className="w-4 h-4" />
            Aduan
          </NavLink>
          <NavLink to="/komoditas" className={navItemClass} onClick={() => setMenuOpen(false)}>
            <TagIcon className="w-4 h-4" />
            Komoditas &amp; Berita
          </NavLink>
          {isAdmin && (
            <NavLink to="/petugas" className={navItemClass} onClick={() => setMenuOpen(false)}>
              <UsersIcon className="w-4 h-4" />
              Petugas
            </NavLink>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 inline-flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm font-medium text-red-200 hover:bg-red-600/30 transition-colors cursor-pointer"
          >
            <LogoutIcon className="w-4 h-4" />
            Keluar
          </button>
        </div>
      )}
    </header>
  );
}
