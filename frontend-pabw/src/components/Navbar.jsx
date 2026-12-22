import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { roleLabel } from "../utils/format";

function navItemClass({ isActive }) {
  return `px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
    isActive
      ? "bg-slate-100 text-slate-900"
      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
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
    <header className="sticky top-0 z-50 bg-white border-b border-slate-200 no-print">
      <nav className="max-w-screen-2xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <span className="w-7 h-7 rounded-md bg-primary-700 text-white inline-flex items-center justify-center">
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
                  d="M12 21a9 9 0 009-9H3a9 9 0 009 9zM12 3v9m0 0l-4-4m4 4l4-4"
                />
              </svg>
            </span>
            <span className="text-sm font-semibold text-slate-900 tracking-tight">
              NusaChain
            </span>
          </Link>

          <div className="hidden lg:flex items-center gap-1">
            <NavLink to="/" end className={navItemClass}>
              Overview
            </NavLink>
            <NavLink to="/armada" className={navItemClass}>
              Armada
            </NavLink>
            <NavLink to="/gudang" className={navItemClass}>
              Stok Gudang
            </NavLink>
            <NavLink to="/aduan" className={navItemClass}>
              Aduan
            </NavLink>
            <NavLink to="/komoditas" className={navItemClass}>
              Komoditas &amp; Berita
            </NavLink>
            {isAdmin && (
              <NavLink to="/petugas" className={navItemClass}>
                Petugas
              </NavLink>
            )}
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-4 shrink-0">
          <div className="text-xs text-slate-600">
            <span className="font-medium text-slate-900">
              {user?.name || "Petugas"}
            </span>
            <span className="mx-1.5 text-slate-300">|</span>
            <span>{roleLabel(user?.role)}</span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="text-xs font-medium text-slate-600 hover:text-red-600 transition-colors cursor-pointer"
          >
            Keluar
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="lg:hidden p-2 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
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
        <div className="lg:hidden px-4 pb-3 pt-2 border-t border-slate-200 bg-white flex flex-col gap-1">
          <div className="px-3 py-2 mb-1 text-xs text-slate-600 bg-slate-50 rounded-md border border-slate-200">
            <div className="font-medium text-slate-900">{user?.name}</div>
            <div>
              {roleLabel(user?.role)}
              {user?.nip ? ` · ${user.nip}` : ""}
            </div>
          </div>
          <NavLink to="/" end className={navItemClass} onClick={() => setMenuOpen(false)}>
            Overview
          </NavLink>
          <NavLink to="/armada" className={navItemClass} onClick={() => setMenuOpen(false)}>
            Armada
          </NavLink>
          <NavLink to="/gudang" className={navItemClass} onClick={() => setMenuOpen(false)}>
            Stok Gudang
          </NavLink>
          <NavLink to="/aduan" className={navItemClass} onClick={() => setMenuOpen(false)}>
            Aduan
          </NavLink>
          <NavLink to="/komoditas" className={navItemClass} onClick={() => setMenuOpen(false)}>
            Komoditas &amp; Berita
          </NavLink>
          {isAdmin && (
            <NavLink to="/petugas" className={navItemClass} onClick={() => setMenuOpen(false)}>
              Petugas
            </NavLink>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 px-3 py-1.5 rounded-md text-left text-sm font-medium text-red-600 hover:bg-red-50 cursor-pointer"
          >
            Keluar
          </button>
        </div>
      )}
    </header>
  );
}
