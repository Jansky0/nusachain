import { useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { KAWASAN_VALUES } from "../utils/indonesiaRegions";

const TODAY_TEXT = new Date().toLocaleDateString("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export default function EwsDecisionModal({
  open,
  onClose,
  overview,
  kawasan = "",
  onSuccess,
}) {
  const { user } = useAuth();
  const top = overview?.top_disparity;
  const [form, setForm] = useState({
    kawasan: kawasan || top?.kawasan || "Kawasan Tengah",
    provinsi: top?.provinsi || "",
    wilayah: top?.wilayah || "",
    level_krisis: overview?.ews_code || "SIAGA KRISIS 1",
    tindakan: "Operasi Pasar Murah",
    komoditas_fokus: top?.nama_komoditas || "Beras Medium",
    kuota_rekomendasi_ton: "12",
    lokasi_intervensi: top?.nama_gudang || (top?.wilayah ? `Pasar Rakyat ${top.wilayah}` : ""),
    catatan_keputusan:
      overview?.rekomendasi_otomatis ||
      "Rekomendasi operasi pasar murah guna menstabilkan harga pangan di atas HET.",
    publikasikan_berita: true,
  });
  const [dokumen, setDokumen] = useState(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const formData = new FormData();
    formData.append("kawasan", form.kawasan);
    if (form.provinsi) formData.append("provinsi", form.provinsi);
    formData.append("wilayah", form.wilayah);
    formData.append("level_krisis", form.level_krisis);
    formData.append("tindakan", form.tindakan);
    formData.append("komoditas_fokus", form.komoditas_fokus);
    formData.append(
      "kuota_rekomendasi_ton",
      form.tindakan === "Operasi Pasar Murah"
        ? form.kuota_rekomendasi_ton || "0"
        : "0",
    );
    formData.append("lokasi_intervensi", form.lokasi_intervensi);
    formData.append("catatan_keputusan", form.catatan_keputusan);
    formData.append("publikasikan_berita", form.publikasikan_berita ? "1" : "0");
    if (dokumen) {
      formData.append("dokumen", dokumen);
    }

    try {
      const created = await apiRequest("/ews", {
        method: "POST",
        body: formData,
      });
      onSuccess?.(created);
      setPreviewMode(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto print-only-modal">
      <div className="w-full max-w-xl bg-white rounded-lg border border-slate-200 shadow-lg overflow-hidden print-sheet my-8">
        <div className="px-5 py-4 border-b border-slate-200 flex justify-between items-center no-print">
          <div>
            <h2 className="font-semibold text-base text-slate-900">
              {previewMode
                ? "Berita Acara Keputusan Intervensi Pasar"
                : "Keputusan Peringatan Krisis (EWS)"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Catat instruksi operasi pasar atau penundaan peringatan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label="Tutup"
          >
            ✕
          </button>
        </div>

        {previewMode ? (
          <div className="p-6 space-y-5">
            <div className="border-b border-slate-300 pb-3 text-center">
              <div className="text-xs font-medium text-slate-500">
                Satgas Pangan &amp; Logistik Wilayah 3T
              </div>
              <h3 className="text-base font-semibold text-slate-900 mt-1">
                Berita Acara Rekomendasi Operasi Pasar
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{TODAY_TEXT}</p>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm border border-slate-200 rounded-md p-4">
              <div>
                <dt className="text-xs text-slate-500">Wilayah</dt>
                <dd className="font-medium text-slate-900">{form.wilayah}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Status EWS</dt>
                <dd className="font-medium text-red-700">{form.level_krisis}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Tindakan</dt>
                <dd className="font-medium text-slate-900">{form.tindakan}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Komoditas &amp; kuota</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {form.komoditas_fokus}
                  {form.tindakan === "Operasi Pasar Murah"
                    ? ` (${form.kuota_rekomendasi_ton} ton)`
                    : ""}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Lokasi intervensi</dt>
                <dd className="font-medium text-slate-900">
                  {form.lokasi_intervensi || "-"}
                </dd>
              </div>
            </dl>

            <div className="text-sm text-slate-800 leading-relaxed">
              <div className="text-xs font-medium text-slate-500 mb-1">
                Pertimbangan &amp; instruksi
              </div>
              <p className="whitespace-pre-line">{form.catatan_keputusan}</p>
            </div>

            <div className="pt-4 flex justify-end">
              <div className="text-center text-xs w-56">
                <div className="text-slate-600">Petugas berwenang,</div>
                <div className="h-12" />
                <div className="font-semibold text-slate-900 underline">
                  {user?.name}
                </div>
                {user?.nip && (
                  <div className="text-slate-500 tabular-nums">NIP {user.nip}</div>
                )}
                <div className="text-slate-500">{user?.instansi}</div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => setPreviewMode(false)}
                className="px-3.5 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium cursor-pointer"
              >
                Cetak / PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewMode(false);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-md bg-slate-900 text-white text-sm font-medium cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {error && (
              <div className="p-3 text-xs text-red-700 rounded-md bg-red-50 border border-red-200">
                {error}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Tindakan
                </label>
                <select
                  name="tindakan"
                  value={form.tindakan}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                >
                  <option value="Operasi Pasar Murah">Operasi Pasar Murah</option>
                  <option value="Tunda Peringatan">Tunda Peringatan</option>
                </select>
              </div>
              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Status krisis
                </label>
                <input
                  name="level_krisis"
                  value={form.level_krisis}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Kawasan
                </label>
                <select
                  name="kawasan"
                  value={form.kawasan}
                  onChange={handleChange}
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
                  Provinsi (opsional)
                </label>
                <input
                  name="provinsi"
                  value={form.provinsi}
                  onChange={handleChange}
                  placeholder="Kepulauan Riau / NTT / Maluku"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Wilayah
                </label>
                <input
                  name="wilayah"
                  value={form.wilayah}
                  onChange={handleChange}
                  placeholder="Ranai (Natuna) / Kalabahi (Alor)"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Komoditas fokus
                </label>
                <input
                  name="komoditas_fokus"
                  value={form.komoditas_fokus}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  required
                />
              </div>
              {form.tindakan === "Operasi Pasar Murah" && (
                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Kuota (ton)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    name="kuota_rekomendasi_ton"
                    value={form.kuota_rekomendasi_ton}
                    onChange={handleChange}
                    className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
                  />
                </div>
              )}
              <div
                className={
                  form.tindakan === "Operasi Pasar Murah" ? "" : "sm:col-span-2"
                }
              >
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Lokasi pasar / gudang
                </label>
                <input
                  name="lokasi_intervensi"
                  value={form.lokasi_intervensi}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Catatan keputusan
                </label>
                <textarea
                  rows={3}
                  name="catatan_keputusan"
                  value={form.catatan_keputusan}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block mb-1 text-xs font-medium text-slate-700">
                  Lampiran dokumen (opsional, PDF/gambar maks 5 MB)
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => setDokumen(e.target.files[0] || null)}
                  className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:bg-slate-100 file:text-slate-700 file:text-xs file:font-medium"
                />
              </div>
              {form.tindakan === "Operasi Pasar Murah" && (
                <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    name="publikasikan_berita"
                    checked={form.publikasikan_berita}
                    onChange={handleChange}
                  />
                  Terbitkan juga ke katalog berita warga
                </label>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 flex flex-wrap justify-between items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewMode(true)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
              >
                Pratinjau cetak
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Menyimpan..." : "Simpan Keputusan"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
