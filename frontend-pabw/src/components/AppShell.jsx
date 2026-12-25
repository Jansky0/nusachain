import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { getInitials, roleLabel } from "../utils/format";
import { BrandMark } from "./BrandMark";
import {
  ChevronRightIcon,
  FileTextIcon,
  InboxAlertIcon,
  LayoutGridIcon,
  LogoutIcon,
  PanelLeftCloseIcon,
  PanelLeftIcon,
  ShipIcon,
  TagIcon,
  UsersIcon,
  WarehouseIcon,
  XIcon,
} from "./Icons";

const SIDEBAR_STORAGE_KEY = "nusachain_sidebar_mode";
const VALID_MODES = ["expanded", "rail", "closed"];

function readInitialSidebarMode() {
  try {
    const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (VALID_MODES.includes(saved)) return saved;
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
  return "expanded";
}

function sidebarLinkClass({ isActive }) {
  return `flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-[13px] transition-colors whitespace-nowrap ${
    isActive
      ? "bg-white/[0.09] text-white font-medium shadow-[inset_2px_0_0_#38bdf8]"
      : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
  }`;
}

function railLinkClass({ isActive }) {
  return `relative w-10 h-10 mx-auto rounded-md flex items-center justify-center transition-colors ${
    isActive
      ? "bg-white/12 text-sky-300 shadow-[inset_2px_0_0_#38bdf8]"
      : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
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
  if (pathname.startsWith("/komoditas/new")) return "Komoditas & HET / Tambah";
  if (pathname.startsWith("/komoditas/")) return "Komoditas & HET / Edit";
  if (pathname.startsWith("/komoditas")) return "Komoditas & HET";
  if (pathname.startsWith("/berita")) return "Berita & Pengumuman";
  if (pathname.startsWith("/petugas/new")) return "Akun Petugas / Tambah";
  if (pathname.startsWith("/petugas/")) return "Akun Petugas / Edit";
  if (pathname.startsWith("/petugas")) return "Akun Petugas";
  if (pathname.startsWith("/audit-logs")) return "Audit Log Sistem";
  return "Halaman";
}

function ewsMeta(pulse) {
  if (pulse?.ews_level === "siaga_1") {
    return { label: "Siaga Krisis 1", dot: "bg-red-500", text: "text-red-300" };
  }
  if (pulse?.ews_level === "waspada") {
    return { label: "Waspada II", dot: "bg-amber-400", text: "text-amber-300" };
  }
  return { label: "Normal", dot: "bg-emerald-400", text: "text-emerald-300" };
}

function NavBadge({ text, tone = "neutral" }) {
  const toneClass =
    tone === "danger"
      ? "bg-red-500/20 text-red-200 border border-red-400/25"
      : tone === "warning"
        ? "bg-amber-500/20 text-amber-200 border border-amber-400/25"
        : "bg-white/10 text-slate-300 border border-white/10";
  return (
    <span
      className={`px-1.5 py-0.5 rounded text-[10px] leading-none font-medium tabular-nums shrink-0 ${toneClass}`}
    >
      {text}
    </span>
  );
}

function ExpandedSidebarContent({
  isAdmin,
  user,
  pulse,
  isMobile = false,
  onNavigate,
  onLogout,
  onMinimize,
  onClose,
}) {
  const ews = ewsMeta(pulse);
  const tertunda = Number(pulse?.kapal_tertunda ?? 0);
  const totalKapal = Number(pulse?.total_kapal ?? 0);
  const stokMin = pulse?.ketahanan_terendah_hari;
  const aduanMenunggu = Number(pulse?.aduan_menunggu ?? 0);
  const diatasHet = Number(pulse?.komoditas_diatas_het ?? 0);
  const maxDisparitas = Number(pulse?.max_disparitas_persen ?? 0);

  return (
    <div className="flex flex-col h-full">
      <div className="h-14 px-3.5 flex items-center justify-between gap-2 border-b border-white/10 shrink-0">
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 min-w-0">
          <BrandMark className="w-7 h-7 shrink-0" surface="dark" />
          <div className="leading-tight min-w-0">
            <div className="text-sm font-semibold text-white tracking-tight truncate">
              NusaChain
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Command Center
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-0.5 shrink-0">
          {!isMobile && (
            <button
              type="button"
              onClick={onMinimize}
              title="Kecilkan jadi ikon (Ctrl+B)"
              aria-label="Kecilkan sidebar jadi ikon"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <PanelLeftCloseIcon className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title={isMobile ? "Tutup menu" : "Tutup penuh sidebar"}
            aria-label={isMobile ? "Tutup menu" : "Tutup penuh sidebar"}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
        <div>
          <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400">
            Pemantauan
          </div>
          <div className="space-y-0.5">
            <NavLink to="/" end className={sidebarLinkClass} onClick={onNavigate}>
              <span className="flex items-center gap-2.5 min-w-0">
                <LayoutGridIcon className="w-4 h-4 shrink-0 opacity-90" />
                <span className="truncate">Ringkasan &amp; Peta</span>
              </span>
            </NavLink>

            <NavLink to="/armada" className={sidebarLinkClass} onClick={onNavigate}>
              <span className="flex items-center gap-2.5 min-w-0">
                <ShipIcon className="w-4 h-4 shrink-0 opacity-90" />
                <span className="truncate">Armada Kapal</span>
              </span>
              {pulse &&
                (tertunda > 0 ? (
                  <NavBadge text={`${tertunda} tunda`} tone="danger" />
                ) : (
                  <NavBadge text={String(totalKapal)} />
                ))}
            </NavLink>

            <NavLink to="/gudang" className={sidebarLinkClass} onClick={onNavigate}>
              <span className="flex items-center gap-2.5 min-w-0">
                <WarehouseIcon className="w-4 h-4 shrink-0 opacity-90" />
                <span className="truncate">Stok Gudang</span>
              </span>
              {stokMin != null && (
                <NavBadge
                  text={`${stokMin} hr`}
                  tone={stokMin < 4 ? "danger" : stokMin <= 7 ? "warning" : "neutral"}
                />
              )}
            </NavLink>
          </div>
        </div>

        <div className="border-t border-white/[0.07] pt-3">
          <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400">
            Pengawasan Pasar
          </div>
          <div className="space-y-0.5">
            <NavLink to="/aduan" className={sidebarLinkClass} onClick={onNavigate}>
              <span className="flex items-center gap-2.5 min-w-0">
                <InboxAlertIcon className="w-4 h-4 shrink-0 opacity-90" />
                <span className="truncate">Aduan Harga</span>
              </span>
              {aduanMenunggu > 0 && (
                <NavBadge text={String(aduanMenunggu)} tone="warning" />
              )}
            </NavLink>

            <NavLink
              to="/komoditas"
              className={sidebarLinkClass}
              onClick={onNavigate}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <TagIcon className="w-4 h-4 shrink-0 opacity-90" />
                <span className="truncate">Komoditas &amp; HET</span>
              </span>
              {diatasHet > 0 && (
                <NavBadge text={`${diatasHet} >HET`} tone="neutral" />
              )}
            </NavLink>

            <NavLink
              to="/berita"
              className={sidebarLinkClass}
              onClick={onNavigate}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <FileTextIcon className="w-4 h-4 shrink-0 opacity-90" />
                <span className="truncate">Berita &amp; Pengumuman</span>
              </span>
            </NavLink>
          </div>
        </div>

        {isAdmin && (
          <div className="border-t border-white/[0.07] pt-3">
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400">
              Administrasi
            </div>
            <div className="space-y-0.5">
              <NavLink
                to="/petugas"
                className={sidebarLinkClass}
                onClick={onNavigate}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <UsersIcon className="w-4 h-4 shrink-0 opacity-90" />
                  <span className="truncate">Akun Petugas</span>
                </span>
              </NavLink>
              <NavLink
                to="/audit-logs"
                className={sidebarLinkClass}
                onClick={onNavigate}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <FileTextIcon className="w-4 h-4 shrink-0 opacity-90" />
                  <span className="truncate">Audit Log</span>
                </span>
              </NavLink>
            </div>
          </div>
        )}
      </nav>

      {/* Recessed Live Operational Status Card */}
      {pulse && (
        <div className="mx-3 mb-3 p-3 rounded-lg bg-[#081829] border border-white/10 text-xs shrink-0 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className={`w-2 h-2 rounded-full ${ews.dot}`} />
              <span className={ews.text}>{ews.label}</span>
            </span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              Ombak {Number(pulse.max_gelombang ?? 0).toFixed(1)} m
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.07] tabular-nums">
            <div>
              <div className="text-[10px] text-slate-400">Stok terendah</div>
              <div className="text-slate-100 font-semibold mt-0.5">
                {pulse.ketahanan_terendah_hari ?? 0} hari
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Selisih HET</div>
              <div
                className={`font-semibold mt-0.5 ${
                  maxDisparitas > 15 ? "text-red-300" : "text-slate-100"
                }`}
              >
                +{maxDisparitas.toFixed(1)}%
              </div>
            </div>
          </div>

          {pulse.next_vessel && (
            <Link
              to={`/?vessel=${pulse.next_vessel.id}&kawasan=${encodeURIComponent(
                pulse.next_vessel.kawasan || "",
              )}`}
              onClick={onNavigate}
              className="block pt-2 border-t border-white/[0.07] text-[11px] text-sky-300 hover:text-sky-200 truncate"
            >
              Pantau: {pulse.next_vessel.nama_kapal} &rarr;
            </Link>
          )}
        </div>
      )}

      {/* Recessed Officer Profile Dock */}
      <div className="p-3 bg-[#091b2e] border-t border-white/10 shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-white/10 border border-white/15 text-white text-xs font-semibold inline-flex items-center justify-center shrink-0">
            {getInitials(user?.name)}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-xs font-medium text-white truncate">
              {user?.name || "Petugas"}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {roleLabel(user?.role)} · {user?.wilayah_kerja || "Nasional"}
            </div>
            {user?.nip && (
              <div className="text-[10px] text-slate-500 tabular-nums truncate mt-0.5">
                NIP {user.nip}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Keluar"
            aria-label="Keluar"
            className="p-1.5 rounded-md text-slate-400 hover:text-red-200 hover:bg-red-500/15 transition-colors cursor-pointer shrink-0"
          >
            <LogoutIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function RailSidebarContent({
  isAdmin,
  user,
  pulse,
  onLogout,
  onExpand,
  onClose,
}) {
  const ews = ewsMeta(pulse);
  const tertunda = Number(pulse?.kapal_tertunda ?? 0);
  const stokMin = pulse?.ketahanan_terendah_hari;
  const aduanMenunggu = Number(pulse?.aduan_menunggu ?? 0);

  return (
    <div className="flex flex-col h-full">
      <div className="h-14 border-b border-white/10 flex items-center justify-center shrink-0">
        <button
          type="button"
          onClick={onExpand}
          title="Perlebar sidebar (Ctrl+B)"
          aria-label="Perlebar sidebar"
          className="group w-10 h-10 rounded-md flex items-center justify-center text-sky-300 hover:bg-white/10 transition-colors cursor-pointer"
        >
          <BrandMark className="w-7 h-7 group-hover:hidden" surface="dark" />
          <ChevronRightIcon className="w-4.5 h-4.5 hidden group-hover:block text-white" />
        </button>
      </div>

      <nav className="flex-1 py-4 space-y-2 overflow-y-auto">
        <NavLink
          to="/"
          end
          className={railLinkClass}
          title="Ringkasan & Peta"
        >
          <LayoutGridIcon className="w-4.5 h-4.5" />
        </NavLink>

        <NavLink
          to="/armada"
          className={railLinkClass}
          title={
            tertunda > 0
              ? `Armada Kapal (${tertunda} tertunda cuaca)`
              : "Armada Kapal"
          }
        >
          <ShipIcon className="w-4.5 h-4.5" />
          {tertunda > 0 && (
            <span className="w-2 h-2 rounded-full bg-red-500 absolute top-1.5 right-1.5 ring-2 ring-[#0c233c]" />
          )}
        </NavLink>

        <NavLink
          to="/gudang"
          className={railLinkClass}
          title={
            stokMin != null
              ? `Stok Gudang (terendah ${stokMin} hari)`
              : "Stok Gudang"
          }
        >
          <WarehouseIcon className="w-4.5 h-4.5" />
          {stokMin != null && stokMin < 4 && (
            <span className="w-2 h-2 rounded-full bg-red-500 absolute top-1.5 right-1.5 ring-2 ring-[#0c233c]" />
          )}
        </NavLink>

        <div className="mx-3 my-2 border-t border-white/[0.08]" />

        <NavLink
          to="/aduan"
          className={railLinkClass}
          title={
            aduanMenunggu > 0
              ? `Aduan Harga (${aduanMenunggu} menunggu verifikasi)`
              : "Aduan Harga"
          }
        >
          <InboxAlertIcon className="w-4.5 h-4.5" />
          {aduanMenunggu > 0 && (
            <span className="w-2 h-2 rounded-full bg-amber-400 absolute top-1.5 right-1.5 ring-2 ring-[#0c233c]" />
          )}
        </NavLink>

        <NavLink
          to="/komoditas"
          className={railLinkClass}
          title="Komoditas & HET"
        >
          <TagIcon className="w-4.5 h-4.5" />
        </NavLink>

        <NavLink
          to="/berita"
          className={railLinkClass}
          title="Berita & Pengumuman"
        >
          <FileTextIcon className="w-4.5 h-4.5" />
        </NavLink>

        {isAdmin && (
          <>
            <div className="mx-3 my-2 border-t border-white/[0.08]" />
            <NavLink
              to="/petugas"
              className={railLinkClass}
              title="Akun Petugas"
            >
              <UsersIcon className="w-4.5 h-4.5" />
            </NavLink>
            <NavLink
              to="/audit-logs"
              className={railLinkClass}
              title="Audit Log"
            >
              <FileTextIcon className="w-4.5 h-4.5" />
            </NavLink>
          </>
        )}
      </nav>

      <div className="py-3 bg-[#091b2e] border-t border-white/10 flex flex-col items-center gap-2.5 shrink-0">
        {pulse && (
          <span
            className={`w-2.5 h-2.5 rounded-full ${ews.dot}`}
            title={`${ews.label} · Ombak maks ${Number(
              pulse.max_gelombang ?? 0,
            ).toFixed(1)} m`}
          />
        )}
        <button
          type="button"
          onClick={onClose}
          title="Tutup penuh sidebar"
          aria-label="Tutup penuh sidebar"
          className="w-9 h-9 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <XIcon className="w-4 h-4" />
        </button>
        <span
          title={`${user?.name || "Petugas"} · ${roleLabel(user?.role)}`}
          className="w-8 h-8 rounded-full bg-white/10 border border-white/15 text-white text-xs font-semibold inline-flex items-center justify-center"
        >
          {getInitials(user?.name)}
        </span>
        <button
          type="button"
          onClick={onLogout}
          title="Keluar"
          aria-label="Keluar"
          className="w-9 h-9 rounded-md flex items-center justify-center text-slate-400 hover:text-red-200 hover:bg-red-500/15 transition-colors cursor-pointer"
        >
          <LogoutIcon className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default function AppShell({ children }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarMode, setSidebarMode] = useState(readInitialSidebarMode);
  const [pulse, setPulse] = useState(null);

  function updateSidebarMode(nextMode) {
    setSidebarMode(nextMode);
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage errors
    }
  }

  // Ctrl+B / Cmd+B toggles expanded <-> rail (or reopens if closed)
  useEffect(() => {
    function onKeyDown(event) {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() !== "b") return;
      event.preventDefault();
      setSidebarMode((prev) => {
        const next = prev === "expanded" ? "rail" : "expanded";
        try {
          window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next);
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Refresh lightweight live telemetry counts on navigation
  useEffect(() => {
    let active = true;
    apiRequest("/command-center")
      .then((data) => {
        if (active) setPulse(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname]);

  async function handleLogout() {
    setDrawerOpen(false);
    await logout();
    navigate("/login");
  }

  const sectionTitle = resolveSectionTitle(location.pathname);
  const ews = ewsMeta(pulse);

  const mainPaddingClass =
    sidebarMode === "expanded"
      ? "lg:pl-64"
      : sidebarMode === "rail"
        ? "lg:pl-16"
        : "lg:pl-0";

  function handleTopbarToggle() {
    if (sidebarMode === "expanded") {
      updateSidebarMode("rail");
    } else {
      updateSidebarMode("expanded");
    }
  }

  return (
    <div className="min-h-screen bg-[#eaeff5] text-slate-900">
      {/* Desktop Fixed Sidebar (expanded / rail / closed) */}
      {sidebarMode !== "closed" && (
        <aside
          className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 left-0 z-40 bg-[#0c233c] text-slate-200 border-r border-slate-950/30 transition-[width] duration-200 ease-out no-print ${
            sidebarMode === "expanded" ? "w-64" : "w-16"
          }`}
        >
          {sidebarMode === "expanded" ? (
            <ExpandedSidebarContent
              isAdmin={isAdmin}
              user={user}
              pulse={pulse}
              onNavigate={() => {}}
              onLogout={handleLogout}
              onMinimize={() => updateSidebarMode("rail")}
              onClose={() => updateSidebarMode("closed")}
            />
          ) : (
            <RailSidebarContent
              isAdmin={isAdmin}
              user={user}
              pulse={pulse}
              onLogout={handleLogout}
              onExpand={() => updateSidebarMode("expanded")}
              onClose={() => updateSidebarMode("closed")}
            />
          )}
        </aside>
      )}

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-64 max-w-[85vw] bg-[#0c233c] text-slate-200 shadow-xl z-10">
            <ExpandedSidebarContent
              isAdmin={isAdmin}
              user={user}
              pulse={pulse}
              isMobile
              onNavigate={() => setDrawerOpen(false)}
              onLogout={handleLogout}
              onMinimize={() => {}}
              onClose={() => setDrawerOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`min-h-screen flex flex-col transition-[padding] duration-200 ease-out print-main ${mainPaddingClass}`}
      >
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#b8c4d4] shadow-[0_1px_3px_rgba(15,23,42,0.07)] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile drawer toggle */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <PanelLeftIcon className="w-4 h-4" />
            </button>

            {/* Desktop sidebar toggle (shows prominent "Menu" button when closed) */}
            <button
              type="button"
              onClick={handleTopbarToggle}
              title={
                sidebarMode === "expanded"
                  ? "Kecilkan sidebar (Ctrl+B)"
                  : "Buka sidebar (Ctrl+B)"
              }
              aria-label={
                sidebarMode === "expanded"
                  ? "Kecilkan sidebar"
                  : "Buka sidebar"
              }
              className="hidden lg:inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 text-xs font-medium transition-colors cursor-pointer shrink-0"
            >
              <PanelLeftIcon className="w-4 h-4" />
              {sidebarMode === "closed" && <span>Menu</span>}
            </button>

            {sidebarMode === "closed" && (
              <Link
                to="/"
                className="hidden lg:inline-flex items-center gap-2 pr-2.5 mr-0.5 border-r border-slate-200 shrink-0"
              >
                <BrandMark className="w-6 h-6" surface="light" roundedClass="rounded-[5px]" />
                <span className="text-sm font-semibold text-slate-900 tracking-tight">
                  NusaChain
                </span>
              </Link>
            )}

            <div className="flex items-center gap-2 text-sm min-w-0">
              {sidebarMode !== "closed" && (
                <>
                  <Link
                    to="/"
                    className="text-slate-500 hover:text-slate-800 transition-colors hidden sm:inline"
                  >
                    NusaChain
                  </Link>
                  <span className="text-slate-300 hidden sm:inline">/</span>
                </>
              )}
              <span className="font-medium text-slate-900 truncate">
                {sectionTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0">
            {pulse && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-600">
                <span className={`w-1.5 h-1.5 rounded-full ${ews.dot}`} />
                <span className="font-medium">{ews.label}</span>
              </span>
            )}
            <span className="hidden sm:inline text-slate-300">·</span>
            <span className="hidden md:inline truncate max-w-[230px]">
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
