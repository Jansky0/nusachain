import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import {
  EditIcon,
  ExternalLinkIcon,
  GlobeIcon,
  PlusIcon,
  SearchIcon,
  ShieldAlertIcon,
  TrashIcon,
} from "../components/Icons";
import {
  aduanStatusBadge,
  formatRupiah,
  getInitials,
  statusDotColor,
} from "../utils/format";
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

  const countMenunggu = aduans.filter(
    (a) => a.status_verifikasi === "Menunggu Verifikasi",
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider uppercase text-primary-700">
            Pengawasan Harga Pasar
          </p>
          <h1 className="text-xl font-semibold text-slate-900 mt-0.5 tracking-tight">
            Aduan Harga
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Antrean verifikasi laporan harga dari aplikasi warga dan temuan lapangan.
          </p>
        </div>
        {canManageDisperindag ? (
          <Link to="/aduan/new" className="nc-btn-primary px-3.5 py-2 text-sm">
            <PlusIcon className="w-4 h-4" />
            Input temuan
          </Link>
        ) : (
          <span className="text-xs text-slate-500 bg-white border border-slate-200 px-3 py-1.5 rounded-lg">
            Hanya baca · divalidasi oleh petugas Disperindag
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
            placeholder="Cari kode tiket (#NC-0001), pelapor, pasar, atau provinsi..."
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

        <div className="hidden lg:flex items-center gap-1.5 pl-2 border-l border-slate-200 text-xs tabular-nums">
          <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
            {aduans.length} tiket
          </span>
          <span className="px-2 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80 font-medium">
            {countMenunggu} menunggu
          </span>
        </div>
      </div>

      <section className="nc-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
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
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Memuat data aduan...
                  </td>
                </tr>
              ) : aduans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada tiket aduan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                aduans.map((row) => {
                  const diff = Number(row.harga_dilaporkan) - Number(row.het_acuan);
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-200/80 text-xs font-semibold text-slate-700 tabular-nums">
                          {row.kode_tiket}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-primary-50 border border-primary-200/70 text-primary-700 text-xs font-semibold inline-flex items-center justify-center shrink-0">
                            {getInitials(row.nama_pelapor)}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {row.lokasi_pasar}
                            </div>
                            <div className="text-xs text-slate-500">
                              {row.nama_pelapor} · {row.wilayah}
                              {row.provinsi ? `, ${row.provinsi}` : ""} ({row.kawasan})
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-800">
                        {row.nama_komoditas}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                        <div className="font-semibold text-red-700">
                          {formatRupiah(row.harga_dilaporkan)}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                          <span>HET {formatRupiah(row.het_acuan)}</span>
                          {diff > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200/70 text-[11px] font-medium">
                              +{formatRupiah(diff)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {row.foto_url ? (
                          <a
                            href={row.foto_url}
                            target="_blank"
                            rel="noreferrer"
                            className="nc-btn-subtle"
                          >
                            <ExternalLinkIcon className="w-3 h-3" />
                            Lihat
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${aduanStatusBadge(
                            row.status_verifikasi,
                          )}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                              row.status_verifikasi,
                            )}`}
                          />
                          {row.status_verifikasi}
                        </span>
                        {row.verifier && (
                          <div className="text-[11px] text-slate-500 mt-1">
                            {row.verifier.name}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/aduan/${row.id}`}
                            className="nc-btn-subtle"
                          >
                            {canManageDisperindag ? "Periksa" : "Detail"}
                          </Link>
                          {canManageDisperindag && (
                            <>
                              <Link
                                to={`/aduan/${row.id}/edit`}
                                className="nc-btn-subtle"
                              >
                                <EditIcon className="w-3 h-3" />
                                Edit
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleDelete(row)}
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
