import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import {
  EditIcon,
  GlobeIcon,
  SearchIcon,
  ShieldAlertIcon,
  WarehouseIcon,
} from "../components/Icons";
import {
  formatDate,
  getInitials,
  statusDotColor,
  stokStatusBadge,
} from "../utils/format";
import {
  KAWASAN_OPTIONS,
  defaultKawasanFromUser,
  zonaBadgeStyle,
} from "../utils/indonesiaRegions";

export default function StokGudangPage() {
  const { user, canManageLogistik } = useAuth();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [kawasan, setKawasan] = useState(() => defaultKawasanFromUser(user));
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
        const data = await apiRequest(`/komoditas${query}`);
        if (!active) return;
        setItems(Array.isArray(data) ? data : []);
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

  const countKritis = items.filter((i) => i.status_stok === "Kritis").length;
  const countWaspada = items.filter((i) => i.status_stok === "Waspada").length;
  const countAman = items.filter((i) => i.status_stok === "Aman").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider uppercase text-primary-700">
            Manajemen Cadangan Pangan
          </p>
          <h1 className="text-xl font-semibold text-slate-900 mt-0.5 tracking-tight">
            Stok Gudang
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Pencatatan volume fisik gudang penyangga dan perhitungan otomatis hari ketahanan stok.
          </p>
        </div>
        {!canManageLogistik && (
          <span className="text-xs text-slate-500 bg-white border border-slate-200 px-3 py-1.5 rounded-lg">
            Hanya baca · diubah oleh petugas Logistik
          </span>
        )}
      </div>

      {message && (
        <div className="p-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl">
          {message}
        </div>
      )}

      {error && !editingItem && (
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
            placeholder="Cari komoditas, gudang, wilayah, atau provinsi..."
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

        <div className="hidden lg:flex items-center gap-1.5 pl-2 border-l border-slate-200 text-xs tabular-nums">
          <span className="px-2 py-1 rounded-full bg-red-50 text-red-700 border border-red-200/80 font-medium">
            {countKritis} kritis
          </span>
          <span className="px-2 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80 font-medium">
            {countWaspada} waspada
          </span>
          <span className="px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-medium">
            {countAman} aman
          </span>
        </div>
      </div>

      <section className="nc-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Komoditas</th>
                <th className="px-4 py-3">Gudang &amp; wilayah</th>
                <th className="px-4 py-3">Volume stok</th>
                <th className="px-4 py-3">Konsumsi/hari</th>
                <th className="px-4 py-3">Ketahanan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Pembaruan</th>
                {canManageLogistik && <th className="px-4 py-3 text-right">Aksi</th>}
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
              ) : items.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageLogistik ? 8 : 7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Belum ada data stok gudang.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center shrink-0 mt-0.5 ${
                            item.status_stok === "Kritis"
                              ? "bg-red-50 text-red-600 border-red-200/70"
                              : item.status_stok === "Waspada"
                                ? "bg-amber-50 text-amber-600 border-amber-200/70"
                                : "bg-emerald-50 text-emerald-600 border-emerald-200/70"
                          }`}
                        >
                          <WarehouseIcon className="w-4 h-4" />
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900">
                            {item.nama_komoditas}
                          </div>
                          <span
                            className={`inline-block mt-0.5 text-[11px] font-medium px-1.5 py-0.5 rounded border ${zonaBadgeStyle(
                              item.zona_het,
                            )}`}
                          >
                            {item.zona_het}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-800">
                        {item.nama_gudang}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.wilayah} · {item.provinsi} ({item.kawasan})
                      </div>
                    </td>
                    <td className="px-4 py-3.5 min-w-[175px]">
                      <div className="flex justify-between text-xs text-slate-700 tabular-nums mb-1">
                        <span>
                          {item.stok_ton} / {item.kapasitas_gudang_ton} ton
                        </span>
                        <span className="font-medium text-slate-600">
                          {Math.round(item.persen_isi_gudang ?? 0)}%
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-2 rounded-full transition-[width] duration-300 ${
                            item.status_stok === "Kritis"
                              ? "bg-red-500"
                              : item.status_stok === "Waspada"
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                          }`}
                          style={{ width: `${item.persen_isi_gudang ?? 0}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 font-medium tabular-nums whitespace-nowrap">
                      {item.konsumsi_harian_ton} ton
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {item.ketahanan_hari} hari
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${stokStatusBadge(
                          item.status_stok,
                        )}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                            item.status_stok,
                          )}`}
                        />
                        {item.status_stok}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-semibold inline-flex items-center justify-center shrink-0">
                          {getInitials(item.updater?.name || "S")}
                        </span>
                        <div>
                          <div className="text-slate-700 font-medium">
                            {item.updater?.name || "Sistem"}
                          </div>
                          <div className="tabular-nums text-[11px]">
                            {formatDate(item.updated_at)}
                          </div>
                        </div>
                      </div>
                    </td>
                    {canManageLogistik && (
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="nc-btn-subtle"
                        >
                          <EditIcon className="w-3 h-3" />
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

      {editingItem && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md nc-card overflow-hidden">
            <div className="nc-card-header px-5 py-4 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-primary-50 text-primary-700 border border-primary-200/70 inline-flex items-center justify-center shrink-0">
                  <WarehouseIcon className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="font-semibold text-base text-slate-900">
                    Ubah Stok Fisik
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {editingItem.nama_komoditas} · {editingItem.wilayah}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-2 py-1 rounded-md text-slate-500 hover:bg-slate-200/70 transition-colors cursor-pointer"
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {error && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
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
                <div className="mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 tabular-nums">
                  Estimasi ketahanan baru:{" "}
                  <strong className="text-slate-900 font-semibold">
                    {Math.floor(
                      Number(form.stok_ton || 0) /
                        Math.max(Number(form.konsumsi_harian_ton || 1), 0.1),
                    )}{" "}
                    hari
                  </strong>
                </div>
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
