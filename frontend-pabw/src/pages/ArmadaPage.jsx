import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { PlusIcon, SearchIcon } from "../components/Icons";
import ShippingNoticeModal from "../components/ShippingNoticeModal";
import {
  formatCoord,
  formatDate,
  kapalProgressBar,
  statusDotColor,
} from "../utils/format";
import {
  KAWASAN_OPTIONS,
  defaultKawasanFromUser,
} from "../utils/indonesiaRegions";

const STATUS_TABS = [
  { value: "", label: "Semua" },
  { value: "Berlayar", label: "Berlayar" },
  { value: "Tertunda Cuaca", label: "Tertunda Cuaca" },
  { value: "Bersandar", label: "Bersandar" },
];

export default function ArmadaPage() {
  const { user, canManageLogistik } = useAuth();
  const [kapals, setKapals] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [kawasan, setKawasan] = useState(() => defaultKawasanFromUser(user));
  const [loading, setLoading] = useState(true);
  const [noticeVessel, setNoticeVessel] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchKapals() {
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (kawasan) params.set("kawasan", kawasan);
        const query = params.toString() ? `?${params.toString()}` : "";
        const data = await apiRequest(`/logistik${query}`);
        if (!active) return;
        setKapals(Array.isArray(data) ? data : []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchKapals();

    return () => {
      active = false;
    };
  }, [search, kawasan, reloadKey]);

  async function handleDelete(item) {
    const confirmed = window.confirm(
      `Hapus data kapal "${item.nama_kapal}" (${item.kode_kapal})?`,
    );
    if (!confirmed) return;

    setError("");
    setMessage("");
    try {
      const res = await apiRequest(`/logistik/${item.id}`, { method: "DELETE" });
      setMessage(res?.message || "Data kapal berhasil dihapus.");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  const visibleKapals = status
    ? kapals.filter((k) => k.status_pelayaran === status)
    : kapals;

  function tabCount(value) {
    if (!value) return kapals.length;
    return kapals.filter((k) => k.status_pelayaran === value).length;
  }

  const totalBerlayar = tabCount("Berlayar");
  const totalTertunda = tabCount("Tertunda Cuaca");
  const maxWaveHeight = kapals.reduce(
    (max, k) => Math.max(max, Number(k.tinggi_gelombang_m || 0)),
    0,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 tracking-tight">
            Armada Kapal
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Jadwal pelayaran Tol Laut &amp; perintis lintas perairan Indonesia.
          </p>
        </div>
        {canManageLogistik ? (
          <Link to="/armada/new" className="nc-btn-primary px-3.5 py-2 text-sm">
            <PlusIcon className="w-4 h-4" />
            Tambah kapal
          </Link>
        ) : (
          <span className="text-xs text-slate-500">
            Hanya baca · dikelola petugas Logistik
          </span>
        )}
      </div>

      <section className="nc-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#e5e9ef]">
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Total armada</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {kapals.length}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Sedang berlayar</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {totalBerlayar}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Tertunda cuaca</div>
          <div
            className={`font-display text-2xl font-bold mt-1 tabular-nums ${
              totalTertunda > 0 ? "text-red-700" : "text-slate-950"
            }`}
          >
            {totalTertunda}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Gelombang tertinggi</div>
          <div
            className={`font-display text-2xl font-bold mt-1 tabular-nums ${
              maxWaveHeight >= 2.5 ? "text-red-700" : "text-slate-950"
            }`}
          >
            {maxWaveHeight.toFixed(1)} m
          </div>
        </div>
      </section>

      {message && (
        <div className="p-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md">
          {message}
        </div>
      )}

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
          {error}
        </div>
      )}

      <section className="nc-card overflow-hidden">
        {/* Integrated Table Header Toolbar */}
        <div className="px-4 py-3 border-b border-[#e5e9ef] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1">
            {STATUS_TABS.map((tab) => {
              const active = status === tab.value;
              return (
                <button
                  key={tab.value || "all"}
                  type="button"
                  onClick={() => setStatus(tab.value)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {tab.label}{" "}
                  <span
                    className={`ml-1 tabular-nums ${
                      active ? "text-slate-300" : "text-slate-400"
                    }`}
                  >
                    {tabCount(tab.value)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kapal, MMSI, trayek..."
                className="nc-input w-full pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <select
              value={kawasan}
              onChange={(e) => setKawasan(e.target.value)}
              className="nc-select px-2.5 py-1.5 text-xs"
            >
              {KAWASAN_OPTIONS.map((opt) => (
                <option key={opt.value || "all"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50/80 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Kapal &amp; trayek</th>
                <th className="px-4 py-2.5">Rute &amp; perairan</th>
                <th className="px-4 py-2.5">Posisi &amp; laju</th>
                <th className="px-4 py-2.5">Muatan</th>
                <th className="px-4 py-2.5">ETA &amp; ombak</th>
                <th className="px-4 py-2.5">Progres</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500 text-sm"
                  >
                    Memuat data armada...
                  </td>
                </tr>
              ) : visibleKapals.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500 text-sm"
                  >
                    Belum ada data kapal untuk filter ini.
                  </td>
                </tr>
              ) : (
                visibleKapals.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {item.nama_kapal}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {item.koridor_trayek ? `${item.koridor_trayek} · ` : ""}
                        {item.kawasan} · {item.kode_kapal}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="text-slate-800">
                        {item.rute_asal} &rarr; {item.rute_tujuan}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.pelabuhan_transit
                          ? `Transit: ${item.pelabuhan_transit}`
                          : "Langsung"}
                        {item.lokasi_perairan ? ` · ${item.lokasi_perairan}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      <div className="text-slate-800">
                        {Number(item.kecepatan_knot ?? 0).toFixed(1)} kn ·{" "}
                        {item.haluan_derajat ?? 0}°
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatCoord(item.latitude, item.longitude)}
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-[200px]">
                      <div className="truncate text-slate-800">
                        {item.muatan_utama}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {Number(item.kapasitas_ton).toLocaleString("id-ID")} ton
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      <div className="text-slate-800">
                        {formatDate(item.eta_tiba)}
                      </div>
                      <div
                        className={`text-xs ${
                          Number(item.tinggi_gelombang_m) >= 2.5
                            ? "text-red-700 font-medium"
                            : "text-slate-500"
                        }`}
                      >
                        Ombak {Number(item.tinggi_gelombang_m).toFixed(1)} m
                      </div>
                    </td>
                    <td className="px-4 py-3 min-w-[110px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full transition-[width] duration-300 ${kapalProgressBar(
                              item.status_pelayaran,
                            )}`}
                            style={{ width: `${item.persentase_progres}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-600 tabular-nums w-8 text-right">
                          {item.persentase_progres}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          item.status_pelayaran === "Tertunda Cuaca"
                            ? "text-red-700 font-medium"
                            : "text-slate-700"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                            item.status_pelayaran,
                          )}`}
                        />
                        {item.status_pelayaran}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/?vessel=${item.id}&kawasan=${encodeURIComponent(
                            item.kawasan || "",
                          )}`}
                          className="nc-btn-subtle"
                        >
                          Peta
                        </Link>
                        <button
                          type="button"
                          onClick={() => setNoticeVessel(item)}
                          title="Terbitkan berita Info Pelayaran tanpa ubah harga"
                          className="nc-btn-subtle"
                        >
                          Info
                        </button>
                        {canManageLogistik && (
                          <>
                            <Link
                              to={`/armada/${item.id}/edit`}
                              className="nc-btn-subtle"
                            >
                              Edit
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="nc-btn-danger-subtle"
                            >
                              Hapus
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ShippingNoticeModal
        key={noticeVessel?.id || "closed"}
        kapal={noticeVessel}
        onClose={() => setNoticeVessel(null)}
        onPublished={(created) =>
          setMessage(
            `Berita "${created.judul}" berhasil diterbitkan sebagai Info Pelayaran.`,
          )
        }
      />
    </div>
  );
}
