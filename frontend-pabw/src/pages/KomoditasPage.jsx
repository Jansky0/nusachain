import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { PlusIcon, SearchIcon } from "../components/Icons";
import { formatDate, formatRupiah, statusDotColor } from "../utils/format";
import {
  KAWASAN_OPTIONS,
  KAWASAN_VALUES,
  ZONA_HET_OPTIONS,
  defaultKawasanFromUser,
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
  const { user, canManageDisperindag, canManageLogistik } = useAuth();
  const canPublishBerita = canManageDisperindag || canManageLogistik;
  const isLogistikOnly = !canManageDisperindag && canManageLogistik;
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
  const [includeDampak, setIncludeDampak] = useState(false);
  const [beritaForm, setBeritaForm] = useState(() => ({
    ...EMPTY_BERITA,
    kategori: isLogistikOnly ? "Info Pelayaran" : "Operasi Pasar",
    sumber: isLogistikOnly
      ? "Syahbandar & Koordinator Tol Laut"
      : "Disperindag & Satgas Pangan",
  }));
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
        const beritaQuery = kawasan
          ? `?kawasan=${encodeURIComponent(kawasan)}`
          : "";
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
    const isShippingInfo = beritaForm.kategori === "Info Pelayaran";
    const payload = {
      ...beritaForm,
      dampak_sebelum:
        isShippingInfo && !includeDampak
          ? null
          : beritaForm.dampak_sebelum || null,
      dampak_sesudah:
        isShippingInfo && !includeDampak
          ? null
          : beritaForm.dampak_sesudah || null,
    };
    try {
      await apiRequest("/berita", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setMessage("Berita berhasil diterbitkan.");
      setBeritaForm({
        ...EMPTY_BERITA,
        kategori: isLogistikOnly ? "Info Pelayaran" : "Operasi Pasar",
        sumber: isLogistikOnly
          ? "Syahbandar & Koordinator Tol Laut"
          : "Disperindag & Satgas Pangan",
      });
      setIncludeDampak(false);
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

  const diatasHetCount = items.filter((i) => Number(i.selisih_het || 0) > 0).length;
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
            Komoditas &amp; Berita
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Daftar acuan HET Bapanas dan berita hasil tindak lanjut pengawasan pasar.
          </p>
        </div>
        <div>
          {activeTab === "komoditas" ? (
            canManageDisperindag ? (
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
            )
          ) : canPublishBerita ? (
            <button
              type="button"
              onClick={() => setShowBeritaForm((v) => !v)}
              className="nc-btn-primary px-3.5 py-2 text-sm"
            >
              <PlusIcon className="w-4 h-4" />
              {showBeritaForm ? "Tutup form" : "Tambah berita"}
            </button>
          ) : (
            <span className="text-xs text-slate-500">
              Hanya baca
            </span>
          )}
        </div>
      </div>

      <section className="nc-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#e5e9ef]">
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
          <div className="text-xs text-slate-500">Rilis berita tindak lanjut</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {beritas.length}
          </div>
        </div>
      </section>

      {/* Clean Underline Tabs */}
      <div className="border-b border-[#dfe4ea] flex gap-6 text-sm">
        <button
          type="button"
          onClick={() => setActiveTab("komoditas")}
          className={`pb-2.5 border-b-2 font-medium transition-colors cursor-pointer ${
            activeTab === "komoditas"
              ? "border-[#0f4c81] text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Komoditas &amp; HET{" "}
          <span className="ml-1 text-xs text-slate-400 tabular-nums">
            {items.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("berita")}
          className={`pb-2.5 border-b-2 font-medium transition-colors cursor-pointer ${
            activeTab === "berita"
              ? "border-[#0f4c81] text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Berita Tindak Lanjut{" "}
          <span className="ml-1 text-xs text-slate-400 tabular-nums">
            {beritas.length}
          </span>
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
              <tbody className="divide-y divide-slate-100">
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
      ) : (
        <div className="space-y-4">
          {showBeritaForm && canPublishBerita && (
            <form onSubmit={handleSaveBerita} className="nc-card overflow-hidden">
              <div className="nc-card-header px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  {isLogistikOnly
                    ? "Rilis Info Pelayaran Baru"
                    : "Rilis Berita Tindak Lanjut Baru"}
                </h2>
              </div>
              <div className="p-5 grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Judul
                  </label>
                  <input
                    value={beritaForm.judul}
                    onChange={(e) =>
                      setBeritaForm((c) => ({ ...c, judul: e.target.value }))
                    }
                    className="nc-input w-full px-3 py-2"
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
                    className="nc-select w-full px-3 py-2"
                  >
                    {!isLogistikOnly && (
                      <>
                        <option value="Operasi Pasar">Operasi Pasar</option>
                        <option value="Tindak Lanjut">Tindak Lanjut</option>
                        <option value="Stabilisasi Harga">
                          Stabilisasi Harga
                        </option>
                      </>
                    )}
                    <option value="Info Pelayaran">Info Pelayaran</option>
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
                    className="nc-select w-full px-3 py-2"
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
                    className="nc-input w-full px-3 py-2"
                    required
                  />
                </div>
                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Sumber
                  </label>
                  <input
                    value={beritaForm.sumber}
                    onChange={(e) =>
                      setBeritaForm((c) => ({ ...c, sumber: e.target.value }))
                    }
                    className="nc-input w-full px-3 py-2"
                  />
                </div>
                {beritaForm.kategori === "Info Pelayaran" ? (
                  <div className="sm:col-span-2 space-y-3">
                    <div className="px-3 py-2 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-600">
                      Info Pelayaran tidak perlu mengubah harga pangan — kolom perbandingan kondisi bersifat opsional.
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeDampak}
                        onChange={(e) => setIncludeDampak(e.target.checked)}
                      />
                      Sertakan ringkasan kondisi sebelum &amp; sesudah (opsional)
                    </label>
                  </div>
                ) : null}
                {(beritaForm.kategori !== "Info Pelayaran" || includeDampak) && (
                  <>
                    <div>
                      <label className="block mb-1 text-xs font-medium text-slate-700">
                        {beritaForm.kategori === "Info Pelayaran"
                          ? "Kondisi saat ini (opsional)"
                          : "Harga / kondisi sebelum (opsional)"}
                      </label>
                      <input
                        value={beritaForm.dampak_sebelum}
                        onChange={(e) =>
                          setBeritaForm((c) => ({
                            ...c,
                            dampak_sebelum: e.target.value,
                          }))
                        }
                        placeholder={
                          beritaForm.kategori === "Info Pelayaran"
                            ? "Tertunda gelombang 2,8 m"
                            : "Rp 17.500/kg"
                        }
                        className="nc-input w-full px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-xs font-medium text-slate-700">
                        {beritaForm.kategori === "Info Pelayaran"
                          ? "Estimasi / tindak lanjut (opsional)"
                          : "Harga / kondisi sesudah (opsional)"}
                      </label>
                      <input
                        value={beritaForm.dampak_sesudah}
                        onChange={(e) =>
                          setBeritaForm((c) => ({
                            ...c,
                            dampak_sesudah: e.target.value,
                          }))
                        }
                        placeholder={
                          beritaForm.kategori === "Info Pelayaran"
                            ? "Estimasi tiba 25 Des"
                            : "Rp 13.000/kg"
                        }
                        className="nc-input w-full px-3 py-2"
                      />
                    </div>
                  </>
                )}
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
                    className="nc-input w-full px-3 py-2"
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
                      setBeritaForm((c) => ({
                        ...c,
                        isi_lengkap: e.target.value,
                      }))
                    }
                    className="nc-input w-full px-3 py-2"
                    required
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingBerita}
                    className="nc-btn-primary px-4 py-2 text-sm"
                  >
                    {savingBerita ? "Menyimpan..." : "Terbitkan"}
                  </button>
                </div>
              </div>
            </form>
          )}

          <section className="nc-card divide-y divide-slate-100 overflow-hidden">
            {beritas.length === 0 ? (
              <div className="p-8 text-sm text-slate-500 text-center">
                Belum ada rilis berita untuk wilayah ini.
              </div>
            ) : (
              beritas.map((b) => (
                <article
                  key={b.id}
                  className="p-5 hover:bg-slate-50/70 transition-colors space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-700">
                        {b.kategori}
                      </span>
                      <span>·</span>
                      <span>
                        {b.kawasan} · {b.wilayah}
                      </span>
                      <span>·</span>
                      <span>{formatDate(b.tanggal_terbit)}</span>
                    </div>
                    {(canManageDisperindag ||
                      (canManageLogistik &&
                        b.kategori === "Info Pelayaran")) && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBerita(b)}
                        className="nc-btn-danger-subtle"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {b.judul}
                  </h3>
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
                      <span className="ml-3 text-slate-400">
                        Sumber: {b.sumber}
                      </span>
                    </div>
                  )}
                </article>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
