import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import MaritimeMap from "../components/MaritimeMap";
import EwsDecisionModal from "../components/EwsDecisionModal";
import ShippingNoticeModal from "../components/ShippingNoticeModal";
import {
  PriceHetAxisChart,
  StatusDonutCard,
} from "../components/AnalyticsCharts";
import { formatDate, formatRupiah, statusDotColor } from "../utils/format";
import { defaultKawasanFromUser } from "../utils/indonesiaRegions";

const REGION_CARDS = [
  {
    value: "Kawasan Barat",
    shortLabel: "Barat",
    title: "Kawasan Barat",
    coverage: "Sumatera & Kepulauan Riau",
  },
  {
    value: "Kawasan Tengah",
    shortLabel: "Tengah",
    title: "Kawasan Tengah",
    coverage: "Kalimantan, Sulawesi & NTT",
  },
  {
    value: "Kawasan Timur",
    shortLabel: "Timur",
    title: "Kawasan Timur",
    coverage: "Maluku & Papua",
  },
];

const SCOPE_TABS = [
  { value: "", label: "Seluruh Indonesia" },
  { value: "Kawasan Barat", label: "Barat" },
  { value: "Kawasan Tengah", label: "Tengah" },
  { value: "Kawasan Timur", label: "Timur" },
];

