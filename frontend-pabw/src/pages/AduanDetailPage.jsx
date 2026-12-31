import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { ArrowLeftIcon, ExternalLinkIcon } from "../components/Icons";
import {
  formatDate,
  formatRupiah,
  isImageFile,
  statusDotColor,
} from "../utils/format";

const STATUS_OPTIONS = [
  "Menunggu Verifikasi",
  "Dalam Pemeriksaan",
  "Terverifikasi",
  "Dalam Tindak Lanjut",
  "Ditindaklanjuti",
  "Selesai",
  "Ditolak",
];

const KATEGORI_PENYEBAB_OPTIONS = [
  "Belum Ditentukan",
  "Keterbatasan Stok",
  "Kendala Distribusi",
  "Perubahan Harga Acuan",
  "Kondisi Pasar Lainnya",
];

export default function AduanDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { canManageDisperindag } = useAuth();

  const [aduan, setAduan] = useState(null);
  const [statusVal, setStatusVal] = useState("Menunggu Verifikasi");
  const [kategoriPenyebab, setKategoriPenyebab] = useState("Belum Ditentukan");
  const [catatanDisposisi, setCatatanDisposisi] = useState("");
  const [catatanInvestigasi, setCatatanInvestigasi] = useState("");
  const [alasanPenolakan, setAlasanPenolakan] = useState("");
  const [ringkasanPublik, setRingkasanPublik] = useState("");
  const [buktiTindakLanjut, setBuktiTindakLanjut] = useState(null);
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
        setStatusVal(data.status_verifikasi || "Menunggu Verifikasi");
        setKategoriPenyebab(data.kategori_penyebab || "Belum Ditentukan");
        setCatatanDisposisi(data.catatan_disposisi || "");
        setCatatanInvestigasi(data.catatan_investigasi || "");
        setAlasanPenolakan(data.alasan_penolakan || "");
        setRingkasanPublik(data.ringkasan_publik || "");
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

    if (statusVal === "Ditolak" && !alasanPenolakan.trim()) {
      setError("Alasan penolakan wajib diisi ketika menolak laporan.");
      return;
    }

    setSaving(true);
    try {
      let updated;
      if (buktiTindakLanjut) {
        const formData = new FormData();
        formData.append("_method", "PATCH");
        formData.append("status_verifikasi", statusVal);
        formData.append("kategori_penyebab", kategoriPenyebab);
        formData.append("catatan_disposisi", catatanDisposisi);
        formData.append("catatan_investigasi", catatanInvestigasi);
        formData.append("alasan_penolakan", alasanPenolakan);
        formData.append("ringkasan_publik", ringkasanPublik);
        formData.append("publikasikan_berita", publikasikanBerita ? "1" : "0");
        formData.append("bukti_tindak_lanjut", buktiTindakLanjut);
        updated = await apiRequest(`/aduan/${id}`, {
          method: "POST",
          body: formData,
        });
      } else {
        updated = await apiRequest(`/aduan/${id}`, {
          method: "PATCH",
          body: JSON.stringify({
            status_verifikasi: statusVal,
            kategori_penyebab: kategoriPenyebab,
            catatan_disposisi: catatanDisposisi,
            catatan_investigasi: catatanInvestigasi,
            alasan_penolakan: alasanPenolakan,
            ringkasan_publik: ringkasanPublik,
            publikasikan_berita: publikasikanBerita,
          }),
        });
      }

      setAduan(updated);
      setBuktiTindakLanjut(null);
      setMessage(
        publikasikanBerita &&
          ["Terverifikasi", "Dalam Tindak Lanjut", "Ditindaklanjuti", "Selesai"].includes(
            updated.status_verifikasi,
          )
          ? `Keputusan "${updated.status_verifikasi}" disimpan dan ringkasan publik diterbitkan ke berita warga.`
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
      `Hapus tiket ${aduan?.kode_tiket} beserta lampiran buktinya?`,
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
      <div className="max-w-md mx-auto my-12 p-6 nc-card text-center">
        <div className="text-sm text-red-700 mb-4">
          {error || "Tiket aduan tidak ditemukan."}
        </div>
        <Link to="/aduan" className="nc-btn-secondary px-3.5 py-2 text-sm">
          <ArrowLeftIcon className="w-4 h-4" />
          Kembali ke daftar aduan
        </Link>
      </div>
    );
  }

  const hasAcuan = aduan.het_acuan != null;
  const diff = hasAcuan
    ? Number(aduan.harga_dilaporkan) - Number(aduan.het_acuan)
    : null;
  const acuanType =
    aduan.jenis_harga_acuan || aduan.komoditas?.jenis_harga_acuan || "HET";
  const histories = Array.isArray(aduan.status_histories)
    ? aduan.status_histories
    : [];

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <Link
          to="/aduan"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          Kembali ke Aduan
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-700 tabular-nums">
            {aduan.kode_tiket}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <span
              className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                aduan.status_verifikasi,
              )}`}
            />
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
        <div className="lg:col-span-7 space-y-5">
          <article className="nc-card overflow-hidden">
            <header className="nc-card-header px-5 py-4">
              <h1 className="text-base font-semibold text-slate-900">
                {aduan.nama_komoditas} - {aduan.lokasi_pasar}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Pelapor: {aduan.nama_pelapor} · {aduan.wilayah}
                {aduan.provinsi ? `, ${aduan.provinsi}` : ""} ({aduan.kawasan}) ·{" "}
                {formatDate(aduan.created_at, "long")}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="text-slate-500">Kontak pelapor:</span>
                {aduan.no_telepon_pelapor ? (
                  <a
                    href={`tel:${aduan.no_telepon_pelapor}`}
                    className="font-medium text-primary-700 hover:underline tabular-nums"
                  >
                    {aduan.no_telepon_pelapor}
                  </a>
                ) : (
                  <span className="text-slate-400">Tidak dicantumkan</span>
                )}
                <span className="text-[11px] text-slate-400">
                  (privat · hanya untuk petugas)
                </span>
              </div>
            </header>

            <div className="p-5 space-y-5">
              <dl className="grid grid-cols-3 divide-x divide-slate-200 bg-slate-50/80 border border-slate-200 rounded-lg tabular-nums">
                <div className="p-3.5">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Harga temuan
                  </dt>
                  <dd className="text-lg font-semibold text-red-700 mt-1">
                    {formatRupiah(aduan.harga_dilaporkan)}
                  </dd>
                </div>
                <div className="p-3.5">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    {acuanType} acuan
                  </dt>
                  <dd className="text-lg font-semibold text-slate-900 mt-1">
                    {hasAcuan ? formatRupiah(aduan.het_acuan) : "Belum tersedia"}
                  </dd>
                </div>
                <div className="p-3.5">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Selisih
                  </dt>
                  <dd
                    className={`text-lg font-semibold mt-1 ${
                      diff == null
                        ? "text-slate-500"
                        : diff > 0
                          ? "text-amber-700"
                          : "text-emerald-700"
                    }`}
                  >
                    {diff == null
                      ? "—"
                      : diff > 0
                        ? `+${formatRupiah(diff)}`
                        : formatRupiah(diff)}
                  </dd>
                </div>
              </dl>

              {(!hasAcuan ||
                aduan.status_acuan === "Belum Tersedia" ||
                aduan.status_acuan === "Ambigu") && (
                <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  Harga acuan belum tersedia
                  {aduan.status_acuan === "Ambigu"
                    ? " (ditemukan lebih dari satu acuan aktif yang tumpang tindih)."
                    : " untuk komoditas, wilayah, satuan, dan periode laporan ini."}{" "}
                  Tidak ada kesimpulan otomatis pelanggaran.
                </div>
              )}

              {(aduan.komoditas || aduan.dasar_regulasi_acuan || aduan.versi_acuan) && (
                <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-wrap gap-x-4 gap-y-1">
                  {aduan.komoditas && (
                    <span>
                      Stok wilayah:{" "}
                      <strong>
                        {aduan.komoditas.stok_ton} ton (
                        {aduan.komoditas.ketahanan_hari} hr ·{" "}
                        {aduan.komoditas.status_stok})
                      </strong>
                    </span>
                  )}
                  {(aduan.dasar_regulasi_acuan ||
                    aduan.komoditas?.nomor_sk_bapanas) && (
                    <span>
                      Acuan snapshot:{" "}
                      <strong>
                        {aduan.dasar_regulasi_acuan ||
                          aduan.komoditas?.nomor_sk_bapanas}
                      </strong>
                    </span>
                  )}
                  {aduan.versi_acuan && (
                    <span>
                      Versi: <strong>{aduan.versi_acuan}</strong>
                    </span>
                  )}
                </div>
              )}

              <div className="text-xs text-slate-600 bg-sky-50/70 border border-sky-200/70 rounded-md px-3 py-2">
                Selisih harga bukan bukti otomatis pelanggaran pedagang. Periksa stok fisik gudang dan kendala distribusi sebelum menarik kesimpulan.
              </div>

              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                  Keterangan pelapor
                </div>
                <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                  {aduan.keterangan || "Tidak ada keterangan tambahan."}
                </p>
              </div>

              {aduan.foto_url && (
                <section className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Lampiran bukti warga (tautan aman 30 menit)
                  </div>
                  {isImageFile(aduan.nama_foto) && (
                    <img
                      src={aduan.foto_url}
                      alt={aduan.nama_foto || "Bukti harga"}
                      className="evidence-img max-h-80 rounded-lg"
                    />
                  )}
                  <div>
                    <a
                      href={aduan.foto_url}
                      target="_blank"
                      rel="noreferrer"
                      className="nc-btn-subtle"
                    >
                      <ExternalLinkIcon className="w-3.5 h-3.5" />
                      Buka / unduh {aduan.nama_foto || "file bukti"}
                    </a>
                  </div>
                </section>
              )}

              {aduan.bukti_tindak_lanjut_url && (
                <section className="pt-4 border-t border-slate-200 space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Bukti tindak lanjut petugas
                  </div>
                  <a
                    href={aduan.bukti_tindak_lanjut_url}
                    target="_blank"
                    rel="noreferrer"
                    className="nc-btn-subtle"
                  >
                    <ExternalLinkIcon className="w-3.5 h-3.5" />
                    Buka {aduan.bukti_tindak_lanjut_nama || "bukti tindak lanjut"}
                  </a>
                </section>
              )}

              {canManageDisperindag && (
                <div className="pt-4 border-t border-slate-200 flex flex-wrap gap-2">
                  <Link to={`/aduan/${aduan.id}/edit`} className="nc-btn-subtle">
                    Edit data / ganti foto
                  </Link>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={deleting}
                    className="nc-btn-danger-subtle"
                  >
                    {deleting ? "Menghapus..." : "Hapus tiket"}
                  </button>
                </div>
              )}
            </div>
          </article>

          <section className="nc-card overflow-hidden">
            <div className="nc-card-header px-5 py-3.5 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Riwayat Perubahan Status
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {histories.length} catatan
              </span>
            </div>
            <div className="divide-y divide-slate-200">
              {histories.length === 0 ? (
                <div className="p-5 text-xs text-slate-500 text-center">
                  Belum ada riwayat status tercatat.
                </div>
              ) : (
                histories.map((h) => (
                  <div key={h.id} className="px-5 py-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {h.from_status ? `${h.from_status} → ` : ""}
                        {h.to_status}
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        {formatDate(h.created_at, "long")}
                      </span>
                    </div>
                    {h.catatan && (
                      <p className="text-slate-600 leading-relaxed">{h.catatan}</p>
                    )}
                    <div className="text-[11px] text-slate-400">
                      Oleh: {h.user?.name || "Sistem / Publik"}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <aside className="lg:col-span-5 nc-card overflow-hidden">
          <div className="nc-card-header px-5 py-4">
            <h2 className="font-semibold text-sm text-slate-900">
              Pemeriksaan &amp; Tindak Lanjut
            </h2>
          </div>

          <div className="p-5 space-y-4">
            {aduan.verifier && (
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                Terakhir diperiksa oleh{" "}
                <strong className="text-slate-900">{aduan.verifier.name}</strong>
                {aduan.verified_at
                  ? ` pada ${formatDate(aduan.verified_at, "long")}`
                  : ""}
                {aduan.selesai_at
                  ? ` · Selesai ${formatDate(aduan.selesai_at, "long")}`
                  : ""}
                .
              </div>
            )}

            {canManageDisperindag ? (
              <form onSubmit={handleValidate} className="space-y-3.5">
                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Status laporan
                  </label>
                  <select
                    value={statusVal}
                    onChange={(e) => setStatusVal(e.target.value)}
                    className="nc-select w-full px-3 py-2 text-sm"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Kategori penyebab kenaikan harga
                  </label>
                  <select
                    value={kategoriPenyebab}
                    onChange={(e) => setKategoriPenyebab(e.target.value)}
                    className="nc-select w-full px-3 py-2 text-sm"
                  >
                    {KATEGORI_PENYEBAB_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Catatan investigasi internal
                  </label>
                  <textarea
                    rows={3}
                    value={catatanInvestigasi}
                    onChange={(e) => setCatatanInvestigasi(e.target.value)}
                    placeholder="Hasil pemeriksaan stok gudang, distributor, atau lapangan..."
                    className="nc-input w-full px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Catatan disposisi
                  </label>
                  <textarea
                    rows={2}
                    value={catatanDisposisi}
                    onChange={(e) => setCatatanDisposisi(e.target.value)}
                    placeholder="Arahan penugasan petugas atau koordinasi lintas dinas..."
                    className="nc-input w-full px-3 py-2 text-sm"
                  />
                </div>

                {statusVal === "Ditolak" && (
                  <div>
                    <label className="block mb-1 text-xs font-medium text-red-700">
                      Alasan penolakan (wajib)
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={alasanPenolakan}
                      onChange={(e) => setAlasanPenolakan(e.target.value)}
                      placeholder="Jelaskan alasan objektif penolakan laporan..."
                      className="nc-input w-full px-3 py-2 text-sm border-red-300"
                    />
                  </div>
                )}

                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Ringkasan aman untuk masyarakat
                  </label>
                  <textarea
                    rows={2}
                    value={ringkasanPublik}
                    onChange={(e) => setRingkasanPublik(e.target.value)}
                    placeholder="Pesan perkembangan yang aman ditampilkan ke pelapor (tanpa data pribadi)."
                    className="nc-input w-full px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block mb-1 text-xs font-medium text-slate-700">
                    Unggah bukti tindak lanjut (opsional)
                  </label>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    onChange={(e) => setBuktiTindakLanjut(e.target.files?.[0] || null)}
                    className="text-xs text-slate-600 w-full"
                  />
                </div>

                {["Terverifikasi", "Dalam Tindak Lanjut", "Ditindaklanjuti", "Selesai"].includes(
                  statusVal,
                ) && (
                  <label className="flex items-start gap-2.5 text-xs text-slate-700 p-2.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={publikasikanBerita}
                      onChange={(e) => setPublikasikanBerita(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>Terbitkan ringkasan publik ke berita warga</span>
                  </label>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="nc-btn-primary w-full py-2.5 text-sm"
                >
                  {saving ? "Menyimpan..." : "Simpan keputusan"}
                </button>
              </form>
            ) : (
              <div className="space-y-3 text-sm">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Kategori penyebab
                  </div>
                  <p className="text-slate-800 mt-1">
                    {aduan.kategori_penyebab || "Belum ditentukan"}
                  </p>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Catatan disposisi
                  </div>
                  <p className="text-slate-800 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3 mt-1">
                    {aduan.catatan_disposisi ||
                      "Belum ada catatan dari petugas Disperindag."}
                  </p>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
