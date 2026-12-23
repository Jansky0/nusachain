import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { ArrowLeftIcon } from "../components/Icons";
import { formatRupiah } from "../utils/format";
import {
  KAWASAN_VALUES,
  ZONA_HET_OPTIONS,
} from "../utils/indonesiaRegions";

const INITIAL_FORM = {
  nama_komoditas: "",
  satuan: "kg",
  kawasan: "Kawasan Tengah",
  provinsi: "",
  wilayah: "",
  nama_gudang: "",
  het_resmi: "",
  zona_het: "Zona 2",
  nomor_sk_bapanas: "Perbadan Pangan No. 5/2024 (Zona 2)",
  harga_pasar: "",
  stok_ton: "",
  kapasitas_gudang_ton: "150",
  konsumsi_harian_ton: "6",
};

const ALASAN_PRESETS = [
  "Penyesuaian SK / Perbadan Pangan Bapanas terbaru",
  "Kenaikan biaya distribusi dan ongkos angkut laut wilayah 3T",
  "Penyesuaian harga pokok produksi (HPP) nasional",
  "Keterbatasan pasokan akibat faktor cuaca / musim panen",
];

function buildHetNewsTemplate(form, oldHet, newHet, reasonText) {
  const arah = newHet > oldHet ? "Naik" : "Turun";
  const oldFmt = `${formatRupiah(oldHet)}/${form.satuan || "kg"}`;
  const newFmt = `${formatRupiah(newHet)}/${form.satuan || "kg"}`;
  const reason = reasonText.trim() || "(isi alasan penyesuaian HET)";

  const judul = `Penyesuaian HET ${form.nama_komoditas} di ${form.wilayah}: ${arah} menjadi ${newFmt}`;
  const ringkasan = `HET resmi ${form.nama_komoditas} (${form.zona_het}) disesuaikan dari ${oldFmt} menjadi ${newFmt}. Alasan: ${reason}`;
  const isi = [
    `Pemerintah melalui acuan regulasi (${form.nomor_sk_bapanas || "SK HET terbaru"}) menetapkan penyesuaian Harga Eceran Tertinggi (HET) ${form.nama_komoditas} wilayah ${form.wilayah}${form.provinsi ? `, ${form.provinsi}` : ""} (${form.zona_het}) dari ${oldFmt} menjadi ${newFmt}.`,
    `Alasan penyesuaian: ${reason}`,
    `Masyarakat diimbau melaporkan melalui aplikasi NusaChain apabila menemukan penjualan di atas batas HET terbaru.`,
  ].join("\n\n");

  return { judul, ringkasan, isi };
}

