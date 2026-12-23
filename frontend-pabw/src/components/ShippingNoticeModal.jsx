import { useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { formatDate } from "../utils/format";

function buildInitialForm(kapal, user) {
  const wave = Number(kapal.tinggi_gelombang_m ?? 0).toFixed(1);
  const speed = Number(kapal.kecepatan_knot ?? 0).toFixed(1);
  const etaText = formatDate(kapal.eta_tiba);
  const area = kapal.lokasi_perairan || kapal.rute_tujuan;
  const route = `${kapal.rute_asal} → ${kapal.rute_tujuan}`;
  const isDelayed = kapal.status_pelayaran === "Tertunda Cuaca";

  const judul = isDelayed
    ? `Info Pelayaran: ${kapal.nama_kapal} Tertunda Cuaca di ${area}`
    : `Info Pelayaran: ${kapal.nama_kapal} (${route})`;

  const ringkasan = isDelayed
    ? `${kapal.nama_kapal} tujuan ${kapal.rute_tujuan} menahan laju akibat gelombang ${wave} m di ${area}. Estimasi tiba terbaru ${etaText}.`
    : `Status pelayaran ${kapal.nama_kapal} pada rute ${route} saat ini ${kapal.status_pelayaran} (${speed} kn, gelombang ${wave} m, ETA ${etaText}).`;

  const details = [
    `Kapal: ${kapal.nama_kapal} (${kapal.kode_kapal}${kapal.koridor_trayek ? ` · ${kapal.koridor_trayek}` : ""})`,
    `Rute: ${kapal.rute_asal}${kapal.pelabuhan_transit ? ` → ${kapal.pelabuhan_transit}` : ""} → ${kapal.rute_tujuan}`,
    `Status & Cuaca: ${kapal.status_pelayaran}, gelombang ${wave} m di ${area}, kecepatan ${speed} knot`,
    `Estimasi Tiba (ETA): ${etaText}`,
    `Muatan (${Number(kapal.kapasitas_ton || 0).toLocaleString("id-ID")} ton): ${kapal.muatan_utama}`,
  ];
  if (kapal.catatan) {
    details.push(`Catatan Lapangan: ${kapal.catatan}`);
  }
  details.push(
    "Pemberitahuan ini hanya menginformasikan kondisi pelayaran dan tidak mengubah acuan harga/HET pangan.",
  );

  return {
    judul,
    kawasan: kapal.kawasan || "Kawasan Tengah",
    wilayah: route,
    sumber: user?.instansi || "Syahbandar & Koordinator Tol Laut",
    ringkasan,
    isi_lengkap: details.join("\n"),
    includeDampak: false,
    dampak_sebelum: isDelayed
      ? `Tertunda · Ombak ${wave} m`
      : `${kapal.status_pelayaran} · Ombak ${wave} m`,
    dampak_sesudah: `ETA ${etaText}`,
  };
}

export default function ShippingNoticeModal({ kapal, onClose, onPublished }) {
  const { user } = useAuth();
  const [form, setForm] = useState(() =>
    kapal ? buildInitialForm(kapal, user) : null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!kapal || !form) return null;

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

    try {
      const created = await apiRequest("/berita", {
        method: "POST",
        body: JSON.stringify({
          judul: form.judul,
          kategori: "Info Pelayaran",
          kawasan: form.kawasan,
          wilayah: form.wilayah,
          ringkasan: form.ringkasan,
          isi_lengkap: form.isi_lengkap,
          dampak_sebelum: form.includeDampak ? form.dampak_sebelum || null : null,
          dampak_sesudah: form.includeDampak ? form.dampak_sesudah || null : null,
          sumber: form.sumber,
        }),
      });
      onPublished?.(created);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl nc-card overflow-hidden my-8">
        <div className="nc-card-header px-5 py-4 flex justify-between items-start gap-3">
          <div>
            <h2 className="font-semibold text-base text-slate-900">
              Terbitkan Info Pelayaran
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Umumkan kondisi kapal ({kapal.nama_kapal}) ke katalog berita tanpa mengubah harga pangan atau HET.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 text-xs text-red-700 rounded-md bg-red-50 border border-red-200">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block mb-1 text-xs font-medium text-slate-700">
                Judul pemberitahuan
              </label>
              <input
                name="judul"
                value={form.judul}
                onChange={handleChange}
                className="nc-input w-full px-3 py-2"
                required
              />
            </div>

            <div>
              <label className="block mb-1 text-xs font-medium text-slate-700">
                Rute / wilayah
              </label>
              <input
                name="wilayah"
                value={form.wilayah}
                onChange={handleChange}
                className="nc-input w-full px-3 py-2"
                required
              />
            </div>

            <div>
              <label className="block mb-1 text-xs font-medium text-slate-700">
                Sumber informasi
              </label>
              <input
                name="sumber"
                value={form.sumber}
                onChange={handleChange}
                className="nc-input w-full px-3 py-2"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block mb-1 text-xs font-medium text-slate-700">
                Ringkasan singkat
              </label>
              <textarea
                rows={2}
                name="ringkasan"
                value={form.ringkasan}
                onChange={handleChange}
                className="nc-input w-full px-3 py-2"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block mb-1 text-xs font-medium text-slate-700">
                Detail berita pelayaran
              </label>
              <textarea
                rows={4}
                name="isi_lengkap"
                value={form.isi_lengkap}
                onChange={handleChange}
                className="nc-input w-full px-3 py-2 text-xs leading-relaxed"
                required
              />
            </div>

            <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                name="includeDampak"
                checked={form.includeDampak}
                onChange={handleChange}
              />
              Sertakan perbandingan kondisi / estimasi (opsional)
            </label>

            {form.includeDampak && (
              <>
                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Kondisi saat ini
                  </label>
                  <input
                    name="dampak_sebelum"
                    value={form.dampak_sebelum}
                    onChange={handleChange}
                    placeholder="Tertunda gelombang 2,8 m"
                    className="nc-input w-full px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Estimasi / tindak lanjut
                  </label>
                  <input
                    name="dampak_sesudah"
                    value={form.dampak_sesudah}
                    onChange={handleChange}
                    placeholder="ETA 25 Des 2026"
                    className="nc-input w-full px-3 py-2"
                  />
                </div>
              </>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="nc-btn-secondary px-3.5 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="nc-btn-primary px-4 py-2 text-sm"
            >
              {submitting ? "Menerbitkan..." : "Terbitkan Info Pelayaran"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
