import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { aduanStatusBadge, formatRupiah } from "../utils/format";
import {
  KAWASAN_OPTIONS,
  defaultKawasanFromUser,
} from "../utils/indonesiaRegions";

const STATUS_OPTIONS = [
  "Menunggu Verifikasi",
  "Terverifikasi",
  "Ditindaklanjuti",
  "Ditolak",
];

export default function AduanPage() {
  const { user, canManageDisperindag } = useAuth();
  const [aduans, setAduans] = useState([]);
  const [search, setSearch] = useState("");
  const [kawasan, setKawasan] = useState(() => defaultKawasanFromUser(user));
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchAduans() {
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (kawasan) params.set("kawasan", kawasan);
        if (status) params.set("status", status);
        const query = params.toString() ? `?${params.toString()}` : "";
        const data = await apiRequest(`/aduan${query}`);
        if (!active) return;
        setAduans(Array.isArray(data) ? data : []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchAduans();

    return () => {
      active = false;
    };
  }, [search, kawasan, status, reloadKey]);

  async function handleDelete(item) {
    const confirmed = window.confirm(
      `Hapus tiket aduan ${item.kode_tiket} (${item.nama_komoditas})?`,
    );
    if (!confirmed) return;

    setError("");
    setMessage("");
    try {
      const res = await apiRequest(`/aduan/${item.id}`, { method: "DELETE" });
      setMessage(res?.message || "Tiket aduan berhasil dihapus.");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Aduan Harga</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Antrean verifikasi laporan harga dari aplikasi warga dan temuan lapangan.
          </p>
        </div>
        {canManageDisperindag ? (
          <Link
            to="/aduan/new"
            className="px-3.5 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium transition-colors"
          >
            Input temuan
          </Link>
        ) : (
          <span className="text-xs text-slate-500">
            Hanya baca (divalidasi oleh petugas Disperindag)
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
          placeholder="Cari kode tiket (#NC-0001), pelapor, pasar, atau provinsi..."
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
                <th className="px-4 py-3">Tiket</th>
                <th className="px-4 py-3">Pasar &amp; pelapor</th>
                <th className="px-4 py-3">Komoditas</th>
                <th className="px-4 py-3">Harga vs HET</th>
                <th className="px-4 py-3">Bukti</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Memuat data aduan...
                  </td>
                </tr>
              ) : aduans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada tiket aduan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                aduans.map((row) => {
                  const diff = Number(row.harga_dilaporkan) - Number(row.het_acuan);
                  return (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 whitespace-nowrap font-medium text-slate-700 tabular-nums">
                        {row.kode_tiket}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {row.lokasi_pasar}
                        </div>
                        <div className="text-xs text-slate-500">
                          {row.nama_pelapor} · {row.wilayah}
                          {row.provinsi ? `, ${row.provinsi}` : ""} ({row.kawasan})
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-800">
                        {row.nama_komoditas}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                        <div className="font-medium text-red-700">
                          {formatRupiah(row.harga_dilaporkan)}
                        </div>
                        <div className="text-xs text-slate-500">
                          HET {formatRupiah(row.het_acuan)}
                          {diff > 0 ? ` (+${formatRupiah(diff)})` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs">
                        {row.foto_url ? (
                          <a
                            href={row.foto_url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-primary-700 hover:underline"
                          >
                            Lihat
                          </a>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-md border ${aduanStatusBadge(
                            row.status_verifikasi,
                          )}`}
                        >
                          {row.status_verifikasi}
                        </span>
                        {row.verifier && (
                          <div className="text-xs text-slate-500 mt-0.5">
                            {row.verifier.name}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2 text-xs font-medium">
                        <Link
                          to={`/aduan/${row.id}`}
                          className="text-slate-700 hover:text-primary-700 hover:underline"
                        >
                          {canManageDisperindag ? "Periksa" : "Detail"}
                        </Link>
                        {canManageDisperindag && (
                          <>
                            <Link
                              to={`/aduan/${row.id}/edit`}
                              className="text-primary-700 hover:underline"
                            >
                              Edit
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleDelete(row)}
                              className="text-red-600 hover:underline cursor-pointer"
                            >
                              Hapus
                            </button>
                          </>
                        )}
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