export default function CommandCenterPage() {
  const { user, canManageLogistik, canManageDisperindag } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [kawasan, setKawasan] = useState(() => {
    const param = searchParams.get("kawasan");
    if (param !== null) return param;
    return defaultKawasanFromUser(user);
  });
  const [overview, setOverview] = useState(null);
  const [allKapals, setAllKapals] = useState([]);
  const [allKomoditas, setAllKomoditas] = useState([]);
  const [allAduans, setAllAduans] = useState([]);
  const [selectedVesselId, setSelectedVesselId] = useState(() => {
    const param = searchParams.get("vessel");
    return param ? Number(param) : null;
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [noticeVessel, setNoticeVessel] = useState(null);
  const [noticeMessage, setNoticeMessage] = useState("");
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
          apiRequest("/logistik"),
          apiRequest("/komoditas"),
          apiRequest("/aduan"),
        ]);
        if (!active) return;
        setOverview(ovRes);
        setAllKapals(Array.isArray(logRes) ? logRes : []);
        setAllKomoditas(Array.isArray(komRes) ? komRes : []);
        setAllAduans(Array.isArray(aduRes) ? aduRes : []);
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

  const regionSummaries = useMemo(() => {
    return REGION_CARDS.map((card) => {
      const kShips = allKapals.filter((k) => k.kawasan === card.value);
      const kStocks = allKomoditas.filter((c) => c.kawasan === card.value);
      const kReports = allAduans.filter((a) => a.kawasan === card.value);

      const delayed = kShips.filter(
        (k) => k.status_pelayaran === "Tertunda Cuaca",
      ).length;
      const maxWave = kShips.reduce(
        (max, k) => Math.max(max, Number(k.tinggi_gelombang_m || 0)),
        0,
      );
      const minDays =
        kStocks.length > 0
          ? Math.min(...kStocks.map((c) => Number(c.ketahanan_hari ?? 0)))
          : 0;
      const waitingReports = kReports.filter(
        (a) => a.status_verifikasi === "Menunggu Verifikasi",
      ).length;

      let status = "Normal";
      let dotColor = "bg-emerald-500";
      let statusTextColor = "text-emerald-700";
      if (kStocks.length > 0 && minDays < 4 && delayed > 0) {
        status = "Siaga 1";
        dotColor = "bg-red-600";
        statusTextColor = "text-red-700";
      } else if ((kStocks.length > 0 && minDays < 4) || maxWave >= 2.5 || delayed > 0) {
        status = "Waspada";
        dotColor = "bg-amber-500";
        statusTextColor = "text-amber-700";
      }

      return {
        ...card,
        totalShips: kShips.length,
        delayed,
        maxWave,
        minDays,
        waitingReports,
        status,
        dotColor,
        statusTextColor,
      };
    });
  }, [allKapals, allKomoditas, allAduans]);

  const kapals = useMemo(
    () =>
      kawasan ? allKapals.filter((k) => k.kawasan === kawasan) : allKapals,
    [allKapals, kawasan],
  );

  const komoditas = useMemo(
    () =>
      kawasan
        ? allKomoditas.filter((c) => c.kawasan === kawasan)
        : allKomoditas,
    [allKomoditas, kawasan],
  );

  const aduans = useMemo(
    () => (kawasan ? allAduans.filter((a) => a.kawasan === kawasan) : allAduans),
    [allAduans, kawasan],
  );

  const priceComparisonRows = useMemo(() => {
    return [...komoditas]
      .sort((a, b) => Number(b.persen_disparitas) - Number(a.persen_disparitas))
      .slice(0, 6);
  }, [komoditas]);

  const fleetDonutSegments = useMemo(() => {
    const berlayar = kapals.filter(
      (k) => k.status_pelayaran === "Berlayar",
    ).length;
    const tertunda = kapals.filter(
      (k) => k.status_pelayaran === "Tertunda Cuaca",
    ).length;
    const bersandar = kapals.filter(
      (k) => k.status_pelayaran === "Bersandar",
    ).length;
    return [
      { label: "Berlayar", value: berlayar, color: "#0f4c81" },
      { label: "Tertunda Cuaca", value: tertunda, color: "#dc2626" },
      { label: "Bersandar", value: bersandar, color: "#059669" },
    ];
  }, [kapals]);

  const stockDonutSegments = useMemo(() => {
    const aman = komoditas.filter((c) => c.status_stok === "Aman").length;
    const waspada = komoditas.filter((c) => c.status_stok === "Waspada").length;
    const kritis = komoditas.filter((c) => c.status_stok === "Kritis").length;
    return [
      { label: "Aman (> 7 hr)", value: aman, color: "#059669" },
      { label: "Waspada (4-7 hr)", value: waspada, color: "#d97706" },
      { label: "Kritis (< 4 hr)", value: kritis, color: "#dc2626" },
    ];
  }, [komoditas]);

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
        <div className="h-12 w-72 bg-slate-200 rounded-md" />
        <div className="grid md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-slate-200 rounded-lg" />
          ))}
        </div>
        <div className="h-24 bg-slate-200 rounded-lg" />
        <div className="h-[468px] bg-slate-200 rounded-lg" />
      </div>
    );
  }

  const isSiaga = overview?.ews_level === "siaga_1";
  const isWaspada = overview?.ews_level === "waspada";
  const maxDisparitas = Number(overview?.max_disparitas_persen ?? 0);

  return (
    <div className="space-y-5">
      {error && (
        <div className="p-3 text-sm text-red-700 rounded-md bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {noticeMessage && (
        <div className="p-3 text-sm text-emerald-800 rounded-md bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
          <span>{noticeMessage}</span>
          <Link
            to="/berita"
            className="text-xs font-medium text-emerald-900 underline underline-offset-2"
          >
            Lihat di Berita &rarr;
          </Link>
        </div>
      )}

      {/* Header + Segmented Scope Pills + Primary Action */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 tracking-tight">
            Ringkasan Operasional
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pemantauan distribusi Tol Laut, stok gudang penyangga, dan disparitas HET wilayah 3T Indonesia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex bg-slate-200/90 p-1 rounded-lg border border-slate-300 shadow-inner text-xs">
            {SCOPE_TABS.map((tab) => {
              const active = kawasan === tab.value;
              return (
                <button
                  key={tab.value || "all"}
                  type="button"
                  onClick={() => handleKawasanChange(tab.value)}
                  className={`px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-white text-slate-950 shadow-sm ring-1 ring-slate-300/80"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {canManageDisperindag && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="nc-btn-primary px-3.5 py-2 text-sm"
            >
              Keputusan EWS
            </button>
          )}
          {!canManageDisperindag && canManageLogistik && (
            <Link to="/gudang" className="nc-btn-primary px-3.5 py-2 text-sm">
              Perbarui Stok
            </Link>
          )}
        </div>
      </div>

      {/* 3 Interactive Indonesian Region Summary Cards */}
      <section className="grid md:grid-cols-3 gap-4" aria-label="Pilih kawasan operasional">
        {regionSummaries.map((region) => {
          const isActive = kawasan === region.value;
          return (
            <button
              key={region.value}
              type="button"
              onClick={() =>
                handleKawasanChange(isActive ? "" : region.value)
              }
              className={`text-left p-4 nc-region-card ${
                isActive ? "nc-region-card-active" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    {region.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {region.coverage}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold shrink-0">
                  <span className={`w-2 h-2 rounded-full ${region.dotColor}`} />
                  <span className={region.statusTextColor}>
                    {region.status}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-200 tabular-nums">
                <div>
                  <div className="text-[11px] text-slate-500">Armada</div>
                  <div className="font-display text-lg font-bold text-slate-950 mt-0.5">
                    {region.totalShips}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Stok Min</div>
                  <div
                    className={`font-display text-lg font-bold mt-0.5 ${
                      region.minDays < 4 ? "text-red-700" : "text-slate-950"
                    }`}
                  >
                    {region.minDays} hr
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Ombak Maks</div>
                  <div
                    className={`font-display text-lg font-bold mt-0.5 ${
                      region.maxWave >= 2.5 ? "text-red-700" : "text-slate-950"
                    }`}
                  >
                    {region.maxWave.toFixed(1)} m
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 mt-3 text-[11px] text-slate-500 tabular-nums">
                <span>
                  {region.delayed} kapal tertunda · {region.waitingReports} aduan menunggu
                </span>
                <span className="font-medium text-slate-700 shrink-0">
                  {isActive ? "Dipilih" : "Lihat →"}
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Restrained Inline EWS Callout */}
      {(isSiaga || isWaspada) && (
        <div
          className={`rounded-lg border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs ${
            isSiaga
              ? "bg-red-50 border-red-300 text-slate-800"
              : "bg-amber-50 border-amber-300 text-slate-800"
          }`}
        >
          <div className="flex items-start sm:items-center gap-2.5">
            <span
              className={`w-2 h-2 rounded-full shrink-0 mt-1 sm:mt-0 ${
                isSiaga ? "bg-red-600" : "bg-amber-500"
              }`}
            />
            <p className="leading-snug">
              <strong className="font-semibold text-slate-900">
                {isSiaga ? "Siaga Krisis 1" : "Waspada Tingkat II"} (
                {overview?.kawasan_aktif || "Seluruh Indonesia"}):
              </strong>{" "}
              {overview?.rekomendasi_otomatis}
            </p>
          </div>
          {canManageDisperindag && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="font-semibold text-slate-900 underline underline-offset-2 hover:text-[#0f4c81] shrink-0 cursor-pointer"
            >
              Catat keputusan &rarr;
            </button>
          )}
        </div>
      )}

      {/* Unified Hairline 4-KPI Strip */}
      <section className="nc-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-300">
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            Ketahanan stok terendah
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="font-display text-3xl font-bold text-slate-950 tracking-tight">
              {overview?.ketahanan_terendah_hari ?? 0}
            </span>
            <span className="text-sm font-medium text-slate-500">hari</span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {overview?.total_stok_ton ?? 0} dari {overview?.total_kapasitas_ton ?? 0} ton terisi
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            Armada Tol Laut
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="font-display text-3xl font-bold text-slate-950 tracking-tight">
              {overview?.total_kapal ?? 0}
            </span>
            <span className="text-sm font-medium text-slate-500">kapal</span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {overview?.kapal_berlayar ?? 0} berlayar ·{" "}
            <span
              className={
                Number(overview?.kapal_tertunda ?? 0) > 0
                  ? "text-red-700 font-semibold"
                  : ""
              }
            >
              {overview?.kapal_tertunda ?? 0} tertunda cuaca
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            Disparitas harga tertinggi
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span
              className={`font-display text-3xl font-bold tracking-tight ${
                maxDisparitas > 15 ? "text-red-700" : "text-slate-950"
              }`}
            >
              +{maxDisparitas.toFixed(1)}%
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1 truncate tabular-nums">
            {overview?.top_disparity
              ? `${overview.top_disparity.nama_komoditas} (${overview.top_disparity.wilayah})`
              : "-"}
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            Verifikasi aduan warga
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="font-display text-3xl font-bold text-slate-950 tracking-tight">
              {overview?.aduan_menunggu ?? 0}
            </span>
            <span className="text-sm font-medium text-slate-500">menunggu</span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {overview?.aduan_terverifikasi ?? 0} selesai dari{" "}
            {overview?.total_aduan ?? 0} laporan
          </div>
        </div>
      </section>

      {/* Prioritas Wilayah Operasional (Evaluasi Per Wilayah) */}
      {(overview?.wilayah_prioritas || []).length > 0 && (
        <section className="nc-card overflow-hidden">
          <div className="nc-card-header px-5 py-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Prioritas Penanganan per Wilayah
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Dievaluasi terpisah per wilayah berdasarkan stok fisik, penundaan kapal, disparitas harga, dan antrean aduan.
              </p>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {overview.wilayah_prioritas.length} wilayah
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100/80 text-[11px] font-semibold text-slate-600 border-b border-slate-300">
                <tr>
                  <th className="px-4 py-2.5">Wilayah</th>
                  <th className="px-4 py-2.5">Prioritas</th>
                  <th className="px-4 py-2.5">Stok Terendah</th>
                  <th className="px-4 py-2.5">Kapal Tertunda</th>
                  <th className="px-4 py-2.5">Aduan Aktif</th>
                  <th className="px-4 py-2.5">Disparitas Maks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {overview.wilayah_prioritas.slice(0, 6).map((item) => {
                  const dotClass =
                    item.level === "Siaga 1"
                      ? "bg-red-600"
                      : item.level === "Waspada"
                        ? "bg-amber-500"
                        : item.level === "Pantau"
                          ? "bg-sky-600"
                          : "bg-emerald-500";
                  return (
                    <tr key={item.wilayah} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">
                          {item.wilayah}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.kawasan}
                          {item.provinsi ? ` · ${item.provinsi}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                          <span className={`w-2 h-2 rounded-full ${dotClass}`} />
                          {item.level}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-2.5 tabular-nums whitespace-nowrap ${
                          item.ketahanan_terendah_hari < 4
                            ? "text-red-700 font-semibold"
                            : "text-slate-700"
                        }`}
                      >
                        {item.ketahanan_terendah_hari} hari
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-slate-700">
                        {item.kapal_tertunda}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-slate-700">
                        {item.aduan_menunggu}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-slate-700">
                        {Number(item.disparitas_maks_persen) > 0
                          ? `+${Number(item.disparitas_maks_persen).toFixed(1)}%`
                          : "Normal"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Full-Width 2-Pane Split GIS Console */}
      <MaritimeMap
        kapals={kapals}
        kawasan={kawasan}
        selectedVesselId={selectedVesselId}
        onSelectVessel={setSelectedVesselId}
        onAnnounceVessel={setNoticeVessel}
        canEditLogistik={canManageLogistik}
      />

      {/* Real SVG Analytics Section: Paired Axis Price Chart + 2 Donut Charts */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <PriceHetAxisChart items={priceComparisonRows} />
        </div>

        <div className="lg:col-span-5 space-y-5">
          <StatusDonutCard
            title="Komposisi Status Armada"
            subtitle="Sebaran kondisi pelayaran kapal di kawasan terpilih."
            totalLabel="kapal"
            segments={fleetDonutSegments}
          />
          <StatusDonutCard
            title="Ketahanan Stok Gudang"
            subtitle="Klasifikasi gudang penyangga berdasarkan hari konsumsi."
            totalLabel="gudang"
            segments={stockDonutSegments}
          />
        </div>
      </div>

      {/* Operational Queues Row */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-8 nc-card overflow-hidden">
          <div className="nc-card-header px-5 py-3.5 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Antrean Aduan Harga Terbaru
            </h2>
            <Link
              to="/aduan"
              className="text-xs font-medium text-[#0f4c81] hover:underline"
            >
              Lihat semua
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100/80 text-[11px] font-semibold text-slate-600 border-b border-slate-300">
                <tr>
                  <th className="px-3 py-2.5">Tiket</th>
                  <th className="px-3 py-2.5 min-w-[150px]">Pasar &amp; wilayah</th>
                  <th className="px-3 py-2.5">Komoditas</th>
                  <th className="px-3 py-2.5">Harga</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {aduans.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-6 text-center text-slate-500"
                    >
                      Belum ada laporan aduan di kawasan ini.
                    </td>
                  </tr>
                ) : (
                  aduans.slice(0, 5).map((aduan) => (
                    <tr key={aduan.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 whitespace-nowrap font-medium text-slate-600 tabular-nums">
                        {aduan.kode_tiket}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900 leading-snug">
                          {aduan.lokasi_pasar}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {aduan.wilayah}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                        {aduan.nama_komoditas}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-red-700 tabular-nums whitespace-nowrap">
                        {formatRupiah(aduan.harga_dilaporkan)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-slate-700">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                              aduan.status_verifikasi,
                            )}`}
                          />
                          {aduan.status_verifikasi}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <Link
                          to={`/aduan/${aduan.id}`}
                          className="nc-btn-subtle"
                        >
                          {canManageDisperindag ? "Periksa" : "Detail"}
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-4 nc-card overflow-hidden">
          <div className="nc-card-header px-5 py-3.5 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Riwayat Keputusan EWS
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {overview?.recent_ews_logs?.length ?? 0} catatan
            </span>
          </div>
          <div className="divide-y divide-slate-200">
            {(overview?.recent_ews_logs || []).length === 0 ? (
              <div className="p-6 text-xs text-slate-500 text-center">
                Belum ada catatan keputusan untuk kawasan ini.
              </div>
            ) : (
              overview.recent_ews_logs.map((log) => (
                <div
                  key={log.id}
                  className="px-5 py-3.5 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-900">
                        {log.tindakan}
                      </span>
                      <span className="text-slate-500">· {log.wilayah}</span>
                      {Number(log.kuota_rekomendasi_ton) > 0 && (
                        <span className="text-slate-700 font-medium tabular-nums">
                          ({log.kuota_rekomendasi_ton} ton)
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600 leading-relaxed">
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
                      Dokumen
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <EwsDecisionModal
        key={`${modalOpen ? "open" : "closed"}-${kawasan || "all"}`}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        overview={overview}
        kawasan={kawasan}
        onSuccess={() => setReloadKey((k) => k + 1)}
      />

      <ShippingNoticeModal
        key={noticeVessel?.id || "closed"}
        kapal={noticeVessel}
        onClose={() => setNoticeVessel(null)}
        onPublished={(created) =>
          setNoticeMessage(
            `Berita "${created.judul}" berhasil diterbitkan sebagai Info Pelayaran.`,
          )
        }
      />
    </div>
  );
}
