import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { SearchIcon } from "../components/Icons";
import { formatDate, statusDotColor } from "../utils/format";
import {
  KAWASAN_OPTIONS,
  defaultKawasanFromUser,
} from "../utils/indonesiaRegions";

const STATUS_TABS = [
  { value: "", label: "Semua" },
  { value: "Kritis", label: "Kritis" },
  { value: "Waspada", label: "Waspada" },
  { value: "Aman", label: "Aman" },
];

export default function StokGudangPage() {
  const { user, canManageLogistik } = useAuth();
  const [items, setItems] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [search, setSearch] = useState("");
  const [kawasan, setKawasan] = useState(() => defaultKawasanFromUser(user));
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({
    nama_gudang: "",
    stok_ton: "",
    kapasitas_gudang_ton: "",
    konsumsi_harian_ton: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchGudang() {
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (kawasan) params.set("kawasan", kawasan);
        const query = params.toString() ? `?${params.toString()}` : "";
        const [data, recData] = await Promise.all([
          apiRequest(`/komoditas${query}`),
          apiRequest(`/penerimaan-pasokan${kawasan ? `?kawasan=${encodeURIComponent(kawasan)}` : ""}`),
        ]);
        if (!active) return;
        setItems(Array.isArray(data) ? data : []);
        setReceipts(Array.isArray(recData) ? recData : []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchGudang();

    return () => {
      active = false;
    };
  }, [search, kawasan, reloadKey]);

  function openEdit(item) {
    setError("");
    setMessage("");
    setEditingItem(item);
    setForm({
      nama_gudang: item.nama_gudang || "",
      stok_ton: String(item.stok_ton ?? 0),
      kapasitas_gudang_ton: String(item.kapasitas_gudang_ton ?? 150),
      konsumsi_harian_ton: String(item.konsumsi_harian_ton ?? 6),
    });
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!editingItem) return;

    setError("");
    setMessage("");
    setSaving(true);
    try {
      const updated = await apiRequest(`/stok-gudang/${editingItem.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          nama_gudang: form.nama_gudang,
          stok_ton: Number(form.stok_ton),
          kapasitas_gudang_ton: Number(form.kapasitas_gudang_ton),
          konsumsi_harian_ton: Number(form.konsumsi_harian_ton),
        }),
      });
      setMessage(
        `Stok ${updated.nama_komoditas} diperbarui menjadi ${updated.stok_ton} ton (ketahanan ${updated.ketahanan_hari} hari).`,
      );
      setEditingItem(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const visibleItems = status
    ? items.filter((i) => i.status_stok === status)
    : items;

  function tabCount(value) {
    if (!value) return items.length;
    return items.filter((i) => i.status_stok === value).length;
  }

  const totalStok = items.reduce((sum, i) => sum + Number(i.stok_ton || 0), 0);
  const totalKapasitas = items.reduce(
    (sum, i) => sum + Number(i.kapasitas_gudang_ton || 0),
    0,
  );
  const pctTerpakai =
    totalKapasitas > 0 ? Math.round((totalStok / totalKapasitas) * 100) : 0;
  const totalKritis = tabCount("Kritis");
  const totalAman = tabCount("Aman");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 tracking-tight">
            Stok Gudang
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pencatatan volume fisik gudang penyangga dan perhitungan otomatis hari ketahanan stok.
          </p>
        </div>
        {!canManageLogistik && (
          <span className="text-xs text-slate-500">
            Hanya baca · diubah petugas Logistik
          </span>
        )}
      </div>

      <section className="nc-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#e5e9ef]">
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Total volume stok</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {totalStok.toFixed(1)} ton
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Kapasitas terpakai</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {pctTerpakai}%
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Gudang kritis (&lt;4 hr)</div>
          <div
            className={`font-display text-2xl font-bold mt-1 tabular-nums ${
              totalKritis > 0 ? "text-red-700" : "text-slate-950"
            }`}
          >
            {totalKritis}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-500">Gudang aman (&gt;7 hr)</div>
          <div className="font-display text-2xl font-bold text-slate-950 mt-1 tabular-nums">
            {totalAman}
          </div>
        </div>
      </section>

      {message && (
        <div className="p-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md">
          {message}
        </div>
      )}

      {error && !editingItem && (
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

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari gudang, komoditas, provinsi..."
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
                <th className="px-4 py-2.5">Komoditas</th>
                <th className="px-4 py-2.5">Gudang &amp; wilayah</th>
                <th className="px-4 py-2.5">Volume stok</th>
                <th className="px-4 py-2.5">Konsumsi/hari</th>
                <th className="px-4 py-2.5">Ketahanan</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Pembaruan</th>
                {canManageLogistik && (
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={canManageLogistik ? 8 : 7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Memuat data gudang...
                  </td>
                </tr>
              ) : visibleItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageLogistik ? 8 : 7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Belum ada data stok gudang.
                  </td>
                </tr>
              ) : (
                visibleItems.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {item.nama_komoditas}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.zona_het}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800">{item.nama_gudang}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.wilayah} · {item.provinsi}
                      </div>
                    </td>
                    <td className="px-4 py-3 min-w-[165px]">
                      <div className="flex justify-between text-xs text-slate-700 tabular-nums mb-1">
                        <span>
                          {item.stok_ton} / {item.kapasitas_gudang_ton} ton
                        </span>
                        <span className="text-slate-500">
                          {Math.round(item.persen_isi_gudang ?? 0)}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-1.5 rounded-full transition-[width] duration-300 ${
                            item.status_stok === "Kritis"
                              ? "bg-red-600"
                              : item.status_stok === "Waspada"
                                ? "bg-amber-500"
                                : "bg-[#0f4c81]"
                          }`}
                          style={{ width: `${item.persen_isi_gudang ?? 0}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 tabular-nums whitespace-nowrap">
                      {item.konsumsi_harian_ton} ton
                    </td>
                    <td
                      className={`px-4 py-3 font-medium tabular-nums whitespace-nowrap ${
                        item.status_stok === "Kritis"
                          ? "text-red-700"
                          : "text-slate-900"
                      }`}
                    >
                      {item.ketahanan_hari} hari
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 ${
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
                        {item.status_stok}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      <div className="text-slate-700">
                        {item.updater?.name || "Sistem"}
                      </div>
                      <div className="tabular-nums text-[11px]">
                        {formatDate(item.updated_at)} · {item.sumber_data || "Manual Petugas"}
                      </div>
                    </td>
                    {canManageLogistik && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="nc-btn-subtle"
                        >
                          Ubah stok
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

      <section className="nc-card overflow-hidden">
        <div className="nc-card-header px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Riwayat Penerimaan Pasokan
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {receipts.length} catatan
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/80 text-[11px] font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Referensi</th>
                <th className="px-4 py-2.5">Kapal</th>
                <th className="px-4 py-2.5">Komoditas &amp; wilayah</th>
                <th className="px-4 py-2.5">Jumlah</th>
                <th className="px-4 py-2.5">Penerima &amp; waktu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {receipts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    Belum ada penerimaan pasokan terkonfirmasi.
                  </td>
                </tr>
              ) : (
                receipts.slice(0, 10).map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-700 whitespace-nowrap tabular-nums">
                      {rec.nomor_referensi}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800 whitespace-nowrap">
                      {rec.kapal?.nama_kapal || "-"}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-slate-900">
                        {rec.komoditas?.nama_komoditas || "-"}
                      </div>
                      <div className="text-[11px] text-slate-500">{rec.wilayah}</div>
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      +{rec.jumlah_ton} ton
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                      {rec.penerima?.name || "Sistem"} · {formatDate(rec.diterima_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {editingItem && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md nc-card overflow-hidden">
            <div className="nc-card-header px-5 py-4 flex justify-between items-center">
              <div>
                <h2 className="font-semibold text-base text-slate-900">
                  Ubah Stok Fisik
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingItem.nama_komoditas} · {editingItem.wilayah}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-2 py-1 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {error && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
                  {error}
                </div>
              )}

              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Nama gudang
                </label>
                <input
                  value={form.nama_gudang}
                  onChange={(e) =>
                    setForm((c) => ({ ...c, nama_gudang: e.target.value }))
                  }
                  className="nc-input w-full px-3 py-2"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Stok fisik (ton)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={form.stok_ton}
                    onChange={(e) =>
                      setForm((c) => ({ ...c, stok_ton: e.target.value }))
                    }
                    className="nc-input w-full px-3 py-2 tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Kapasitas maks. (ton)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    value={form.kapasitas_gudang_ton}
                    onChange={(e) =>
                      setForm((c) => ({
                        ...c,
                        kapasitas_gudang_ton: e.target.value,
                      }))
                    }
                    className="nc-input w-full px-3 py-2 tabular-nums"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Konsumsi harian (ton/hari)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={form.konsumsi_harian_ton}
                  onChange={(e) =>
                    setForm((c) => ({
                      ...c,
                      konsumsi_harian_ton: e.target.value,
                    }))
                  }
                  className="nc-input w-full px-3 py-2 tabular-nums"
                  required
                />
                <p className="text-xs text-slate-500 mt-2 tabular-nums">
                  Estimasi ketahanan baru:{" "}
                  <strong className="text-slate-900 font-semibold">
                    {Math.floor(
                      Number(form.stok_ton || 0) /
                        Math.max(Number(form.konsumsi_harian_ton || 1), 0.1),
                    )}{" "}
                    hari
                  </strong>
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="nc-btn-secondary px-3.5 py-2 text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="nc-btn-primary px-4 py-2 text-sm"
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