export default function KomoditasFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState(INITIAL_FORM);
  const [originalHet, setOriginalHet] = useState(null);
  const [publishHetNews, setPublishHetNews] = useState(true);
  const [alasanPreset, setAlasanPreset] = useState(ALASAN_PRESETS[0]);
  const [alasanCustom, setAlasanCustom] = useState(ALASAN_PRESETS[0]);
  const [customJudul, setCustomJudul] = useState("");
  const [customRingkasan, setCustomRingkasan] = useState("");

  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isEdit) return;

    let active = true;
    async function loadKomoditas() {
      try {
        const data = await apiRequest(`/komoditas/${id}`);
        if (!active) return;
        setForm({
          nama_komoditas: data.nama_komoditas || "",
          satuan: data.satuan || "kg",
          kawasan: data.kawasan || "Kawasan Tengah",
          provinsi: data.provinsi || "",
          wilayah: data.wilayah || "",
          nama_gudang: data.nama_gudang || "",
          het_resmi: String(data.het_resmi ?? ""),
          zona_het: data.zona_het || "Zona 2",
          nomor_sk_bapanas: data.nomor_sk_bapanas || "",
          harga_pasar: String(data.harga_pasar ?? ""),
          stok_ton: String(data.stok_ton ?? ""),
          kapasitas_gudang_ton: String(data.kapasitas_gudang_ton ?? "150"),
          konsumsi_harian_ton: String(data.konsumsi_harian_ton ?? "6"),
        });
        setOriginalHet(Number(data.het_resmi ?? 0));
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadKomoditas();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === "zona_het") {
        const ref = ZONA_HET_OPTIONS.find((z) => z.value === value);
        if (ref) {
          next.nomor_sk_bapanas = ref.skDefault;
        }
      }
      return next;
    });
  }

  function handlePresetChange(value) {
    setAlasanPreset(value);
    if (value === "lainnya") {
      setAlasanCustom("");
    } else {
      setAlasanCustom(value);
    }
    setCustomJudul("");
    setCustomRingkasan("");
  }

  const newHet = Number(form.het_resmi || 0);
  const hetChanged =
    isEdit && originalHet !== null && newHet > 0 && newHet !== originalHet;
  const hetDiff = hetChanged ? newHet - originalHet : 0;
  const hetDiffPct =
    hetChanged && originalHet > 0
      ? ((hetDiff / originalHet) * 100).toFixed(1)
      : "0.0";

  const generated = hetChanged
    ? buildHetNewsTemplate(form, originalHet, newHet, alasanCustom)
    : { judul: "", ringkasan: "", isi: "" };

  const activeJudul = customJudul || generated.judul;
  const activeRingkasan = customRingkasan || generated.ringkasan;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (hetChanged && publishHetNews && !alasanCustom.trim()) {
      setError("Alasan penyesuaian HET wajib diisi sebelum menerbitkan berita.");
      return;
    }

    setSubmitting(true);

    const payload = {
      ...form,
      het_resmi: Number(form.het_resmi),
      harga_pasar: Number(form.harga_pasar),
      stok_ton: Number(form.stok_ton),
      kapasitas_gudang_ton: Number(form.kapasitas_gudang_ton || 150),
      konsumsi_harian_ton: Number(form.konsumsi_harian_ton || 6),
    };

    if (hetChanged && publishHetNews) {
      payload.publikasikan_berita_het = true;
      payload.alasan_perubahan_het = alasanCustom.trim();
      payload.judul_berita_het = activeJudul.trim();
      payload.ringkasan_berita_het = activeRingkasan.trim();
      payload.isi_berita_het = generated.isi;
    }

    try {
      const res = await apiRequest(isEdit ? `/komoditas/${id}` : "/komoditas", {
        method: isEdit ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      if (res?.berita_terbit) {
        navigate("/komoditas", {
          state: {
            flashMessage: `HET ${form.nama_komoditas} diperbarui & berita "${res.berita_terbit.judul}" diterbitkan.`,
            flashLink: "/berita",
          },
        });
      } else {
        navigate("/komoditas");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Memuat data komoditas...
      </div>
    );
  }

  return (
    <section className="max-w-2xl mx-auto nc-card overflow-hidden">
      <div className="nc-card-header px-6 py-4">
        <Link
          to="/komoditas"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" />
          Kembali ke Komoditas &amp; HET
        </Link>
        <div className="mt-2">
          <h1 className="text-lg font-semibold text-slate-900">
            {isEdit ? "Edit Komoditas & HET" : "Tambah Komoditas & HET"}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tetapkan acuan HET Bapanas sesuai zona provinsi dan kapasitas gudang penyangga.
          </p>
        </div>
      </div>

      <div className="p-6">
        {error && (
          <div className="p-3 mb-4 text-xs text-red-700 rounded-lg bg-red-50 border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block mb-1 text-xs font-medium text-slate-700">
              Nama komoditas
            </label>
            <input
              name="nama_komoditas"
              value={form.nama_komoditas}
              onChange={handleChange}
              className="nc-input w-full px-3 py-2"
              required
            />
          </div>
          <div>
            <label className="block mb-1 text-xs font-medium text-slate-700">
              Satuan
            </label>
            <input
              name="satuan"
              value={form.satuan}
              onChange={handleChange}
              className="nc-input w-full px-3 py-2"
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
              Provinsi
            </label>
            <input
              name="provinsi"
              value={form.provinsi}
              onChange={handleChange}
              placeholder="Kepulauan Riau / NTT / Maluku / Papua"
              className="nc-input w-full px-3 py-2"
              required
            />
          </div>
          <div>
            <label className="block mb-1 text-xs font-medium text-slate-700">
              Wilayah / kabupaten
            </label>
            <input
              name="wilayah"
              value={form.wilayah}
              onChange={handleChange}
              placeholder="Ranai (Natuna) / Saumlaki (Kep. Tanimbar)"
              className="nc-input w-full px-3 py-2"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block mb-1 text-xs font-medium text-slate-700">
              Zona HET Bapanas
            </label>
            <select
              name="zona_het"
              value={form.zona_het}
              onChange={handleChange}
              className="nc-select w-full px-3 py-2"
            >
              {ZONA_HET_OPTIONS.map((z) => (
                <option key={z.value} value={z.value}>
                  {z.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
              Acuan beras medium:{" "}
              Rp{" "}
              {Number(
                ZONA_HET_OPTIONS.find((z) => z.value === form.zona_het)
                  ?.berasRef || 13100,
              ).toLocaleString("id-ID")}
              /kg
            </p>
          </div>
          <div className="sm:col-span-2">
            <label className="block mb-1 text-xs font-medium text-slate-700">
              Nomor SK regulasi Bapanas / HET
            </label>
            <input
              name="nomor_sk_bapanas"
              value={form.nomor_sk_bapanas}
              onChange={handleChange}
              className="nc-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block mb-1 text-xs font-medium text-slate-700">
              HET resmi (Rp)
            </label>
            <input
              type="number"
              min="100"
              name="het_resmi"
              value={form.het_resmi}
              onChange={handleChange}
              className="nc-input w-full px-3 py-2 tabular-nums"
              required
            />
          </div>
          <div>
            <label className="block mb-1 text-xs font-medium text-slate-700">
              Harga pasar (Rp)
            </label>
            <input
              type="number"
              min="100"
              name="harga_pasar"
              value={form.harga_pasar}
              onChange={handleChange}
              className="nc-input w-full px-3 py-2 tabular-nums"
              required
            />
          </div>

          {/* Template Berita Penyesuaian HET (Muncul otomatis saat nilai HET diubah) */}
          {hetChanged && (
            <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50/80 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">
                  Perubahan HET Terdeteksi
                </span>
                <span className="tabular-nums text-slate-700">
                  {formatRupiah(originalHet)} &rarr;{" "}
                  <strong className="text-slate-950">
                    {formatRupiah(newHet)}
                  </strong>{" "}
                  <span
                    className={`font-semibold ${
                      hetDiff > 0 ? "text-red-700" : "text-emerald-700"
                    }`}
                  >
                    ({hetDiff > 0 ? "+" : ""}
                    {hetDiffPct}%)
                  </span>
                </span>
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishHetNews}
                  onChange={(e) => setPublishHetNews(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Terbitkan berita pemberitahuan penyesuaian HET ke halaman Berita &amp; aplikasi warga
                </span>
              </label>

              {publishHetNews && (
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <div>
                    <label className="block mb-1 text-xs font-medium text-slate-700">
                      Template alasan penyesuaian
                    </label>
                    <select
                      value={alasanPreset}
                      onChange={(e) => handlePresetChange(e.target.value)}
                      className="nc-select w-full px-3 py-2 text-xs"
                    >
                      {ALASAN_PRESETS.map((reason) => (
                        <option key={reason} value={reason}>
                          {reason}
                        </option>
                      ))}
                      <option value="lainnya">Tulis alasan lainnya...</option>
                    </select>
                  </div>

                  <div>
                    <label className="block mb-1 text-xs font-medium text-slate-700">
                      Alasan penyesuaian HET (wajib)
                    </label>
                    <textarea
                      rows={2}
                      value={alasanCustom}
                      onChange={(e) => setAlasanCustom(e.target.value)}
                      placeholder="Jelaskan dasar kenaikan/penurunan harga HET..."
                      className="nc-input w-full px-3 py-2 text-xs"
                      required={publishHetNews}
                    />
                  </div>

                  <div>
                    <label className="block mb-1 text-xs font-medium text-slate-700">
                      Judul berita (template otomatis, bisa diedit)
                    </label>
                    <input
                      value={activeJudul}
                      onChange={(e) => setCustomJudul(e.target.value)}
                      className="nc-input w-full px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block mb-1 text-xs font-medium text-slate-700">
                      Ringkasan berita (template otomatis, bisa diedit)
                    </label>
                    <textarea
                      rows={2}
                      value={activeRingkasan}
                      onChange={(e) => setCustomRingkasan(e.target.value)}
                      className="nc-input w-full px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="block mb-1 text-xs font-medium text-slate-700">
              Gudang penyangga
            </label>
            <input
              name="nama_gudang"
              value={form.nama_gudang}
              onChange={handleChange}
              placeholder="Gudang Bulog Kancab Kalabahi"
              className="nc-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block mb-1 text-xs font-medium text-slate-700">
              Stok saat ini (ton)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              name="stok_ton"
              value={form.stok_ton}
              onChange={handleChange}
              className="nc-input w-full px-3 py-2 tabular-nums"
              required
            />
          </div>
          <div>
            <label className="block mb-1 text-xs font-medium text-slate-700">
              Kapasitas gudang (ton)
            </label>
            <input
              type="number"
              step="0.1"
              min="1"
              name="kapasitas_gudang_ton"
              value={form.kapasitas_gudang_ton}
              onChange={handleChange}
              className="nc-input w-full px-3 py-2 tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block mb-1 text-xs font-medium text-slate-700">
              Konsumsi harian (ton/hari)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              name="konsumsi_harian_ton"
              value={form.konsumsi_harian_ton}
              onChange={handleChange}
              className="nc-input w-full px-3 py-2 tabular-nums"
            />
          </div>

          <div className="sm:col-span-2 pt-3 border-t border-slate-200 flex justify-end gap-2">
            <Link to="/komoditas" className="nc-btn-secondary px-4 py-2 text-sm">
              Batal
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="nc-btn-primary px-5 py-2 text-sm"
            >
              {submitting
                ? "Menyimpan..."
                : hetChanged && publishHetNews
                  ? "Simpan & Terbitkan Berita"
                  : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
