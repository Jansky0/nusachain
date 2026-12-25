import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { PlusIcon, SearchIcon } from "../components/Icons";
import { formatRupiah, statusDotColor } from "../utils/format";
import {
  KAWASAN_OPTIONS,
  defaultKawasanFromUser,
} from "../utils/indonesiaRegions";

const STATUS_TABS = [
  { value: "", label: "Semua" },
  { value: "Menunggu Verifikasi", label: "Menunggu" },
  { value: "Terverifikasi", label: "Terverifikasi" },
  { value: "Ditindaklanjuti", label: "Ditindaklanjuti" },
  { value: "Ditolak", label: "Ditolak" },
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
  }, [search, kawasan, reloadKey]);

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

  const visibleAduans = status
    ? aduans.filter((a) => a.status_verifikasi === status)
    : aduans;

  function tabCount(value) {
    if (!value) return aduans.length;
    return aduans.filter((a) => a.status_verifikasi === value).length;
  }

  const menungguCount = tabCount("Menunggu Verifikasi");
  const selesaiCount =
    tabCount("Terverifikasi") + tabCount("Ditindaklanjuti");
  const avgSelisihRows = aduans.filter((a) => a.het_acuan != null);
  const avgSelisih =
    avgSelisihRows.length > 0
      ? Math.round(
          avgSelisihRows.reduce(
            (sum, a) =>
              sum +
              Math.max(
                0,
                Number(a.harga_dilaporkan || 0) - Number(a.het_acuan || 0),
              ),
            0,
          ) / avgSelisihRows.length,
        )
      : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 tracking-tight">
            Aduan Harga
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Antrean verifikasi laporan harga dari aplikasi warga dan temuan lapangan.
          </p>
        </div>
        {canManageDisperindag ? (
          <Link to="/aduan/new" className="nc-btn-primary px-3.5 py-2 text-sm">
            <PlusIcon className="w-4 h-4" />
            Input temuan
          </Link>
        ) : (
          <span className="text-xs text-slate-500">
            Hanya baca · divalidasi petugas Disperindag
          </span>
        )}
      </div>

      <section className="nc-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-300">
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Total tiket masuk</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {aduans.length}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Menunggu verifikasi</div>
          <div
            className={`font-display text-2xl font-bold mt-1 tabular-nums ${
              menungguCount > 0 ? "text-amber-700" : "text-slate-950"
            }`}
          >
            {menungguCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">
            Terverifikasi &amp; tindak lanjut
          </div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {selesaiCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Rata-rata selisih HET</div>
          <div className="font-display text-2xl font-bold text-red-700 mt-1 tabular-nums">
            +{formatRupiah(avgSelisih)}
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

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
            <div className="relative flex-1 min-w-0 sm:w-64">
              <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari #NC-0001, pelapor, pasar..."
                className="nc-input w-full pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <select
              value={kawasan}
              onChange={(e) => setKawasan(e.target.value)}
              className="nc-select w-full sm:w-auto max-w-full px-2.5 py-1.5 text-xs"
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
                <th className="px-4 py-2.5">Tiket</th>
                <th className="px-4 py-2.5">Pasar &amp; pelapor</th>
                <th className="px-4 py-2.5">Komoditas</th>
                <th className="px-4 py-2.5">Harga vs HET</th>
                <th className="px-4 py-2.5">Bukti</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Memuat data aduan...
                  </td>
                </tr>
              ) : visibleAduans.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Tidak ada tiket aduan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                visibleAduans.map((row) => {
                  const hasAcuan = row.het_acuan != null;
                  const diff = hasAcuan
                    ? Number(row.harga_dilaporkan) - Number(row.het_acuan)
                    : null;
                  const jenisLabel = row.jenis_harga_acuan || "HET";
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap text-xs font-medium text-slate-600 tabular-nums">
                        {row.kode_tiket}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {row.lokasi_pasar}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {row.nama_pelapor}
                          {row.no_telepon_pelapor ? ` (${row.no_telepon_pelapor})` : ""} ·{" "}
                          {row.wilayah}
                          {row.provinsi ? `, ${row.provinsi}` : ""}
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
                          {hasAcuan
                            ? `${jenisLabel} ${formatRupiah(row.het_acuan)}${
                                diff > 0 ? ` (+${formatRupiah(diff)})` : ""
                              }`
                            : "Harga acuan belum tersedia"}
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
                      <td className="px-4 py-3 whitespace-nowrap text-xs">
                        <span className="inline-flex items-center gap-1.5 text-slate-700">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                              row.status_verifikasi,
                            )}`}
                          />
                          {row.status_verifikasi}
                        </span>
                        {row.verifier && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {row.verifier.name}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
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
                                Edit
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleDelete(row)}
                                className="nc-btn-danger-subtle"
                              >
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
