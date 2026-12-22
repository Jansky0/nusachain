import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { roleLabel } from "../utils/format";

function navItemClass({ isActive }) {
  return `px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
    isActive
      ? "bg-white/15 text-white"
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
    <header className="sticky top-0 z-50 bg-[#0c4a6e] text-white border-b border-sky-950 shadow-xs no-print">
      <nav className="max-w-screen-2xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-7 h-7 rounded-md bg-white/15 border border-white/20 text-white inline-flex items-center justify-center">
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
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-semibold text-white tracking-tight">
                NusaChain
              </span>
              <span className="hidden xl:inline text-xs text-sky-200">
                Logistik &amp; Pangan Nasional
              </span>
            </div>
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

        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <div className="text-xs text-sky-100 text-right leading-tight">
            <div className="font-medium text-white">
              {user?.name || "Petugas"}
            </div>
            <div className="text-sky-200">
              {roleLabel(user?.role)}
              {user?.wilayah_kerja ? ` · ${user.wilayah_kerja}` : ""}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-red-600 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            Keluar
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="lg:hidden p-2 rounded-md border border-white/20 text-white hover:bg-white/10 cursor-pointer"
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
          <div className="px-3 py-2 mb-1 text-xs text-sky-100 bg-white/10 rounded-md border border-white/15">
            <div className="font-medium text-white">{user?.name}</div>
            <div className="text-sky-200">
              {roleLabel(user?.role)}
              {user?.wilayah_kerja ? ` · ${user.wilayah_kerja}` : ""}
              {user?.nip ? ` · NIP ${user.nip}` : ""}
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
            className="mt-1 px-3 py-1.5 rounded-md text-left text-sm font-medium text-red-200 hover:bg-red-600/30 cursor-pointer"
          >
            Keluar
          </button>
        </div>
      )}
    </header>
  );
}
