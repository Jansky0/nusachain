import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import {
  formatCoord,
  formatDate,
  kapalProgressBar,
  kapalStatusBadge,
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Armada Kapal</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Jadwal pelayaran Tol Laut &amp; perintis lintas perairan Indonesia.
          </p>
        </div>
        {canManageLogistik ? (
          <Link
            to="/armada/new"
            className="px-3.5 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium transition-colors"
          >
            Tambah kapal
          </Link>
        ) : (
          <span className="text-xs text-slate-500">
            Hanya baca (dikelola oleh petugas Logistik)
          </span>
        )}
      </div>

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

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kode, MMSI, nama kapal, trayek, perairan, atau muatan..."
          className="flex-1 min-w-[240px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-hidden focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
        />
        <select
          value={kawasan}
          onChange={(e) => setKawasan(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
        >
          {KAWASAN_OPTIONS.map((opt) => (
            <option key={opt.value || "all"} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
        >
          <option value="">Semua status</option>
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Kapal &amp; trayek</th>
                <th className="px-4 py-3">Rute &amp; perairan</th>
                <th className="px-4 py-3">Posisi &amp; kecepatan</th>
                <th className="px-4 py-3">Muatan</th>
                <th className="px-4 py-3">ETA &amp; gelombang</th>
                <th className="px-4 py-3">Progres</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Memuat data armada...
                  </td>
                </tr>
              ) : kapals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Belum ada data kapal untuk filter ini.
                  </td>
                </tr>
              ) : (
                kapals.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {item.nama_kapal}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {item.koridor_trayek ? `${item.koridor_trayek} · ` : ""}
                        {item.kawasan}
                      </div>
                      <div className="text-xs text-slate-400 tabular-nums">
                        {item.kode_kapal}
                        {item.mmsi ? ` · MMSI ${item.mmsi}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="text-slate-800">
                        {item.rute_asal} &rarr; {item.rute_tujuan}
                      </div>
                      <div className="text-xs text-slate-500">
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
                    <td className="px-4 py-3 min-w-[100px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full ${kapalProgressBar(
                              item.status_pelayaran,
                            )}`}
                            style={{ width: `${item.persentase_progres}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-500 tabular-nums">
                          {item.persentase_progres}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-md border ${kapalStatusBadge(
                          item.status_pelayaran,
                        )}`}
                      >
                        {item.status_pelayaran}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2 text-xs font-medium">
                      <Link
                        to={`/?vessel=${item.id}&kawasan=${encodeURIComponent(
                          item.kawasan || "",
                        )}`}
                        className="text-slate-700 hover:text-primary-700 hover:underline"
                      >
                        Peta
                      </Link>
                      {canManageLogistik && (
                        <>
                          <Link
                            to={`/armada/${item.id}/edit`}
                            className="text-primary-700 hover:underline"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="text-red-600 hover:underline cursor-pointer"
                          >
                            Hapus
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
