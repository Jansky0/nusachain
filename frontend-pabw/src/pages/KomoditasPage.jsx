import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { formatDate, formatRupiah, stokStatusBadge } from "../utils/format";
import {
  KAWASAN_OPTIONS,
  KAWASAN_VALUES,
  ZONA_HET_OPTIONS,
  defaultKawasanFromUser,
  zonaBadgeStyle,
} from "../utils/indonesiaRegions";

const EMPTY_BERITA = {
  judul: "",
  kategori: "Operasi Pasar",
  kawasan: "Kawasan Tengah",
  wilayah: "",
  ringkasan: "",
  isi_lengkap: "",
  dampak_sebelum: "",
  dampak_sesudah: "",
  sumber: "Disperindag & Satgas Pangan",
};

export default function KomoditasPage() {
  const { user, canManageDisperindag } = useAuth();
  const [activeTab, setActiveTab] = useState("komoditas");

  const [items, setItems] = useState([]);
  const [beritas, setBeritas] = useState([]);
  const [search, setSearch] = useState("");
  const [kawasan, setKawasan] = useState(() => defaultKawasanFromUser(user));
  const [zonaHet, setZonaHet] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [showBeritaForm, setShowBeritaForm] = useState(false);
  const [beritaForm, setBeritaForm] = useState(EMPTY_BERITA);
  const [savingBerita, setSavingBerita] = useState(false);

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
        const beritaQuery = kawasan ? `?kawasan=${encodeURIComponent(kawasan)}` : "";
        const [komRes, berRes] = await Promise.all([
          apiRequest(`/komoditas${query}`),
          apiRequest(`/berita${beritaQuery}`),
        ]);
        if (!active) return;
        setItems(Array.isArray(komRes) ? komRes : []);
        setBeritas(Array.isArray(berRes) ? berRes : []);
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

  async function handleSaveBerita(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSavingBerita(true);
    try {
      await apiRequest("/berita", {
        method: "POST",
        body: JSON.stringify(beritaForm),
      });
      setMessage("Berita berhasil diterbitkan.");
      setBeritaForm(EMPTY_BERITA);
      setShowBeritaForm(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingBerita(false);
    }
  }

  async function handleDeleteBerita(berita) {
    const confirmed = window.confirm(`Hapus berita "${berita.judul}"?`);
    if (!confirmed) return;

    setError("");
    setMessage("");
    try {
      await apiRequest(`/berita/${berita.id}`, { method: "DELETE" });
      setMessage("Berita berhasil dihapus.");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Komoditas &amp; Berita
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Daftar acuan HET Bapanas dan berita hasil tindak lanjut pengawasan pasar.
          </p>
        </div>
        <div>
          {canManageDisperindag ? (
            activeTab === "komoditas" ? (
              <Link
                to="/komoditas/new"
                className="px-3.5 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium transition-colors"
              >
                Tambah komoditas
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setShowBeritaForm((v) => !v)}
                className="px-3.5 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {showBeritaForm ? "Tutup form" : "Tambah berita"}
              </button>
            )
          ) : (
            <span className="text-xs text-slate-500">
              Hanya baca (dikelola oleh petugas Disperindag)
            </span>
          )}
        </div>
      </div>

      <div className="inline-flex bg-slate-100 p-0.5 rounded-md border border-slate-200 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("komoditas")}
          className={`px-3 py-1.5 rounded font-medium transition-colors cursor-pointer ${
            activeTab === "komoditas"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Komoditas &amp; HET ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("berita")}
          className={`px-3 py-1.5 rounded font-medium transition-colors cursor-pointer ${
            activeTab === "berita"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Berita ({beritas.length})
        </button>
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

      {activeTab === "komoditas" ? (
        <>
          <div className="flex flex-wrap gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari komoditas, provinsi, wilayah, atau nomor SK..."
              className="flex-1 min-w-[220px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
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
              value={zonaHet}
              onChange={(e) => setZonaHet(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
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
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            >
              <option value="">Semua status</option>
              <option value="Aman">Aman</option>
              <option value="Waspada">Waspada</option>
              <option value="Kritis">Kritis</option>
            </select>
          </div>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Komoditas</th>
                    <th className="px-4 py-3">Dasar SK</th>
                    <th className="px-4 py-3">HET resmi</th>
                    <th className="px-4 py-3">Harga pasar</th>
                    <th className="px-4 py-3">Selisih</th>
                    <th className="px-4 py-3">Status</th>
                    {canManageDisperindag && (
                      <th className="px-4 py-3 text-right">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={canManageDisperindag ? 7 : 6}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        Memuat data komoditas...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td
                        colSpan={canManageDisperindag ? 7 : 6}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        Belum ada data komoditas.
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-medium text-slate-900">
                              {item.nama_komoditas}
                            </span>
                            <span className="text-xs text-slate-500">
                              /{item.satuan}
                            </span>
                            <span
                              className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${zonaBadgeStyle(
                                item.zona_het,
                              )}`}
                            >
                              {item.zona_het}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.wilayah} · {item.provinsi} · {item.nama_gudang}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 max-w-[220px]">
                          {item.nomor_sk_bapanas}
                        </td>
                        <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                          {formatRupiah(item.het_resmi)}
                        </td>
                        <td
                          className={`px-4 py-3 font-medium tabular-nums whitespace-nowrap ${
                            item.selisih_het > 0
                              ? "text-red-700"
                              : "text-emerald-700"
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
                            <span className="text-emerald-700">Sesuai HET</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded-md border tabular-nums ${stokStatusBadge(
                              item.status_stok,
                            )}`}
                          >
                            {item.status_stok} ({item.ketahanan_hari} hr)
                          </span>
                        </td>
                        {canManageDisperindag && (
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-2 text-xs font-medium">
                            <Link
                              to={`/komoditas/${item.id}/edit`}
                              className="text-primary-700 hover:underline"
                            >
                              Edit
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleDeleteKomoditas(item)}
                              className="text-red-600 hover:underline cursor-pointer"
                            >
                              Hapus
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <div className="space-y-4">
          {showBeritaForm && canManageDisperindag && (
            <form
              onSubmit={handleSaveBerita}
              className="bg-white border border-slate-200 rounded-lg p-5 grid sm:grid-cols-2 gap-4"
            >
              <h2 className="sm:col-span-2 text-sm font-semibold text-slate-900">
                Rilis Berita Baru
              </h2>
              <div className="sm:col-span-2">
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Judul
                </label>
                <input
                  value={beritaForm.judul}
                  onChange={(e) =>
                    setBeritaForm((c) => ({ ...c, judul: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Kategori
                </label>
                <select
                  value={beritaForm.kategori}
                  onChange={(e) =>
                    setBeritaForm((c) => ({ ...c, kategori: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                >
                  <option value="Operasi Pasar">Operasi Pasar</option>
                  <option value="Tindak Lanjut">Tindak Lanjut</option>
                  <option value="Info Pelayaran">Info Pelayaran</option>
                  <option value="Stabilisasi Harga">Stabilisasi Harga</option>
                </select>
              </div>
              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Kawasan
                </label>
                <select
                  value={beritaForm.kawasan}
                  onChange={(e) =>
                    setBeritaForm((c) => ({ ...c, kawasan: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                >
                  {KAWASAN_VALUES.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Wilayah
                </label>
                <input
                  value={beritaForm.wilayah}
                  onChange={(e) =>
                    setBeritaForm((c) => ({ ...c, wilayah: e.target.value }))
                  }
                  placeholder="Ranai (Natuna) / Saumlaki (Maluku)"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Sebelum (opsional)
                </label>
                <input
                  value={beritaForm.dampak_sebelum}
                  onChange={(e) =>
                    setBeritaForm((c) => ({
                      ...c,
                      dampak_sebelum: e.target.value,
                    }))
                  }
                  placeholder="Rp 17.500/kg"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Sesudah (opsional)
                </label>
                <input
                  value={beritaForm.dampak_sesudah}
                  onChange={(e) =>
                    setBeritaForm((c) => ({
                      ...c,
                      dampak_sesudah: e.target.value,
                    }))
                  }
                  placeholder="Rp 13.000/kg"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Ringkasan
                </label>
                <textarea
                  rows={2}
                  value={beritaForm.ringkasan}
                  onChange={(e) =>
                    setBeritaForm((c) => ({ ...c, ringkasan: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Isi lengkap
                </label>
                <textarea
                  rows={3}
                  value={beritaForm.isi_lengkap}
                  onChange={(e) =>
                    setBeritaForm((c) => ({ ...c, isi_lengkap: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  required
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingBerita}
                  className="px-4 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium cursor-pointer"
                >
                  {savingBerita ? "Menyimpan..." : "Terbitkan"}
                </button>
              </div>
            </form>
          )}

          <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {beritas.map((b) => (
              <article key={b.id} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-700">{b.kategori}</span>
                    <span>·</span>
                    <span>{b.kawasan}</span>
                    <span>·</span>
                    <span>{b.wilayah}</span>
                    <span>·</span>
                    <span>{formatDate(b.tanggal_terbit)}</span>
                  </div>
                  {canManageDisperindag && (
                    <button
                      type="button"
                      onClick={() => handleDeleteBerita(b)}
                      className="text-red-600 font-medium hover:underline cursor-pointer"
                    >
                      Hapus
                    </button>
                  )}
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{b.judul}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {b.ringkasan}
                </p>
                {b.dampak_sebelum && b.dampak_sesudah && (
                  <div className="text-xs text-slate-600 tabular-nums pt-0.5">
                    <span className="text-red-700 font-medium">
                      {b.dampak_sebelum}
                    </span>{" "}
                    &rarr;{" "}
                    <span className="text-emerald-700 font-medium">
                      {b.dampak_sesudah}
                    </span>
                    <span className="ml-3 text-slate-400">Sumber: {b.sumber}</span>
                  </div>
                )}
              </article>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
