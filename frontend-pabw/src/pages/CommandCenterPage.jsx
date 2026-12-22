import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import MaritimeMap from "../components/MaritimeMap";
import EwsDecisionModal from "../components/EwsDecisionModal";
import {
  CheckCircleIcon,
  ExternalLinkIcon,
  FileTextIcon,
  GlobeIcon,
  InboxAlertIcon,
  ShieldAlertIcon,
  ShipIcon,
  TrendingUpIcon,
  WarehouseIcon,
} from "../components/Icons";
import {
  aduanStatusBadge,
  formatDate,
  formatRupiah,
  statusDotColor,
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
        <div className="h-12 w-72 bg-slate-200 rounded-lg" />
        <div className="h-16 bg-slate-200 rounded-xl" />
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-slate-200 rounded-xl" />
          ))}
        </div>
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 h-[500px] bg-slate-200 rounded-xl" />
          <div className="lg:col-span-4 h-[500px] bg-slate-200 rounded-xl" />
        </div>
      </div>
    );
  }

  const isSiaga = overview?.ews_level === "siaga_1";
  const isWaspada = overview?.ews_level === "waspada";

  const ketahananHari = Number(overview?.ketahanan_terendah_hari ?? 0);
  const totalStok = Number(overview?.total_stok_ton ?? 0);
  const totalKapasitas = Math.max(Number(overview?.total_kapasitas_ton ?? 1), 1);
  const stokPercent = Math.min(100, Math.round((totalStok / totalKapasitas) * 100));

  const stokAccent =
    ketahananHari < 4
      ? "bg-red-500"
      : ketahananHari <= 7
        ? "bg-amber-500"
        : "bg-emerald-500";
  const stokIconBg =
    ketahananHari < 4
      ? "bg-red-50 text-red-600 border-red-200/70"
      : ketahananHari <= 7
        ? "bg-amber-50 text-amber-600 border-amber-200/70"
        : "bg-emerald-50 text-emerald-600 border-emerald-200/70";

  const bannerAccent = isSiaga
    ? "border-l-red-600"
    : isWaspada
      ? "border-l-amber-500"
      : "border-l-emerald-600";
  const bannerIconWrap = isSiaga
    ? "bg-red-50 text-red-600 border-red-200/80"
    : isWaspada
      ? "bg-amber-50 text-amber-700 border-amber-200/80"
      : "bg-emerald-50 text-emerald-700 border-emerald-200/80";
  const bannerBadge = isSiaga
    ? "bg-red-50 text-red-700 border-red-200"
    : isWaspada
      ? "bg-amber-50 text-amber-800 border-amber-200"
      : "bg-emerald-50 text-emerald-700 border-emerald-200";

  return (
    <div className="space-y-5">
      {error && (
        <div className="p-3.5 flex items-center gap-2 text-sm text-red-700 rounded-xl bg-red-50 border border-red-200">
          <ShieldAlertIcon className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Header Halaman + Filter Kawasan Nasional */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wider uppercase text-primary-700">
            Pusat Kendali Logistik &amp; Pangan Nasional
          </p>
          <h1 className="text-xl font-semibold text-slate-900 mt-0.5 tracking-tight">
            Ringkasan Operasional
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Pemantauan Tol Laut, stok gudang penyangga, dan harga pangan 3T Indonesia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <GlobeIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={kawasan}
              onChange={(e) => handleKawasanChange(e.target.value)}
              aria-label="Filter kawasan Indonesia"
              className="nc-select pl-9 pr-3 py-2 text-sm font-medium text-slate-800 shadow-2xs"
            >
              {KAWASAN_OPTIONS.map((opt) => (
                <option key={opt.value || "all"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {canManageDisperindag && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="nc-btn-primary px-3.5 py-2 text-sm"
            >
              <ShieldAlertIcon className="w-4 h-4" />
              Keputusan EWS
            </button>
          )}
          {!canManageDisperindag && canManageLogistik && (
            <Link to="/gudang" className="nc-btn-primary px-3.5 py-2 text-sm">
              <WarehouseIcon className="w-4 h-4" />
              Perbarui Stok
            </Link>
          )}
        </div>
      </div>

      {/* Banner Status EWS dengan Aksen Garis Kiri */}
      <div
        className={`nc-card border-l-4 ${bannerAccent} px-4 py-3.5 flex flex-wrap items-center justify-between gap-3`}
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <span
            className={`w-9 h-9 rounded-lg border inline-flex items-center justify-center shrink-0 ${bannerIconWrap}`}
          >
            {isSiaga || isWaspada ? (
              <ShieldAlertIcon className="w-4.5 h-4.5" />
            ) : (
              <CheckCircleIcon className="w-4.5 h-4.5" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${bannerBadge}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isSiaga
                      ? "bg-red-500"
                      : isWaspada
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                  }`}
                />
                {isSiaga
                  ? "Siaga Krisis 1"
                  : isWaspada
                    ? "Waspada Tingkat II"
                    : "Normal"}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {overview?.kawasan_aktif || "Seluruh Indonesia"}
              </span>
            </div>
            <p className="text-sm text-slate-700 mt-1 leading-snug">
              {overview?.rekomendasi_otomatis}
            </p>
          </div>
        </div>
        {canManageDisperindag && (isSiaga || isWaspada) && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="nc-btn-secondary px-3 py-1.5 text-xs shrink-0"
          >
            Tindak lanjuti
          </button>
        )}
      </div>

      {/* 4 Kartu KPI Terpisah dengan Elevasi & Aksen Warna */}
      <section className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Ketahanan Stok */}
        <article className="nc-card nc-card-interactive overflow-hidden flex flex-col">
          <div className={`h-1 ${stokAccent}`} />
          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Ketahanan stok terendah
                </div>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-2xl font-semibold text-slate-900 tabular-nums tracking-tight">
                    {ketahananHari}
                  </span>
                  <span className="text-sm font-medium text-slate-500">hari</span>
                </div>
              </div>
              <span
                className={`w-10 h-10 rounded-lg border inline-flex items-center justify-center shrink-0 ${stokIconBg}`}
              >
                <WarehouseIcon className="w-5 h-5" />
              </span>
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-slate-500 mb-1 tabular-nums">
                <span>
                  {overview?.total_stok_ton ?? 0} / {overview?.total_kapasitas_ton ?? 0} ton
                </span>
                <span className="font-medium text-slate-700">{stokPercent}%</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-1.5 rounded-full transition-[width] duration-300 ${stokAccent}`}
                  style={{ width: `${stokPercent}%` }}
                />
              </div>
            </div>
          </div>
        </article>

        {/* KPI 2: Armada Tol Laut */}
        <article className="nc-card nc-card-interactive overflow-hidden flex flex-col">
          <div className="h-1 bg-sky-600" />
          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Armada Tol Laut aktif
                </div>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-2xl font-semibold text-slate-900 tabular-nums tracking-tight">
                    {overview?.total_kapal ?? 0}
                  </span>
                  <span className="text-sm font-medium text-slate-500">kapal</span>
                </div>
              </div>
              <span className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 border border-sky-200/70 inline-flex items-center justify-center shrink-0">
                <ShipIcon className="w-5 h-5" />
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200/80 font-medium tabular-nums">
                  {overview?.kapal_berlayar ?? 0} berlayar
                </span>
                <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200/80 font-medium tabular-nums">
                  {overview?.kapal_tertunda ?? 0} tertunda
                </span>
              </div>
              <span className="text-slate-500 tabular-nums">
                Maks {Number(overview?.max_gelombang ?? 0).toFixed(1)} m
              </span>
            </div>
          </div>
        </article>

        {/* KPI 3: Selisih HET Tertinggi */}
        <article className="nc-card nc-card-interactive overflow-hidden flex flex-col">
          <div className="h-1 bg-red-600" />
          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Selisih HET tertinggi
                </div>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-2xl font-semibold text-red-700 tabular-nums tracking-tight">
                    +{Number(overview?.max_disparitas_persen ?? 0).toFixed(1)}%
                  </span>
                </div>
              </div>
              <span className="w-10 h-10 rounded-lg bg-red-50 text-red-600 border border-red-200/70 inline-flex items-center justify-center shrink-0">
                <TrendingUpIcon className="w-5 h-5" />
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 truncate">
                {overview?.top_disparity
                  ? `${overview.top_disparity.nama_komoditas} · ${overview.top_disparity.wilayah}`
                  : "-"}
              </span>
              {overview?.top_disparity && (
                <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                  {formatRupiah(overview.top_disparity.harga_pasar)}
                </span>
              )}
            </div>
          </div>
        </article>

        {/* KPI 4: Antrean Aduan Warga */}
        <article className="nc-card nc-card-interactive overflow-hidden flex flex-col">
          <div className="h-1 bg-primary-700" />
          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Antrean aduan menunggu
                </div>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-2xl font-semibold text-slate-900 tabular-nums tracking-tight">
                    {overview?.aduan_menunggu ?? 0}
                  </span>
                  <span className="text-sm font-medium text-slate-500 tabular-nums">
                    / {overview?.total_aduan ?? 0} tiket
                  </span>
                </div>
              </div>
              <span className="w-10 h-10 rounded-lg bg-primary-50 text-primary-700 border border-primary-200/70 inline-flex items-center justify-center shrink-0">
                <InboxAlertIcon className="w-5 h-5" />
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 tabular-nums">
                {overview?.aduan_terverifikasi ?? 0} sudah diverifikasi
              </span>
              <Link
                to="/aduan"
                className="font-medium text-primary-700 hover:text-primary-800 hover:underline shrink-0"
              >
                Buka antrean &rarr;
              </Link>
            </div>
          </div>
        </article>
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
          <section className="nc-card overflow-hidden">
            <div className="nc-card-header px-4 py-3 flex justify-between items-center gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-md bg-white border border-slate-200 text-slate-600 inline-flex items-center justify-center">
                  <FileTextIcon className="w-3.5 h-3.5" />
                </span>
                <h2 className="text-sm font-semibold text-slate-900">
                  Riwayat Keputusan EWS
                </h2>
              </div>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200 tabular-nums">
                {overview?.recent_ews_logs?.length ?? 0} catatan
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {(overview?.recent_ews_logs || []).length === 0 ? (
                <div className="p-6 text-sm text-slate-500 text-center">
                  Belum ada catatan keputusan untuk wilayah ini.
                </div>
              ) : (
                overview.recent_ews_logs.map((log) => (
                  <div
                    key={log.id}
                    className="px-4 py-3.5 hover:bg-slate-50/70 transition-colors flex flex-wrap justify-between items-start gap-3 text-sm"
                  >
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full border ${
                            log.tindakan === "Operasi Pasar Murah"
                              ? "bg-primary-50 text-primary-700 border-primary-200"
                              : "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          {log.tindakan}
                        </span>
                        <span className="text-xs font-medium text-slate-700">
                          {log.komoditas_fokus} · {log.wilayah}
                        </span>
                        {log.kawasan && (
                          <span className="text-[11px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                            {log.kawasan}
                          </span>
                        )}
                        {Number(log.kuota_rekomendasi_ton) > 0 && (
                          <span className="text-xs text-slate-700 font-semibold tabular-nums">
                            {log.kuota_rekomendasi_ton} ton
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {log.catatan_keputusan}
                      </p>
                      <div className="text-[11px] text-slate-400">
                        {log.user?.name || "Sistem"} · {formatDate(log.created_at)}
                      </div>
                    </div>
                    {log.dokumen_url && (
                      <a
                        href={log.dokumen_url}
                        target="_blank"
                        rel="noreferrer"
                        className="nc-btn-subtle shrink-0"
                      >
                        <ExternalLinkIcon className="w-3 h-3" />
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
          <section className="nc-card overflow-hidden">
            <div className="nc-card-header px-4 py-3 flex justify-between items-center gap-2">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-md bg-white border border-slate-200 text-amber-600 inline-flex items-center justify-center">
                  <InboxAlertIcon className="w-3.5 h-3.5" />
                </span>
                <h2 className="text-sm font-semibold text-slate-900">
                  Aduan Terbaru
                </h2>
              </div>
              <Link
                to="/aduan"
                className="text-xs font-medium text-primary-700 hover:underline"
              >
                Lihat semua
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {aduans.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 text-center">
                  Belum ada aduan di wilayah ini.
                </div>
              ) : (
                aduans.slice(0, 4).map((aduan) => (
                  <div
                    key={aduan.id}
                    className="px-4 py-3.5 hover:bg-slate-50/70 transition-colors space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-block text-[11px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200/80 tabular-nums mb-1">
                          {aduan.kode_tiket}
                        </span>
                        <Link
                          to={`/aduan/${aduan.id}`}
                          className="block text-sm font-medium text-slate-900 hover:text-primary-700 leading-snug"
                        >
                          {aduan.lokasi_pasar}
                        </Link>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${aduanStatusBadge(
                          aduan.status_verifikasi,
                        )}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                            aduan.status_verifikasi,
                          )}`}
                        />
                        {aduan.status_verifikasi}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-600 tabular-nums">
                      <span className="truncate pr-2">
                        {aduan.nama_komoditas} · {aduan.wilayah}
                      </span>
                      <span className="font-semibold text-red-700 shrink-0">
                        {formatRupiah(aduan.harga_dilaporkan)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pt-0.5">
                      <Link to={`/aduan/${aduan.id}`} className="nc-btn-subtle">
                        {canManageDisperindag ? "Periksa" : "Detail"}
                      </Link>
                      {aduan.foto_url && (
                        <a
                          href={aduan.foto_url}
                          target="_blank"
                          rel="noreferrer"
                          className="nc-btn-subtle text-slate-600"
                        >
                          <ExternalLinkIcon className="w-3 h-3" />
                          Foto
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Stok Gudang Prioritas */}
          <section className="nc-card overflow-hidden">
            <div className="nc-card-header px-4 py-3 flex justify-between items-center gap-2">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-md bg-white border border-slate-200 text-primary-700 inline-flex items-center justify-center">
                  <WarehouseIcon className="w-3.5 h-3.5" />
                </span>
                <h2 className="text-sm font-semibold text-slate-900">
                  Stok Gudang Prioritas
                </h2>
              </div>
              <Link
                to="/gudang"
                className="text-xs font-medium text-primary-700 hover:underline"
              >
                Kelola
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {komoditas.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 text-center">
                  Belum ada data gudang di wilayah ini.
                </div>
              ) : (
                komoditas.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-3.5 hover:bg-slate-50/70 transition-colors space-y-1.5"
                  >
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
                        className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 tabular-nums ${stokStatusBadge(
                          item.status_stok,
                        )}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                            item.status_stok,
                          )}`}
                        />
                        {item.ketahanan_hari} hr
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-500">
                      <span className="truncate pr-2">
                        {item.nama_gudang} · {item.provinsi}
                      </span>
                      <span className="tabular-nums font-medium text-slate-700 shrink-0">
                        {item.stok_ton}/{item.kapasitas_gudang_ton} ton
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-2 rounded-full transition-[width] duration-300 ${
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
