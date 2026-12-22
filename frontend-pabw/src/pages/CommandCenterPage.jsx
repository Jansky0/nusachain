import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import MaritimeMap from "../components/MaritimeMap";
import EwsDecisionModal from "../components/EwsDecisionModal";
import {
  aduanStatusBadge,
  formatDate,
  formatRupiah,
  stokStatusBadge,
} from "../utils/format";
import {
  KAWASAN_OPTIONS,
  defaultKawasanFromUser,
  zonaBadgeStyle,
} from "../utils/indonesiaRegions";

export default function CommandCenterPage() {
  const { user, canManageLogistik, canManageDisperindag } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [kawasan, setKawasan] = useState(() => {
    const param = searchParams.get("kawasan");
    if (param !== null) return param;
    return defaultKawasanFromUser(user);
  });
  const [overview, setOverview] = useState(null);
  const [kapals, setKapals] = useState([]);
  const [komoditas, setKomoditas] = useState([]);
  const [aduans, setAduans] = useState([]);
  const [selectedVesselId, setSelectedVesselId] = useState(() => {
    const param = searchParams.get("vessel");
    return param ? Number(param) : null;
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchAll() {
      try {
        const query = kawasan ? `?kawasan=${encodeURIComponent(kawasan)}` : "";
        const [ovRes, logRes, komRes, aduRes] = await Promise.all([
          apiRequest(`/command-center${query}`),
          apiRequest(`/logistik${query}`),
          apiRequest(`/komoditas${query}`),
          apiRequest(`/aduan${query}`),
        ]);
        if (!active) return;
        setOverview(ovRes);
        setKapals(Array.isArray(logRes) ? logRes : []);
        setKomoditas(Array.isArray(komRes) ? komRes : []);
        setAduans(Array.isArray(aduRes) ? aduRes : []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchAll();

    return () => {
      active = false;
    };
  }, [kawasan, reloadKey]);

  function handleKawasanChange(nextValue) {
    setKawasan(nextValue);
    setSelectedVesselId(null);
    const nextParams = new URLSearchParams(searchParams);
    if (nextValue) {
      nextParams.set("kawasan", nextValue);
    } else {
      nextParams.delete("kawasan");
    }
    nextParams.delete("vessel");
    setSearchParams(nextParams, { replace: true });
  }

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-10 w-64 bg-slate-200 rounded-md" />
        <div className="h-20 bg-slate-200 rounded-lg" />
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 h-[500px] bg-slate-200 rounded-lg" />
          <div className="lg:col-span-4 h-[500px] bg-slate-200 rounded-lg" />
        </div>
      </div>
    );
  }

  const isSiaga = overview?.ews_level === "siaga_1";
  const isWaspada = overview?.ews_level === "waspada";

  const alertStyle = isSiaga
    ? "bg-red-50 border-red-200 text-red-900"
    : isWaspada
      ? "bg-amber-50 border-amber-200 text-amber-900"
      : "bg-emerald-50 border-emerald-200 text-emerald-900";

  return (
    <div className="space-y-5">
      {error && (
        <div className="p-3.5 text-sm text-red-700 rounded-lg bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {/* Header Ringkas + Filter Kawasan Nasional */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Ringkasan Operasional
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pemantauan Tol Laut, stok gudang penyangga, dan harga pangan 3T Indonesia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kawasan}
            onChange={(e) => handleKawasanChange(e.target.value)}
            aria-label="Filter kawasan Indonesia"
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-800"
          >
            {KAWASAN_OPTIONS.map((opt) => (
              <option key={opt.value || "all"} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {canManageDisperindag && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-3.5 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Keputusan EWS
            </button>
          )}
          {!canManageDisperindag && canManageLogistik && (
            <Link
              to="/gudang"
              className="px-3.5 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium transition-colors"
            >
              Perbarui Stok
            </Link>
          )}
        </div>
      </div>

      {/* Baris Peringatan EWS */}
      {(isSiaga || isWaspada) && (
        <div
          className={`px-4 py-3 rounded-lg border flex flex-wrap items-center justify-between gap-3 text-sm ${alertStyle}`}
        >
          <div>
            <span className="font-semibold">
              {isSiaga ? "Siaga Krisis 1" : "Waspada Tingkat II"} (
              {overview?.kawasan_aktif || "Seluruh Indonesia"}):
            </span>{" "}
            <span>{overview?.rekomendasi_otomatis}</span>
          </div>
          {canManageDisperindag && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="text-xs font-medium underline underline-offset-2 shrink-0 cursor-pointer"
            >
              Tindak lanjuti
            </button>
          )}
        </div>
      )}

      {/* Strip Metrik Terpadu */}
      <section className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            Ketahanan stok terendah
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums">
              {overview?.ketahanan_terendah_hari ?? 0} hari
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Total {overview?.total_stok_ton ?? 0} / {overview?.total_kapasitas_ton ?? 0} ton
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Armada kapal</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums">
              {overview?.total_kapal ?? 0}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              ({overview?.kapal_tertunda ?? 0} tertunda)
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Gelombang maks {Number(overview?.max_gelombang ?? 0).toFixed(1)} m
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            Selisih HET tertinggi
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-red-700 tabular-nums">
              +{Number(overview?.max_disparitas_persen ?? 0).toFixed(1)}%
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1 truncate tabular-nums">
            {overview?.top_disparity
              ? `${overview.top_disparity.nama_komoditas} (${overview.top_disparity.wilayah}): ${formatRupiah(overview.top_disparity.harga_pasar)}`
              : "-"}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            Aduan menunggu
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums">
              {overview?.aduan_menunggu ?? 0}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              dari {overview?.total_aduan ?? 0} tiket
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {overview?.aduan_terverifikasi ?? 0} sudah diverifikasi
          </div>
        </div>
      </section>

      {/* Grid Utama */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          <MaritimeMap
            kapals={kapals}
            kawasan={kawasan}
            selectedVesselId={selectedVesselId}
            onSelectVessel={setSelectedVesselId}
            canEditLogistik={canManageLogistik}
          />

          {/* Riwayat Keputusan EWS */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-sm font-semibold text-slate-900">
                Riwayat Keputusan EWS
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {overview?.recent_ews_logs?.length ?? 0} catatan
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {(overview?.recent_ews_logs || []).length === 0 ? (
                <div className="p-5 text-sm text-slate-500 text-center">
                  Belum ada catatan keputusan untuk wilayah ini.
                </div>
              ) : (
                overview.recent_ews_logs.map((log) => (
                  <div
                    key={log.id}
                    className="px-4 py-3 flex flex-wrap justify-between items-start gap-3 text-sm"
                  >
                    <div className="space-y-0.5 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-slate-900">
                          {log.tindakan}
                        </span>
                        <span className="text-xs text-slate-500">
                          {log.komoditas_fokus} · {log.wilayah}
                          {log.kawasan ? ` (${log.kawasan})` : ""}
                        </span>
                        {Number(log.kuota_rekomendasi_ton) > 0 && (
                          <span className="text-xs text-slate-700 font-medium tabular-nums">
                            ({log.kuota_rekomendasi_ton} ton)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {log.catatan_keputusan}
                      </p>
                      <div className="text-xs text-slate-400">
                        {log.user?.name || "Sistem"} · {formatDate(log.created_at)}
                      </div>
                    </div>
                    {log.dokumen_url && (
                      <a
                        href={log.dokumen_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-primary-700 hover:underline shrink-0"
                      >
                        Dokumen
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Kolom Kanan */}
        <div className="lg:col-span-4 space-y-5">
          {/* Aduan Terbaru */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-sm font-semibold text-slate-900">
                Aduan Terbaru
              </h2>
              <Link
                to="/aduan"
                className="text-xs font-medium text-primary-700 hover:underline"
              >
                Lihat semua
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {aduans.length === 0 ? (
                <div className="p-5 text-sm text-slate-500 text-center">
                  Belum ada aduan di wilayah ini.
                </div>
              ) : (
                aduans.slice(0, 4).map((aduan) => (
                  <div key={aduan.id} className="px-4 py-3 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/aduan/${aduan.id}`}
                        className="text-sm font-medium text-slate-900 hover:text-primary-700 leading-snug"
                      >
                        {aduan.lokasi_pasar}
                      </Link>
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-md border shrink-0 ${aduanStatusBadge(
                          aduan.status_verifikasi,
                        )}`}
                      >
                        {aduan.status_verifikasi}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-600 tabular-nums">
                      <span className="truncate pr-2">
                        {aduan.kode_tiket} · {aduan.nama_komoditas}
                      </span>
                      <span className="font-medium text-red-700 shrink-0">
                        {formatRupiah(aduan.harga_dilaporkan)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                      <span className="text-slate-400 truncate">
                        {aduan.wilayah}
                        {aduan.provinsi ? `, ${aduan.provinsi}` : ""}
                      </span>
                      <div className="flex items-center gap-3 shrink-0">
                        <Link
                          to={`/aduan/${aduan.id}`}
                          className="font-medium text-primary-700 hover:underline"
                        >
                          {canManageDisperindag ? "Periksa" : "Detail"}
                        </Link>
                        {aduan.foto_url && (
                          <a
                            href={aduan.foto_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-slate-500 hover:text-slate-800 hover:underline"
                          >
                            Foto
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Stok Gudang */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-sm font-semibold text-slate-900">
                Stok Gudang Prioritas
              </h2>
              <Link
                to="/gudang"
                className="text-xs font-medium text-primary-700 hover:underline"
              >
                Kelola
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {komoditas.length === 0 ? (
                <div className="p-5 text-sm text-slate-500 text-center">
                  Belum ada data gudang di wilayah ini.
                </div>
              ) : (
                komoditas.slice(0, 5).map((item) => (
                  <div key={item.id} className="px-4 py-3 space-y-1.5">
                    <div className="flex justify-between items-center gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {item.nama_komoditas}
                        </span>
                        <span
                          className={`text-[11px] font-medium px-1.5 py-0.5 rounded border shrink-0 ${zonaBadgeStyle(
                            item.zona_het,
                          )}`}
                        >
                          {item.zona_het}
                        </span>
                      </div>
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-md border shrink-0 tabular-nums ${stokStatusBadge(
                          item.status_stok,
                        )}`}
                      >
                        {item.ketahanan_hari} hr
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-500">
                      <span className="truncate pr-2">
                        {item.nama_gudang} · {item.provinsi}
                      </span>
                      <span className="tabular-nums shrink-0">
                        {item.stok_ton}/{item.kapasitas_gudang_ton} ton
                      </span>
                    </div>
                    <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-1 rounded-full ${
                          item.status_stok === "Kritis"
                            ? "bg-red-500"
                            : item.status_stok === "Waspada"
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                        }`}
                        style={{ width: `${item.persen_isi_gudang ?? 0}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <EwsDecisionModal
        key={`${modalOpen ? "open" : "closed"}-${kawasan || "all"}`}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        overview={overview}
        kawasan={kawasan}
        onSuccess={() => setReloadKey((k) => k + 1)}
      />
    </div>
  );
}
