import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import MaritimeMap from "../components/MaritimeMap";
import EwsDecisionModal from "../components/EwsDecisionModal";
import { formatDate, formatRupiah, statusDotColor } from "../utils/format";
import {
  KAWASAN_OPTIONS,
  defaultKawasanFromUser,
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

  const priceComparisonRows = useMemo(() => {
    return [...komoditas]
      .sort((a, b) => Number(b.persen_disparitas) - Number(a.persen_disparitas))
      .slice(0, 6);
  }, [komoditas]);

  const maxChartPrice = useMemo(() => {
    return Math.max(
      ...priceComparisonRows.map((r) =>
        Math.max(Number(r.harga_pasar || 0), Number(r.het_resmi || 0)),
      ),
      1,
    );
  }, [priceComparisonRows]);

  const warehouseRows = useMemo(() => {
    return [...komoditas]
      .sort((a, b) => Number(a.ketahanan_hari) - Number(b.ketahanan_hari))
      .slice(0, 6);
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
        <div className="h-10 w-64 bg-slate-200 rounded" />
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

      {/* Clean Page Header (No uppercase eyebrow) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Ringkasan Operasional
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pemantauan logistik maritim, cadangan gudang Bulog, dan disparitas HET wilayah 3T.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kawasan}
            onChange={(e) => handleKawasanChange(e.target.value)}
            aria-label="Filter kawasan Indonesia"
            className="nc-select px-3 py-1.5 text-sm font-medium"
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
              className="nc-btn-primary px-3.5 py-1.5 text-sm"
            >
              Keputusan EWS
            </button>
          )}
          {!canManageDisperindag && canManageLogistik && (
            <Link to="/gudang" className="nc-btn-primary px-3.5 py-1.5 text-sm">
              Perbarui Stok
            </Link>
          )}
        </div>
      </div>

      {/* Restrained Inline EWS Callout (Only when Siaga/Waspada, zero stripe/icon box) */}
      {(isSiaga || isWaspada) && (
        <div
          className={`rounded-lg border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
            isSiaga
              ? "bg-red-50/70 border-red-200 text-slate-800"
              : "bg-amber-50/70 border-amber-200 text-slate-800"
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
              className="font-medium text-slate-900 underline underline-offset-2 hover:text-primary-700 shrink-0 cursor-pointer"
            >
              Catat keputusan &rarr;
            </button>
          )}
        </div>
      )}

      {/* Unified Hairline 4-Metric Strip (Zero rainbow top bars, zero icon boxes) */}
      <section className="nc-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#e5e9ef]">
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            Ketahanan stok terendah
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-semibold text-slate-900 tracking-tight">
              {overview?.ketahanan_terendah_hari ?? 0}
            </span>
            <span className="text-sm text-slate-500">hari</span>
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
            <span className="text-2xl font-semibold text-slate-900 tracking-tight">
              {overview?.total_kapal ?? 0}
            </span>
            <span className="text-sm text-slate-500">kapal</span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {overview?.kapal_berlayar ?? 0} berlayar ·{" "}
            <span
              className={
                Number(overview?.kapal_tertunda ?? 0) > 0
                  ? "text-red-700 font-medium"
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
              className={`text-2xl font-semibold tracking-tight ${
                maxDisparitas > 15 ? "text-red-700" : "text-slate-900"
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
            <span className="text-2xl font-semibold text-slate-900 tracking-tight">
              {overview?.aduan_menunggu ?? 0}
            </span>
            <span className="text-sm text-slate-500">menunggu</span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {overview?.aduan_terverifikasi ?? 0} selesai dari{" "}
            {overview?.total_aduan ?? 0} laporan
          </div>
        </div>
      </section>

      {/* Full-Width 2-Pane Split GIS Console */}
      <MaritimeMap
        kapals={kapals}
        kawasan={kawasan}
        selectedVesselId={selectedVesselId}
        onSelectVessel={setSelectedVesselId}
        canEditLogistik={canManageLogistik}
      />

      {/* Analytical Visualization Row: Price vs HET Bar Chart + Warehouse Endurance */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 nc-card overflow-hidden">
          <div className="nc-card-header px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Perbandingan Harga Pasar vs HET Bapanas
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Komoditas dengan selisih harga tertinggi terhadap batas HET resmi.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <span className="inline-block w-0.5 h-3.5 bg-slate-900" />
              <span>Batas HET resmi</span>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {priceComparisonRows.length === 0 ? (
              <div className="py-6 text-sm text-slate-500 text-center">
                Belum ada data harga komoditas di kawasan ini.
              </div>
            ) : (
              priceComparisonRows.map((item) => {
                const marketPct = Math.min(
                  100,
                  (Number(item.harga_pasar || 0) / maxChartPrice) * 100,
                );
                const hetPct = Math.min(
                  100,
                  (Number(item.het_resmi || 0) / maxChartPrice) * 100,
                );
                const disp = Number(item.persen_disparitas ?? 0);
                const barColor =
                  disp >= 20
                    ? "#dc2626"
                    : disp > 5
                      ? "#d97706"
                      : "#0f4c81";

                return (
                  <div key={item.id} className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-medium text-slate-900">
                          {item.nama_komoditas}
                        </span>
                        <span className="text-slate-500 ml-1.5">
                          {item.wilayah} · {item.zona_het}
                        </span>
                      </div>
                      <div className="tabular-nums shrink-0">
                        <span className="font-semibold text-slate-900">
                          {formatRupiah(item.harga_pasar)}
                        </span>
                        <span className="text-slate-500 ml-1.5">
                          (HET {formatRupiah(item.het_resmi)})
                        </span>
                        <span
                          className={`ml-2 font-medium ${
                            disp > 5 ? "text-red-700" : "text-slate-600"
                          }`}
                        >
                          {disp > 0 ? `+${disp.toFixed(1)}%` : "Sesuai"}
                        </span>
                      </div>
                    </div>

                    <div className="relative h-2.5 bg-slate-100 rounded-sm overflow-visible">
                      <div
                        className="h-2.5 rounded-sm transition-[width] duration-300"
                        style={{
                          width: `${marketPct}%`,
                          backgroundColor: barColor,
                        }}
                      />
                      <span
                        className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-slate-900"
                        style={{ left: `${hetPct}%` }}
                        title={`HET ${formatRupiah(item.het_resmi)}`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="lg:col-span-5 nc-card overflow-hidden">
          <div className="nc-card-header px-5 py-3.5 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Ketahanan Stok Gudang
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Target aman penyangga minimal 14 hari konsumsi.
              </p>
            </div>
            <Link
              to="/gudang"
              className="text-xs font-medium text-primary-700 hover:underline shrink-0"
            >
              Kelola
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {warehouseRows.length === 0 ? (
              <div className="p-6 text-sm text-slate-500 text-center">
                Belum ada data gudang di kawasan ini.
              </div>
            ) : (
              warehouseRows.map((item) => {
                const days = Number(item.ketahanan_hari ?? 0);
                const endurancePct = Math.min(100, Math.round((days / 14) * 100));
                const barClass =
                  item.status_stok === "Kritis"
                    ? "bg-red-600"
                    : item.status_stok === "Waspada"
                      ? "bg-amber-500"
                      : "bg-[#0f4c81]";
                return (
                  <div key={item.id} className="px-5 py-3 space-y-1.5">
                    <div className="flex justify-between items-baseline gap-2 text-xs">
                      <span className="font-medium text-slate-900 truncate">
                        {item.nama_komoditas}
                      </span>
                      <span
                        className={`font-semibold tabular-nums shrink-0 ${
                          item.status_stok === "Kritis"
                            ? "text-red-700"
                            : "text-slate-800"
                        }`}
                      >
                        {days} hari
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span className="truncate pr-2">
                        {item.nama_gudang} · {item.provinsi}
                      </span>
                      <span className="tabular-nums shrink-0">
                        {item.stok_ton}/{item.kapasitas_gudang_ton} ton
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-1.5 rounded-full transition-[width] duration-300 ${barClass}`}
                        style={{ width: `${endurancePct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Operational Queues Row */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 nc-card overflow-hidden">
          <div className="nc-card-header px-5 py-3.5 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Antrean Aduan Harga Terbaru
            </h2>
            <Link
              to="/aduan"
              className="text-xs font-medium text-primary-700 hover:underline"
            >
              Lihat semua
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50/80 text-[11px] font-medium text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Tiket</th>
                  <th className="px-4 py-2.5">Pasar &amp; wilayah</th>
                  <th className="px-4 py-2.5">Komoditas</th>
                  <th className="px-4 py-2.5">Harga</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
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
                      <td className="px-4 py-2.5 whitespace-nowrap font-medium text-slate-600 tabular-nums">
                        {aduan.kode_tiket}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">
                          {aduan.lokasi_pasar}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {aduan.wilayah}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                        {aduan.nama_komoditas}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-red-700 tabular-nums whitespace-nowrap">
                        {formatRupiah(aduan.harga_dilaporkan)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-slate-700">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                              aduan.status_verifikasi,
                            )}`}
                          />
                          {aduan.status_verifikasi}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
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

        <section className="lg:col-span-5 nc-card overflow-hidden">
          <div className="nc-card-header px-5 py-3.5 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Riwayat Keputusan EWS
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {overview?.recent_ews_logs?.length ?? 0} catatan
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {(overview?.recent_ews_logs || []).length === 0 ? (
              <div className="p-6 text-xs text-slate-500 text-center">
                Belum ada catatan keputusan untuk kawasan ini.
              </div>
            ) : (
              overview.recent_ews_logs.map((log) => (
                <div
                  key={log.id}
                  className="px-5 py-3 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-900">
                        {log.tindakan}
                      </span>
                      <span className="text-slate-500">
                        · {log.wilayah}
                      </span>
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
    </div>
  );
}
