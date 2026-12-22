import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import {
  EditIcon,
  GlobeIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShipIcon,
  TrashIcon,
} from "../components/Icons";
import {
  formatCoord,
  formatDate,
  kapalProgressBar,
  kapalStatusBadge,
  statusDotColor,
} from "../utils/format";
import {
  KAWASAN_OPTIONS,
  defaultKawasanFromUser,
} from "../utils/indonesiaRegions";

const STATUS_OPTIONS = ["Berlayar", "Tertunda Cuaca", "Bersandar"];

export default function ArmadaPage() {
  const { user, canManageLogistik } = useAuth();
  const [kapals, setKapals] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [kawasan, setKawasan] = useState(() => defaultKawasanFromUser(user));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchKapals() {
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (status) params.set("status", status);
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
  }, [search, status, kawasan, reloadKey]);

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

  const countTertunda = kapals.filter(
    (k) => k.status_pelayaran === "Tertunda Cuaca",
  ).length;
  const countBerlayar = kapals.filter(
    (k) => k.status_pelayaran === "Berlayar",
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider uppercase text-primary-700">
            Operasional Maritim &amp; Tol Laut
          </p>
          <h1 className="text-xl font-semibold text-slate-900 mt-0.5 tracking-tight">
            Armada Kapal
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Jadwal pelayaran Tol Laut &amp; perintis lintas perairan Indonesia.
          </p>
        </div>
        {canManageLogistik ? (
          <Link to="/armada/new" className="nc-btn-primary px-3.5 py-2 text-sm">
            <PlusIcon className="w-4 h-4" />
            Tambah kapal
          </Link>
        ) : (
          <span className="text-xs text-slate-500 bg-white border border-slate-200 px-3 py-1.5 rounded-lg">
            Hanya baca · dikelola oleh petugas Logistik
          </span>
        )}
      </div>

      {message && (
        <div className="p-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl">
          {message}
        </div>
      )}

      {error && (
        <div className="p-3 flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl">
          <ShieldAlertIcon className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="nc-toolbar p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[230px]">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, MMSI, nama kapal, trayek, atau perairan..."
            className="nc-input w-full pl-9 pr-3 py-2"
          />
        </div>
        <div className="relative">
          <GlobeIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={kawasan}
            onChange={(e) => setKawasan(e.target.value)}
            className="nc-select pl-9 pr-3 py-2"
          >
            {KAWASAN_OPTIONS.map((opt) => (
              <option key={opt.value || "all"} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="nc-select px-3 py-2"
        >
          <option value="">Semua status</option>
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>

        <div className="hidden xl:flex items-center gap-1.5 pl-2 border-l border-slate-200 text-xs tabular-nums">
          <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
            {kapals.length} total
          </span>
          <span className="px-2 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200/80 font-medium">
            {countBerlayar} berlayar
          </span>
          <span className="px-2 py-1 rounded-full bg-red-50 text-red-700 border border-red-200/80 font-medium">
            {countTertunda} tertunda
          </span>
        </div>
      </div>

      <section className="nc-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Kapal &amp; trayek</th>
                <th className="px-4 py-3">Rute &amp; perairan</th>
                <th className="px-4 py-3">Posisi &amp; laju</th>
                <th className="px-4 py-3">Muatan</th>
                <th className="px-4 py-3">ETA &amp; ombak</th>
                <th className="px-4 py-3">Progres</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Memuat data armada...
                  </td>
                </tr>
              ) : kapals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Belum ada data kapal untuk filter ini.
                  </td>
                </tr>
              ) : (
                kapals.map((item) => {
                  const isDelayed = item.status_pelayaran === "Tertunda Cuaca";
                  const isDocked = item.status_pelayaran === "Bersandar";
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center shrink-0 mt-0.5 ${
                              isDelayed
                                ? "bg-red-50 text-red-600 border-red-200/70"
                                : isDocked
                                  ? "bg-emerald-50 text-emerald-600 border-emerald-200/70"
                                  : "bg-sky-50 text-sky-700 border-sky-200/70"
                            }`}
                          >
                            <ShipIcon className="w-4 h-4" />
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {item.nama_kapal}
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              {item.koridor_trayek ? `${item.koridor_trayek} · ` : ""}
                              {item.kawasan}
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {item.kode_kapal}
                              {item.mmsi ? ` · MMSI ${item.mmsi}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-medium text-slate-800">
                          {item.rute_asal} &rarr; {item.rute_tujuan}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.pelabuhan_transit
                            ? `Transit: ${item.pelabuhan_transit}`
                            : "Langsung"}
                          {item.lokasi_perairan ? ` · ${item.lokasi_perairan}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                        <div className="text-slate-800 font-medium">
                          {Number(item.kecepatan_knot ?? 0).toFixed(1)} kn ·{" "}
                          {item.haluan_derajat ?? 0}°
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatCoord(item.latitude, item.longitude)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 max-w-[200px]">
                        <div className="truncate text-slate-800">
                          {item.muatan_utama}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {Number(item.kapasitas_ton).toLocaleString("id-ID")} ton
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                        <div className="text-slate-800 font-medium">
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
                      <td className="px-4 py-3.5 min-w-[115px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                            <div
                              className={`h-2 rounded-full transition-[width] duration-300 ${kapalProgressBar(
                                item.status_pelayaran,
                              )}`}
                              style={{ width: `${item.persentase_progres}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium text-slate-600 tabular-nums w-8 text-right">
                            {item.persentase_progres}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${kapalStatusBadge(
                            item.status_pelayaran,
                          )}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                              item.status_pelayaran,
                            )}`}
                          />
                          {item.status_pelayaran}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/?vessel=${item.id}&kawasan=${encodeURIComponent(
                              item.kawasan || "",
                            )}`}
                            className="nc-btn-subtle"
                          >
                            <MapPinIcon className="w-3 h-3" />
                            Peta
                          </Link>
                          {canManageLogistik && (
                            <>
                              <Link
                                to={`/armada/${item.id}/edit`}
                                className="nc-btn-subtle"
                              >
                                <EditIcon className="w-3 h-3" />
                                Edit
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleDelete(item)}
                                className="nc-btn-danger-subtle"
                              >
                                <TrashIcon className="w-3 h-3" />
                                Hapus
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
