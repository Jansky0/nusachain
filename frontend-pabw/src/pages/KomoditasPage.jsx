import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { PlusIcon, SearchIcon } from "../components/Icons";
import { formatRupiah, statusDotColor } from "../utils/format";
import {
  KAWASAN_OPTIONS,
  ZONA_HET_OPTIONS,
  defaultKawasanFromUser,
} from "../utils/indonesiaRegions";

export default function KomoditasPage() {
  const { user, canManageDisperindag } = useAuth();
  const location = useLocation();

  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [kawasan, setKawasan] = useState(() => defaultKawasanFromUser(user));
  const [zonaHet, setZonaHet] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(
    () => location.state?.flashMessage || "",
  );
  const [flashLink, setFlashLink] = useState(
    () => location.state?.flashLink || "",
  );
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchData() {
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (kawasan) params.set("kawasan", kawasan);
        if (zonaHet) params.set("zona_het", zonaHet);
        if (status) params.set("status", status);
        const query = params.toString() ? `?${params.toString()}` : "";
        const komRes = await apiRequest(`/komoditas${query}`);
        if (!active) return;
        setItems(Array.isArray(komRes) ? komRes : []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchData();

    return () => {
      active = false;
    };
  }, [search, kawasan, zonaHet, status, reloadKey]);

  async function handleDeleteKomoditas(item) {
    const confirmed = window.confirm(
      `Hapus komoditas "${item.nama_komoditas} (${item.wilayah})"?`,
    );
    if (!confirmed) return;

    setError("");
    setMessage("");
    setFlashLink("");
    try {
      const res = await apiRequest(`/komoditas/${item.id}`, {
        method: "DELETE",
      });
      setMessage(res?.message || "Komoditas berhasil dihapus.");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  const diatasHetCount = items.filter(
    (i) => Number(i.selisih_het || 0) > 0,
  ).length;
  const sesuaiHetCount = items.length - diatasHetCount;
  const avgDisparitas =
    items.length > 0
      ? items.reduce((sum, i) => sum + Number(i.persen_disparitas || 0), 0) /
        items.length
      : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 tracking-tight">
            Komoditas &amp; HET
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Data master acuan HET resmi Bapanas dan pantauan harga pasar harian.
          </p>
        </div>
        {canManageDisperindag ? (
          <Link
            to="/komoditas/new"
            className="nc-btn-primary px-3.5 py-2 text-sm"
          >
            <PlusIcon className="w-4 h-4" />
            Tambah komoditas
          </Link>
        ) : (
          <span className="text-xs text-slate-500">
            Hanya baca · dikelola petugas Disperindag
          </span>
        )}
      </div>

      <section className="nc-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-300">
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Komoditas terpantau</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {items.length}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Di atas HET resmi</div>
          <div
            className={`font-display text-2xl font-bold mt-1 tabular-nums ${
              diatasHetCount > 0 ? "text-red-700" : "text-slate-950"
            }`}
          >
            {diatasHetCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Rata-rata disparitas</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            +{avgDisparitas.toFixed(1)}%
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Sesuai / di bawah HET</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {sesuaiHetCount}
          </div>
        </div>
      </section>

      {message && (
        <div className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md flex flex-wrap items-center justify-between gap-2">
          <span>{message}</span>
          {flashLink && (
            <Link
              to={flashLink}
              className="text-xs font-medium text-emerald-900 underline underline-offset-2"
            >
              Lihat di Berita &rarr;
            </Link>
          )}
        </div>
      )}

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
          {error}
        </div>
      )}

      <section className="nc-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#e5e9ef] flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari komoditas, provinsi, wilayah, atau nomor SK..."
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
          <select
            value={zonaHet}
            onChange={(e) => setZonaHet(e.target.value)}
            className="nc-select px-2.5 py-1.5 text-xs"
          >
            <option value="">Semua zona HET</option>
            {ZONA_HET_OPTIONS.map((z) => (
              <option key={z.value} value={z.value}>
                {z.value}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="nc-select px-2.5 py-1.5 text-xs"
          >
            <option value="">Semua status</option>
            <option value="Aman">Aman</option>
            <option value="Waspada">Waspada</option>
            <option value="Kritis">Kritis</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50/80 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Komoditas</th>
                <th className="px-4 py-2.5">Dasar SK</th>
                <th className="px-4 py-2.5">HET resmi</th>
                <th className="px-4 py-2.5">Harga pasar</th>
                <th className="px-4 py-2.5">Selisih</th>
                <th className="px-4 py-2.5">Status</th>
                {canManageDisperindag && (
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td
                    colSpan={canManageDisperindag ? 7 : 6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Memuat data komoditas...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageDisperindag ? 7 : 6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Belum ada data komoditas.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-slate-900">
                          {item.nama_komoditas}
                        </span>
                        <span className="text-xs text-slate-500">
                          /{item.satuan}
                        </span>
                        <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {item.zona_het}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.wilayah} · {item.provinsi} · {item.nama_gudang}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-[220px]">
                      {item.nomor_sk_bapanas}
                    </td>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap text-slate-700">
                      {formatRupiah(item.het_resmi)}
                    </td>
                    <td
                      className={`px-4 py-3 font-medium tabular-nums whitespace-nowrap ${
                        item.selisih_het > 0
                          ? "text-red-700"
                          : "text-slate-900"
                      }`}
                    >
                      {formatRupiah(item.harga_pasar)}
                    </td>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap text-xs">
                      {item.selisih_het > 0 ? (
                        <span className="font-medium text-red-700">
                          +{item.persen_disparitas}%
                        </span>
                      ) : (
                        <span className="text-slate-600">Sesuai HET</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 tabular-nums ${
                          item.status_stok === "Kritis"
                            ? "text-red-700 font-medium"
                            : "text-slate-700"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                            item.status_stok,
                          )}`}
                        />
                        {item.status_stok} ({item.ketahanan_hari} hr)
                      </span>
                    </td>
                    {canManageDisperindag && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/komoditas/${item.id}/edit`}
                            className="nc-btn-subtle"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteKomoditas(item)}
                            className="nc-btn-danger-subtle"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    )}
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
