import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";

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

export default function KomoditasFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState(INITIAL_FORM);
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

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const payload = {
      ...form,
      het_resmi: Number(form.het_resmi),
      harga_pasar: Number(form.harga_pasar),
      stok_ton: Number(form.stok_ton),
      kapasitas_gudang_ton: Number(form.kapasitas_gudang_ton || 150),
      konsumsi_harian_ton: Number(form.konsumsi_harian_ton || 6),
    };

    try {
      await apiRequest(isEdit ? `/komoditas/${id}` : "/komoditas", {
        method: isEdit ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      navigate("/komoditas");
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
    <section className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-lg p-6">
      <div className="mb-5 pb-4 border-b border-slate-200">
        <Link
          to="/komoditas"
          className="text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          &larr; Kembali ke Komoditas &amp; Berita
        </Link>
        <h1 className="mt-2 text-lg font-semibold text-slate-900">
          {isEdit ? "Edit Komoditas & HET" : "Tambah Komoditas & HET"}
        </h1>
      </div>

      {error && (
        <div className="p-3 mb-4 text-xs text-red-700 rounded-md bg-red-50 border border-red-200">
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
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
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
            Provinsi
          </label>
          <input
            name="provinsi"
            value={form.provinsi}
            onChange={handleChange}
            placeholder="Kepulauan Riau / NTT / Maluku / Papua"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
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
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Zona HET Bapanas
          </label>
          <select
            name="zona_het"
            value={form.zona_het}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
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
              ZONA_HET_OPTIONS.find((z) => z.value === form.zona_het)?.berasRef ||
                13100,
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
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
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
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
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
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Gudang penyangga
          </label>
          <input
            name="nama_gudang"
            value={form.nama_gudang}
            onChange={handleChange}
            placeholder="Gudang Bulog Kancab Kalabahi"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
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
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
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
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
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
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
          />
        </div>

        <div className="sm:col-span-2 pt-2 flex justify-end gap-2">
          <Link
            to="/komoditas"
            className="px-3.5 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </form>
    </section>
  );
}
