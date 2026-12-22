import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { KAWASAN_VALUES } from "../utils/indonesiaRegions";
import { ArrowLeftIcon, InboxAlertIcon } from "../components/Icons";

const ACCEPTED_FILES = ".jpg,.jpeg,.png,.webp,.pdf";
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const STATUS_LIST = [
  "Menunggu Verifikasi",
  "Terverifikasi",
  "Ditindaklanjuti",
  "Ditolak",
];

export default function AduanFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({
    nama_pelapor: user?.name || "",
    kawasan: "Kawasan Tengah",
    provinsi: "",
    wilayah: "",
    lokasi_pasar: "",
    nama_komoditas: "",
    komoditas_id: "",
    harga_dilaporkan: "",
    het_acuan: "",
    keterangan: "",
    status_verifikasi: "Menunggu Verifikasi",
    catatan_disposisi: "",
  });
  const [komoditasOptions, setKomoditasOptions] = useState([]);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [currentFileName, setCurrentFileName] = useState("");
  const [removeFoto, setRemoveFoto] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/komoditas")
      .then((data) => {
        if (Array.isArray(data)) setKomoditasOptions(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit) return;

    let active = true;
    async function loadAduan() {
      try {
        const data = await apiRequest(`/aduan/${id}`);
        if (!active) return;
        setForm({
          nama_pelapor: data.nama_pelapor || "",
          kawasan: data.kawasan || "Kawasan Tengah",
          provinsi: data.provinsi || "",
          wilayah: data.wilayah || "",
          lokasi_pasar: data.lokasi_pasar || "",
          nama_komoditas: data.nama_komoditas || "",
          komoditas_id: data.komoditas_id ? String(data.komoditas_id) : "",
          harga_dilaporkan: String(data.harga_dilaporkan ?? ""),
          het_acuan: String(data.het_acuan ?? ""),
          keterangan: data.keterangan || "",
          status_verifikasi: data.status_verifikasi || "Menunggu Verifikasi",
          catatan_disposisi: data.catatan_disposisi || "",
        });
        setCurrentFileName(data.nama_foto || "");
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAduan();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === "nama_komoditas") {
        const matched = komoditasOptions.find((k) => k.nama_komoditas === value);
        if (matched) {
          if (!current.het_acuan) next.het_acuan = String(matched.het_resmi);
          if (!current.provinsi && matched.provinsi) next.provinsi = matched.provinsi;
          if (!current.wilayah && matched.wilayah) next.wilayah = matched.wilayah;
          if (matched.kawasan) next.kawasan = matched.kawasan;
          next.komoditas_id = String(matched.id);
        }
      }
      return next;
    });
  }

  function handleFileChange(event) {
    const selected = event.target.files[0] || null;
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl("");
    }

    if (selected && selected.size > MAX_FILE_SIZE) {
      setError("Ukuran file bukti maksimal 5 MB.");
      event.target.value = "";
      setFile(null);
      return;
    }

    setError("");
    setFile(selected);
    if (selected) {
      setRemoveFoto(false);
      if (selected.type.startsWith("image/")) {
        setPreviewUrl(URL.createObjectURL(selected));
      }
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const formData = new FormData();
    formData.append("nama_pelapor", form.nama_pelapor);
    formData.append("kawasan", form.kawasan);
    if (form.provinsi) formData.append("provinsi", form.provinsi);
    formData.append("wilayah", form.wilayah);
    formData.append("lokasi_pasar", form.lokasi_pasar);
    formData.append("nama_komoditas", form.nama_komoditas);
    if (form.komoditas_id) formData.append("komoditas_id", form.komoditas_id);
    formData.append("harga_dilaporkan", form.harga_dilaporkan);
    formData.append("het_acuan", form.het_acuan);
    formData.append("keterangan", form.keterangan);
    formData.append("status_verifikasi", form.status_verifikasi);
    formData.append("catatan_disposisi", form.catatan_disposisi);
    if (file) {
      formData.append("foto_bukti", file);
    }
    if (isEdit) {
      formData.append("_method", "PATCH");
      if (!file && removeFoto) {
        formData.append("remove_foto", "1");
      }
    }

    try {
      const data = await apiRequest(isEdit ? `/aduan/${id}` : "/aduan", {
        method: "POST",
        body: formData,
      });
      navigate(`/aduan/${data.id ?? id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Memuat formulir...
      </div>
    );
  }

  const uniqueKomoditas = [
    ...new Map(komoditasOptions.map((k) => [k.nama_komoditas, k])).values(),
  ];

  return (
    <section className="max-w-2xl mx-auto nc-card overflow-hidden">
      <div className="nc-card-header px-6 py-4">
        <Link
          to={isEdit ? `/aduan/${id}` : "/aduan"}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" />
          Kembali
        </Link>
        <div className="mt-2.5 flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/70 inline-flex items-center justify-center shrink-0">
            <InboxAlertIcon className="w-4.5 h-4.5" />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              {isEdit ? "Edit Aduan Harga" : "Input Temuan Harga"}
            </h1>
            <p className="text-xs text-slate-500">
              Catat laporan harga pasar beserta bukti foto atau nota lapangan.
            </p>
          </div>
        </div>
      </div>

      <div className="p-6">
        {error && (
          <div className="p-3 mb-4 text-xs text-red-700 rounded-lg bg-red-50 border border-red-200">
            {error}
          </div>
        )}

      <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Nama pelapor
          </label>
          <input
            name="nama_pelapor"
            value={form.nama_pelapor}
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
            className="nc-input w-full px-3 py-2"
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
            placeholder="Kepulauan Riau / NTT / Maluku"
            className="nc-input w-full px-3 py-2"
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
            className="nc-input w-full px-3 py-2"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Lokasi pasar / toko
          </label>
          <input
            name="lokasi_pasar"
            value={form.lokasi_pasar}
            onChange={handleChange}
            placeholder="Pasar Inpres Lipa Kalabahi"
            className="nc-input w-full px-3 py-2"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Komoditas
          </label>
          <input
            name="nama_komoditas"
            list="komoditas-list"
            value={form.nama_komoditas}
            onChange={handleChange}
            placeholder="Beras Medium"
            className="nc-input w-full px-3 py-2"
            required
          />
          <datalist id="komoditas-list">
            {uniqueKomoditas.map((k) => (
              <option key={k.id} value={k.nama_komoditas} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Harga temuan (Rp)
          </label>
          <input
            type="number"
            min="100"
            name="harga_dilaporkan"
            value={form.harga_dilaporkan}
            onChange={handleChange}
            className="nc-input w-full px-3 py-2 tabular-nums"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            HET acuan (Rp)
          </label>
          <input
            type="number"
            min="100"
            name="het_acuan"
            value={form.het_acuan}
            onChange={handleChange}
            className="nc-input w-full px-3 py-2 tabular-nums"
            required
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Keterangan
          </label>
          <textarea
            rows={2}
            name="keterangan"
            value={form.keterangan}
            onChange={handleChange}
            className="nc-input w-full px-3 py-2"
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Status
          </label>
          <select
            name="status_verifikasi"
            value={form.status_verifikasi}
            onChange={handleChange}
            className="nc-input w-full px-3 py-2"
          >
            {STATUS_LIST.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Catatan disposisi
          </label>
          <input
            name="catatan_disposisi"
            value={form.catatan_disposisi}
            onChange={handleChange}
            className="nc-input w-full px-3 py-2"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Foto bukti (opsional, JPG/PNG/WEBP/PDF maks 5 MB)
          </label>
          <input
            type="file"
            accept={ACCEPTED_FILES}
            onChange={handleFileChange}
            className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:bg-slate-100 file:text-slate-700 file:text-xs file:font-medium"
          />
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Pratinjau foto baru"
              className="mt-3 max-h-52 rounded-md border border-slate-200"
            />
          )}
          {isEdit && currentFileName && !file && (
            <label className="mt-3 flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={removeFoto}
                onChange={(e) => setRemoveFoto(e.target.checked)}
              />
              Hapus lampiran saat ini ({currentFileName})
            </label>
          )}
        </div>

        <div className="sm:col-span-2 pt-3 border-t border-slate-200 flex justify-end gap-2">
          <Link
            to={isEdit ? `/aduan/${id}` : "/aduan"}
            className="nc-btn-secondary px-4 py-2 text-sm"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="nc-btn-primary px-5 py-2 text-sm"
          >
            {submitting ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </form>
      </div>
    </section>
  );
}
