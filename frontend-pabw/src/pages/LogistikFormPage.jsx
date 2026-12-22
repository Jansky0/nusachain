import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { formatDateInput } from "../utils/format";
import {
  INDONESIA_PORTS,
  KAWASAN_VALUES,
  PORT_NAMES,
} from "../utils/indonesiaRegions";

const INITIAL_FORM = {
  kode_kapal: "",
  kawasan: "Kawasan Tengah",
  mmsi: "",
  nama_kapal: "",
  koridor_trayek: "",
  rute_asal: "",
  pelabuhan_transit: "",
  rute_tujuan: "",
  lokasi_perairan: "",
  muatan_utama: "",
  kapasitas_ton: "",
  eta_tiba: "",
  tinggi_gelombang_m: "1.5",
  kecepatan_knot: "10.0",
  haluan_derajat: "45",
  status_pelayaran: "Berlayar",
  persentase_progres: "0",
  latitude: "",
  longitude: "",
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
          kawasan: data.kawasan || "Kawasan Tengah",
          mmsi: data.mmsi || "",
          nama_kapal: data.nama_kapal || "",
          koridor_trayek: data.koridor_trayek || "",
          rute_asal: data.rute_asal || "",
          pelabuhan_transit: data.pelabuhan_transit || "",
          rute_tujuan: data.rute_tujuan || "",
          lokasi_perairan: data.lokasi_perairan || "",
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
    const { name, value } = event.target;
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === "rute_tujuan" && INDONESIA_PORTS[value]) {
        const port = INDONESIA_PORTS[value];
        next.kawasan = port.kawasan;
        if (!current.latitude && !current.longitude) {
          next.latitude = String(port.coords[0]);
          next.longitude = String(port.coords[1]);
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
      mmsi: form.mmsi || null,
      koridor_trayek: form.koridor_trayek || null,
      pelabuhan_transit: form.pelabuhan_transit || null,
      lokasi_perairan: form.lokasi_perairan || null,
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

      <datalist id="indonesia-ports-list">
        {PORT_NAMES.map((port) => (
          <option key={port} value={port} />
        ))}
      </datalist>

      <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Kode kapal
          </label>
          <input
            name="kode_kapal"
            value={form.kode_kapal}
            onChange={handleChange}
            placeholder="TL-03-KM04"
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Kawasan operasional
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
            Koridor trayek (opsional)
          </label>
          <input
            name="koridor_trayek"
            value={form.koridor_trayek}
            onChange={handleChange}
            placeholder="Trayek T-3 Kepri / T-19 Papua"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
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
            placeholder="525034102"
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
            placeholder="KM Logistik Nusantara 4"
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
            list="indonesia-ports-list"
            value={form.rute_asal}
            onChange={handleChange}
            placeholder="Tanjung Priok (Jakarta)"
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
            list="indonesia-ports-list"
            value={form.pelabuhan_transit}
            onChange={handleChange}
            placeholder="Kijang (Bintan)"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Pelabuhan tujuan
          </label>
          <input
            name="rute_tujuan"
            list="indonesia-ports-list"
            value={form.rute_tujuan}
            onChange={handleChange}
            placeholder="Ranai (Natuna)"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Lokasi perairan / selat
          </label>
          <input
            name="lokasi_perairan"
            value={form.lokasi_perairan}
            onChange={handleChange}
            placeholder="Laut Natuna Utara / Laut Banda"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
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
            Latitude
          </label>
          <input
            type="number"
            step="0.000001"
            name="latitude"
            value={form.latitude}
            onChange={handleChange}
            placeholder="3.150000"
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
            placeholder="107.620000"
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
