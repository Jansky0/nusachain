import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { PlusIcon, SearchIcon } from "../components/Icons";
import { formatDate } from "../utils/format";
import {
  KAWASAN_OPTIONS,
  KAWASAN_VALUES,
  defaultKawasanFromUser,
} from "../utils/indonesiaRegions";

const CATEGORY_TABS = [
  { value: "", label: "Semua" },
  { value: "Info Pelayaran", label: "Info Pelayaran" },
  { value: "Penyesuaian HET", label: "Penyesuaian HET" },
  { value: "Operasi Pasar", label: "Operasi Pasar" },
  { value: "Tindak Lanjut", label: "Tindak Lanjut" },
  { value: "Stabilisasi Harga", label: "Stabilisasi Harga" },
];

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

export default function BeritaPage() {
  const { user, canManageDisperindag, canManageLogistik } = useAuth();
  const canPublishBerita = canManageDisperindag || canManageLogistik;
  const isLogistikOnly = !canManageDisperindag && canManageLogistik;

  const [beritas, setBeritas] = useState([]);
  const [search, setSearch] = useState("");
  const [kawasan, setKawasan] = useState(() => defaultKawasanFromUser(user));
  const [kategori, setKategori] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [showForm, setShowForm] = useState(false);
  const [includeDampak, setIncludeDampak] = useState(false);
  const [form, setForm] = useState(() => ({
    ...EMPTY_BERITA,
    kategori: isLogistikOnly ? "Info Pelayaran" : "Operasi Pasar",
    sumber: isLogistikOnly
      ? user?.instansi || "Syahbandar & Koordinator Tol Laut"
      : user?.instansi || "Disperindag & Satgas Pangan",
  }));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchBerita() {
      try {
        const query = kawasan ? `?kawasan=${encodeURIComponent(kawasan)}` : "";
        const data = await apiRequest(`/berita${query}`);
        if (!active) return;
        setBeritas(Array.isArray(data) ? data : []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchBerita();

    return () => {
      active = false;
    };
  }, [kawasan, reloadKey]);

  async function handleSaveBerita(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    const isShippingInfo = form.kategori === "Info Pelayaran";
    const payload = {
      ...form,
      dampak_sebelum:
        isShippingInfo && !includeDampak ? null : form.dampak_sebelum || null,
      dampak_sesudah:
        isShippingInfo && !includeDampak ? null : form.dampak_sesudah || null,
    };

    try {
      await apiRequest("/berita", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setMessage("Berita berhasil diterbitkan.");
      setForm({
        ...EMPTY_BERITA,
        kategori: isLogistikOnly ? "Info Pelayaran" : "Operasi Pasar",
        sumber: isLogistikOnly
          ? user?.instansi || "Syahbandar & Koordinator Tol Laut"
          : user?.instansi || "Disperindag & Satgas Pangan",
      });
      setIncludeDampak(false);
      setShowForm(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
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

  function tabCount(value) {
    if (!value) return beritas.length;
    return beritas.filter((b) => b.kategori === value).length;
  }

  const visibleBeritas = beritas.filter((b) => {
    if (kategori && b.kategori !== kategori) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(b.judul || "").toLowerCase().includes(q) ||
      String(b.wilayah || "").toLowerCase().includes(q) ||
      String(b.ringkasan || "").toLowerCase().includes(q) ||
      String(b.sumber || "").toLowerCase().includes(q)
    );
  });

  const infoPelayaranCount = tabCount("Info Pelayaran");
  const operasiCount =
    tabCount("Operasi Pasar") +
    tabCount("Stabilisasi Harga") +
    tabCount("Tindak Lanjut");
  const hetCount = tabCount("Penyesuaian HET");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 tracking-tight">
            Berita &amp; Pengumuman
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Publikasi info pelayaran, penyesuaian HET, dan tindak lanjut lapangan untuk aplikasi warga.
          </p>
        </div>

        {canPublishBerita && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="nc-btn-primary px-3.5 py-2 text-sm"
          >
            <PlusIcon className="w-4 h-4" />
            {showForm ? "Tutup form" : "Tambah berita"}
          </button>
        )}
      </div>

      <section className="nc-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-300">
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Total rilis berita</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {beritas.length}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Info pelayaran</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {infoPelayaranCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Operasi &amp; stabilisasi</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {operasiCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Penyesuaian HET</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {hetCount}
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

      {showForm && canPublishBerita && (
        <form onSubmit={handleSaveBerita} className="nc-card overflow-hidden">
          <div className="nc-card-header px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              {isLogistikOnly
                ? "Rilis Info Pelayaran Baru"
                : "Rilis Berita & Pengumuman Baru"}
            </h2>
          </div>
          <div className="p-5 grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block mb-1 text-xs font-medium text-slate-700">
                Judul
              </label>
              <input
                value={form.judul}
                onChange={(e) =>
                  setForm((c) => ({ ...c, judul: e.target.value }))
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
                value={form.kategori}
                onChange={(e) =>
                  setForm((c) => ({ ...c, kategori: e.target.value }))
                }
                className="nc-select w-full px-3 py-2"
              >
                {!isLogistikOnly && (
                  <>
                    <option value="Operasi Pasar">Operasi Pasar</option>
                    <option value="Penyesuaian HET">Penyesuaian HET</option>
                    <option value="Tindak Lanjut">Tindak Lanjut</option>
                    <option value="Stabilisasi Harga">Stabilisasi Harga</option>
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
                value={form.kawasan}
                onChange={(e) =>
                  setForm((c) => ({ ...c, kawasan: e.target.value }))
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
                Wilayah / rute
              </label>
              <input
                value={form.wilayah}
                onChange={(e) =>
                  setForm((c) => ({ ...c, wilayah: e.target.value }))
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
                value={form.sumber}
                onChange={(e) =>
                  setForm((c) => ({ ...c, sumber: e.target.value }))
                }
                className="nc-input w-full px-3 py-2"
              />
            </div>

            {form.kategori === "Info Pelayaran" && (
              <div className="sm:col-span-2 space-y-2.5">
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
            )}

            {(form.kategori !== "Info Pelayaran" || includeDampak) && (
              <>
                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    {form.kategori === "Info Pelayaran"
                      ? "Kondisi saat ini (opsional)"
                      : "Harga / kondisi sebelum (opsional)"}
                  </label>
                  <input
                    value={form.dampak_sebelum}
                    onChange={(e) =>
                      setForm((c) => ({
                        ...c,
                        dampak_sebelum: e.target.value,
                      }))
                    }
                    placeholder={
                      form.kategori === "Info Pelayaran"
                        ? "Tertunda gelombang 2,8 m"
                        : "Rp 17.500/kg"
                    }
                    className="nc-input w-full px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    {form.kategori === "Info Pelayaran"
                      ? "Estimasi / tindak lanjut (opsional)"
                      : "Harga / kondisi sesudah (opsional)"}
                  </label>
                  <input
                    value={form.dampak_sesudah}
                    onChange={(e) =>
                      setForm((c) => ({
                        ...c,
                        dampak_sesudah: e.target.value,
                      }))
                    }
                    placeholder={
                      form.kategori === "Info Pelayaran"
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
                value={form.ringkasan}
                onChange={(e) =>
                  setForm((c) => ({ ...c, ringkasan: e.target.value }))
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
                value={form.isi_lengkap}
                onChange={(e) =>
                  setForm((c) => ({ ...c, isi_lengkap: e.target.value }))
                }
                className="nc-input w-full px-3 py-2"
                required
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="nc-btn-primary px-4 py-2 text-sm"
              >
                {saving ? "Menyimpan..." : "Terbitkan"}
              </button>
            </div>
          </div>
        </form>
      )}

      <section className="nc-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#e5e9ef] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1">
            {CATEGORY_TABS.map((tab) => {
              const active = kategori === tab.value;
              return (
                <button
                  key={tab.value || "all"}
                  type="button"
                  onClick={() => setKategori(tab.value)}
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
            <div className="relative flex-1 sm:w-56">
              <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul, wilayah, sumber..."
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

        <div className="divide-y divide-slate-200">
          {loading ? (
            <div className="p-10 text-sm text-slate-500 text-center">
              Memuat rilis berita...
            </div>
          ) : visibleBeritas.length === 0 ? (
            <div className="p-10 text-sm text-slate-500 text-center">
              Belum ada rilis berita untuk filter ini.
            </div>
          ) : (
            visibleBeritas.map((b) => (
              <article
                key={b.id}
                className="p-5 hover:bg-slate-50/70 transition-colors space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-800 px-2 py-0.5 rounded bg-slate-100">
                      {b.kategori}
                    </span>
                    <span>
                      {b.kawasan} · {b.wilayah}
                    </span>
                    <span>·</span>
                    <span>{formatDate(b.tanggal_terbit)}</span>
                  </div>
                  {(canManageDisperindag ||
                    (canManageLogistik && b.kategori === "Info Pelayaran")) && (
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
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-0.5 tabular-nums">
                  {b.dampak_sebelum && b.dampak_sesudah && (
                    <span>
                      <span className="text-red-700 font-medium">
                        {b.dampak_sebelum}
                      </span>{" "}
                      &rarr;{" "}
                      <span className="text-emerald-700 font-medium">
                        {b.dampak_sesudah}
                      </span>
                    </span>
                  )}
                  <span>Sumber: {b.sumber}</span>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
