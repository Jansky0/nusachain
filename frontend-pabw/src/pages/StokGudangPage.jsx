import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { formatDate, stokStatusBadge } from "../utils/format";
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Stok Gudang</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pencatatan volume fisik gudang penyangga dan perhitungan otomatis hari ketahanan stok.
          </p>
        </div>
        {!canManageLogistik && (
          <span className="text-xs text-slate-500">
            Hanya baca (diubah oleh petugas Logistik)
          </span>
        )}
      </div>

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

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari komoditas, gudang, wilayah, atau provinsi..."
          className="flex-1 min-w-[240px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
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
      </div>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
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
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Memuat data gudang...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageLogistik ? 8 : 7}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Belum ada data stok gudang.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {item.nama_komoditas}
                      </div>
                      <span
                        className={`inline-block mt-0.5 text-[11px] font-medium px-1.5 py-0.5 rounded border ${zonaBadgeStyle(
                          item.zona_het,
                        )}`}
                      >
                        {item.zona_het}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800">{item.nama_gudang}</div>
                      <div className="text-xs text-slate-500">
                        {item.wilayah} · {item.provinsi} ({item.kawasan})
                      </div>
                    </td>
                    <td className="px-4 py-3 min-w-[160px]">
                      <div className="text-xs text-slate-700 tabular-nums mb-1">
                        {item.stok_ton} / {item.kapasitas_gudang_ton} ton
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-1.5 rounded-full ${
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
                    <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                      {item.konsumsi_harian_ton} ton
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {item.ketahanan_hari} hari
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-md border ${stokStatusBadge(
                          item.status_stok,
                        )}`}
                      >
                        {item.status_stok}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      <div>{item.updater?.name || "Sistem"}</div>
                      <div className="tabular-nums">{formatDate(item.updated_at)}</div>
                    </td>
                    {canManageLogistik && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="px-2.5 py-1 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-medium cursor-pointer"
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

      {editingItem && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-lg border border-slate-200 shadow-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex justify-between items-center">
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
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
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
                    className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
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
                    className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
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
                  className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
                  required
                />
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  Estimasi ketahanan:{" "}
                  {Math.floor(
                    Number(form.stok_ton || 0) /
                      Math.max(Number(form.konsumsi_harian_ton || 1), 0.1),
                  )}{" "}
                  hari
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-3.5 py-2 rounded-md border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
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
