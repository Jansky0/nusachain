import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import {
  aduanStatusBadge,
  formatDate,
  formatRupiah,
  isImageFile,
} from "../utils/format";

export default function AduanDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { canManageDisperindag } = useAuth();

  const [aduan, setAduan] = useState(null);
  const [statusVal, setStatusVal] = useState("Terverifikasi");
  const [catatanDisposisi, setCatatanDisposisi] = useState("");
  const [publikasikanBerita, setPublikasikanBerita] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDetail() {
      try {
        const data = await apiRequest(`/aduan/${id}`);
        if (!active) return;
        setAduan(data);
        setStatusVal(data.status_verifikasi || "Terverifikasi");
        setCatatanDisposisi(data.catatan_disposisi || "");
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDetail();
    return () => {
      active = false;
    };
  }, [id]);

  async function handleValidate(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const updated = await apiRequest(`/aduan/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status_verifikasi: statusVal,
          catatan_disposisi: catatanDisposisi,
          publikasikan_berita: publikasikanBerita,
        }),
      });
      setAduan(updated);
      setMessage(
        publikasikanBerita &&
          ["Terverifikasi", "Ditindaklanjuti"].includes(updated.status_verifikasi)
          ? `Keputusan "${updated.status_verifikasi}" disimpan dan diterbitkan ke katalog berita warga.`
          : `Status tiket ${updated.kode_tiket} diperbarui menjadi "${updated.status_verifikasi}".`,
      );
      setPublikasikanBerita(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      `Hapus tiket ${aduan?.kode_tiket} beserta lampiran fotonya?`,
    );
    if (!confirmed) return;

    setError("");
    setDeleting(true);
    try {
      await apiRequest(`/aduan/${id}`, { method: "DELETE" });
      navigate("/aduan");
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Memuat detail aduan...
      </div>
    );
  }

  if (!aduan) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-white border border-slate-200 rounded-lg text-center">
        <div className="text-sm text-red-700 mb-4">
          {error || "Tiket aduan tidak ditemukan."}
        </div>
        <Link to="/aduan" className="text-sm font-medium text-primary-700 hover:underline">
          &larr; Kembali ke daftar aduan
        </Link>
      </div>
    );
  }

  const diff = Number(aduan.harga_dilaporkan) - Number(aduan.het_acuan);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <Link
          to="/aduan"
          className="text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          &larr; Kembali ke Aduan
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-600 tabular-nums">
            {aduan.kode_tiket}
          </span>
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded-md border ${aduanStatusBadge(
              aduan.status_verifikasi,
            )}`}
          >
            {aduan.status_verifikasi}
          </span>
        </div>
      </div>

      {message && (
        <div className="p-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md">
          {message}
        </div>
      )}

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <article className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <header className="border-b border-slate-200 pb-4">
            <h1 className="text-lg font-semibold text-slate-900">
              {aduan.nama_komoditas} - {aduan.lokasi_pasar}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Pelapor: {aduan.nama_pelapor} · {aduan.wilayah}
              {aduan.provinsi ? `, ${aduan.provinsi}` : ""} ({aduan.kawasan}) ·{" "}
              {formatDate(aduan.created_at, "long")}
            </p>
          </header>

          <dl className="grid grid-cols-3 divide-x divide-slate-200 border border-slate-200 rounded-md tabular-nums">
            <div className="p-3">
              <dt className="text-xs text-slate-500">Harga temuan</dt>
              <dd className="text-base font-semibold text-red-700 mt-0.5">
                {formatRupiah(aduan.harga_dilaporkan)}
              </dd>
            </div>
            <div className="p-3">
              <dt className="text-xs text-slate-500">HET acuan</dt>
              <dd className="text-base font-semibold text-slate-900 mt-0.5">
                {formatRupiah(aduan.het_acuan)}
              </dd>
            </div>
            <div className="p-3">
              <dt className="text-xs text-slate-500">Selisih</dt>
              <dd
                className={`text-base font-semibold mt-0.5 ${
                  diff > 0 ? "text-amber-700" : "text-emerald-700"
                }`}
              >
                {diff > 0 ? `+${formatRupiah(diff)}` : formatRupiah(diff)}
              </dd>
            </div>
          </dl>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-1">
              Keterangan pelapor
            </div>
            <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
              {aduan.keterangan || "Tidak ada keterangan tambahan."}
            </p>
          </div>

          {aduan.komoditas?.nomor_sk_bapanas && (
            <div className="text-xs text-slate-500">
              Dasar regulasi: {aduan.komoditas.nomor_sk_bapanas}
              {aduan.komoditas?.zona_het ? ` (${aduan.komoditas.zona_het})` : ""}
            </div>
          )}

          {aduan.foto_url && (
            <section className="pt-4 border-t border-slate-200 space-y-2.5">
              <div className="text-xs font-medium text-slate-700">
                Lampiran bukti
              </div>
              {isImageFile(aduan.nama_foto) && (
                <img
                  src={aduan.foto_url}
                  alt={aduan.nama_foto || "Bukti harga"}
                  className="max-h-80 rounded-md border border-slate-200"
                />
              )}
              <div>
                <a
                  href={aduan.foto_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-primary-700 hover:underline"
                >
                  Buka / unduh {aduan.nama_foto || "file bukti"}
                </a>
              </div>
            </section>
          )}

          {canManageDisperindag && (
            <div className="pt-4 border-t border-slate-200 flex gap-3 text-xs font-medium">
              <Link
                to={`/aduan/${aduan.id}/edit`}
                className="text-primary-700 hover:underline"
              >
                Edit data / ganti foto
              </Link>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="text-red-600 hover:underline cursor-pointer disabled:opacity-50"
              >
                {deleting ? "Menghapus..." : "Hapus tiket"}
              </button>
            </div>
          )}
        </article>

        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="font-semibold text-sm text-slate-900">
              Keputusan Validasi
            </h2>
          </div>

          <div className="p-5 space-y-4">
            {aduan.verifier && (
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3">
                Terakhir diperiksa oleh <strong>{aduan.verifier.name}</strong>
                {aduan.verified_at
                  ? ` pada ${formatDate(aduan.verified_at, "long")}`
                  : ""}
                .
              </div>
            )}

            {canManageDisperindag ? (
              <form onSubmit={handleValidate} className="space-y-4">
                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Status verifikasi
                  </label>
                  <select
                    value={statusVal}
                    onChange={(e) => setStatusVal(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  >
                    <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                    <option value="Terverifikasi">Terverifikasi</option>
                    <option value="Ditindaklanjuti">Ditindaklanjuti</option>
                    <option value="Ditolak">Ditolak</option>
                  </select>
                </div>

                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Catatan disposisi
                  </label>
                  <textarea
                    rows={4}
                    value={catatanDisposisi}
                    onChange={(e) => setCatatanDisposisi(e.target.value)}
                    placeholder="Tulis alasan verifikasi, rencana sidak, atau alasan penolakan..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  />
                </div>

                {["Terverifikasi", "Ditindaklanjuti"].includes(statusVal) && (
                  <label className="flex items-start gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={publikasikanBerita}
                      onChange={(e) => setPublikasikanBerita(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>Terbitkan ringkasan ke katalog berita warga</span>
                  </label>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan keputusan"}
                </button>
              </form>
            ) : (
              <div className="space-y-2 text-sm">
                <div className="text-xs font-medium text-slate-500">
                  Catatan disposisi
                </div>
                <p className="text-slate-800 leading-relaxed">
                  {aduan.catatan_disposisi ||
                    "Belum ada catatan dari petugas Disperindag."}
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
