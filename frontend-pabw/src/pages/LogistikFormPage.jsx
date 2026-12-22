import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { formatDateInput } from "../utils/format";

const INITIAL_FORM = {
  kode_kapal: "",
  mmsi: "",
  nama_kapal: "",
  rute_asal: "",
  pelabuhan_transit: "",
  rute_tujuan: "",
  muatan_utama: "",
  kapasitas_ton: "",
  eta_tiba: "",
  tinggi_gelombang_m: "1.5",
  kecepatan_knot: "10.0",
  haluan_derajat: "45",
  status_pelayaran: "Berlayar",
  persentase_progres: "0",
  latitude: "-8.520000",
  longitude: "124.205000",
  catatan: "",
};

export default function LogistikFormPage() {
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
    async function loadKapal() {
      try {
        const data = await apiRequest(`/logistik/${id}`);
        if (!active) return;
        setForm({
          kode_kapal: data.kode_kapal || "",
          mmsi: data.mmsi || "",
          nama_kapal: data.nama_kapal || "",
          rute_asal: data.rute_asal || "",
          pelabuhan_transit: data.pelabuhan_transit || "",
          rute_tujuan: data.rute_tujuan || "",
          muatan_utama: data.muatan_utama || "",
          kapasitas_ton: String(data.kapasitas_ton ?? ""),
          eta_tiba: formatDateInput(data.eta_tiba),
          tinggi_gelombang_m: String(data.tinggi_gelombang_m ?? "1.0"),
          kecepatan_knot: String(data.kecepatan_knot ?? "10.0"),
          haluan_derajat: String(data.haluan_derajat ?? "45"),
          status_pelayaran: data.status_pelayaran || "Berlayar",
          persentase_progres: String(data.persentase_progres ?? "0"),
          latitude: data.latitude ?? "",
          longitude: data.longitude ?? "",
          catatan: data.catatan || "",
        });
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadKapal();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  function handleChange(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const payload = {
      ...form,
      mmsi: form.mmsi || null,
      pelabuhan_transit: form.pelabuhan_transit || null,
      kapasitas_ton: Number(form.kapasitas_ton),
      tinggi_gelombang_m: Number(form.tinggi_gelombang_m),
      kecepatan_knot: Number(form.kecepatan_knot || 0),
      haluan_derajat: Number(form.haluan_derajat || 0),
      persentase_progres: Number(form.persentase_progres),
      latitude: form.latitude === "" ? null : Number(form.latitude),
      longitude: form.longitude === "" ? null : Number(form.longitude),
      catatan: form.catatan || null,
    };

    try {
      await apiRequest(isEdit ? `/logistik/${id}` : "/logistik", {
        method: isEdit ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      navigate("/armada");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Memuat data kapal...
      </div>
    );
  }

  return (
    <section className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-lg p-6">
      <div className="mb-5 pb-4 border-b border-slate-200">
        <Link
          to="/armada"
          className="text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          &larr; Kembali ke Armada
        </Link>
        <h1 className="mt-2 text-lg font-semibold text-slate-900">
          {isEdit ? "Edit Jadwal & Posisi Kapal" : "Tambah Jadwal Kapal"}
        </h1>
      </div>

      {error && (
        <div className="p-3 mb-4 text-xs text-red-700 rounded-md bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Kode kapal
          </label>
          <input
            name="kode_kapal"
            value={form.kode_kapal}
            onChange={handleChange}
            placeholder="TL-13-KM03"
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Nomor MMSI (opsional)
          </label>
          <input
            name="mmsi"
            value={form.mmsi}
            onChange={handleChange}
            placeholder="525014389"
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Nama kapal
          </label>
          <input
            name="nama_kapal"
            value={form.nama_kapal}
            onChange={handleChange}
            placeholder="KM Logistik Nusantara 3"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Pelabuhan asal
          </label>
          <input
            name="rute_asal"
            value={form.rute_asal}
            onChange={handleChange}
            placeholder="Tenau (Kupang)"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Transit (opsional)
          </label>
          <input
            name="pelabuhan_transit"
            value={form.pelabuhan_transit}
            onChange={handleChange}
            placeholder="Wini (TTU)"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Pelabuhan tujuan
          </label>
          <input
            name="rute_tujuan"
            value={form.rute_tujuan}
            onChange={handleChange}
            placeholder="Kalabahi (Alor)"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Estimasi tiba
          </label>
          <input
            type="date"
            name="eta_tiba"
            value={form.eta_tiba}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Muatan utama
          </label>
          <input
            name="muatan_utama"
            value={form.muatan_utama}
            onChange={handleChange}
            placeholder="Beras Medium Bulog, Minyak Goreng Kita, Gula Pasir"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Kapasitas (ton)
          </label>
          <input
            type="number"
            min="1"
            name="kapasitas_ton"
            value={form.kapasitas_ton}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Status pelayaran
          </label>
          <select
            name="status_pelayaran"
            value={form.status_pelayaran}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          >
            <option value="Berlayar">Berlayar</option>
            <option value="Tertunda Cuaca">Tertunda Cuaca</option>
            <option value="Bersandar">Bersandar</option>
          </select>
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Kecepatan (knot)
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            max="40"
            name="kecepatan_knot"
            value={form.kecepatan_knot}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Haluan (0-359°)
          </label>
          <input
            type="number"
            min="0"
            max="359"
            name="haluan_derajat"
            value={form.haluan_derajat}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Tinggi gelombang (m)
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            max="20"
            name="tinggi_gelombang_m"
            value={form.tinggi_gelombang_m}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Progres (%)
          </label>
          <input
            type="number"
            min="0"
            max="100"
            name="persentase_progres"
            value={form.persentase_progres}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Latitude
          </label>
          <input
            type="number"
            step="0.000001"
            name="latitude"
            value={form.latitude}
            onChange={handleChange}
            placeholder="-8.520000"
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Longitude
          </label>
          <input
            type="number"
            step="0.000001"
            name="longitude"
            value={form.longitude}
            onChange={handleChange}
            placeholder="124.205000"
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Catatan pelayaran
          </label>
          <textarea
            rows={3}
            name="catatan"
            value={form.catatan}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          />
        </div>

        <div className="sm:col-span-2 pt-2 flex justify-end gap-2">
          <Link
            to="/armada"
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
