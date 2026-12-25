import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import { formatCoord, formatDate } from "../utils/format";
import {
  INDONESIA_PORTS,
  REGION_VIEWPORTS,
  resolvePortCoords,
} from "../utils/indonesiaRegions";

const BASEMAPS = {
  osm: {
    label: "OSM Standar",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    options: {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
      referrerPolicy: "strict-origin-when-cross-origin",
    },
  },
  ocean: {
    label: "Maritim & Laut (Esri)",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}",
    options: {
      attribution: "Tiles &copy; Esri &mdash; GEBCO, NOAA, National Geographic",
      maxZoom: 13,
      referrerPolicy: "strict-origin-when-cross-origin",
    },
  },
  street: {
    label: "Peta Jalan (Esri)",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    options: {
      attribution: "Tiles &copy; Esri",
      maxZoom: 17,
      referrerPolicy: "strict-origin-when-cross-origin",
    },
  },
  satellite: {
    label: "Satelit (Esri)",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    options: {
      attribution:
        "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics",
      maxZoom: 17,
      referrerPolicy: "strict-origin-when-cross-origin",
    },
  },
};

function getVesselColor(status) {
  if (status === "Tertunda Cuaca") return "#dc2626";
  if (status === "Bersandar") return "#059669";
  return "#0284c7";
}

function getVesselRouteCoords(kapal) {
  const origin = resolvePortCoords(kapal.rute_asal);
  const transit = kapal.pelabuhan_transit
    ? resolvePortCoords(kapal.pelabuhan_transit)
    : null;
  const dest = resolvePortCoords(kapal.rute_tujuan);
  const pos =
    kapal.latitude != null && kapal.longitude != null
      ? [Number(kapal.latitude), Number(kapal.longitude)]
      : null;

  return { origin, transit, dest, pos };
}

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export default function MaritimeMap({
  kapals = [],
  kawasan = "",
  selectedVesselId = null,
  onSelectVessel,
  onAnnounceVessel,
  canEditLogistik = false,
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const layersRef = useRef({
    ports: null,
    routes: null,
    vessels: null,
    weather: null,
  });

  const [layerMode, setLayerMode] = useState("all");
  const [basemap, setBasemap] = useState("osm");
  const [tileError, setTileError] = useState(false);

  const selectedVessel = useMemo(() => {
    if (!kapals.length || selectedVesselId == null) return null;
    return (
      kapals.find((k) => Number(k.id) === Number(selectedVesselId)) || null
    );
  }, [kapals, selectedVesselId]);

  const activeViewport = REGION_VIEWPORTS[kawasan] || REGION_VIEWPORTS[""];

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-2.5, 118.0],
      zoom: 5,
      minZoom: 4,
      maxZoom: 14,
      zoomControl: false,
    });

    L.control.zoom({ position: "topleft" }).addTo(map);
    L.control.scale({ imperial: false, position: "bottomright" }).addTo(map);

    const cfg = BASEMAPS.osm;
    tileLayerRef.current = L.tileLayer(cfg.url, cfg.options).addTo(map);
    tileLayerRef.current.on("tileerror", () => setTileError(true));
    tileLayerRef.current.on("tileload", () => setTileError(false));

    layersRef.current = {
      ports: L.layerGroup().addTo(map),
      routes: L.layerGroup().addTo(map),
      weather: L.layerGroup().addTo(map),
      vessels: L.layerGroup().addTo(map),
    };

    map.fitBounds(REGION_VIEWPORTS[""].bounds, {
      padding: [24, 24],
      maxZoom: 5,
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
    });
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cfg = BASEMAPS[basemap] || BASEMAPS.osm;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer(cfg.url, cfg.options).addTo(map);
    tileLayerRef.current.on("tileerror", () => setTileError(true));
    tileLayerRef.current.on("tileload", () => setTileError(false));
    tileLayerRef.current.bringToBack();
  }, [basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || selectedVesselId != null) return;
    map.fitBounds(activeViewport.bounds, {
      padding: [24, 24],
      maxZoom: kawasan ? 7 : 5,
      animate: true,
    });
  }, [activeViewport, kawasan, selectedVesselId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const { ports, routes, weather, vessels } = layersRef.current;
    ports.clearLayers();
    routes.clearLayers();
    weather.clearLayers();
    vessels.clearLayers();

    const showAis = layerMode === "all" || layerMode === "ais";
    const showWeather = layerMode === "all" || layerMode === "weather";

    const routePortNames = new Set();
    kapals.forEach((k) => {
      if (k.rute_asal) routePortNames.add(k.rute_asal);
      if (k.pelabuhan_transit) routePortNames.add(k.pelabuhan_transit);
      if (k.rute_tujuan) routePortNames.add(k.rute_tujuan);
    });

    Object.entries(INDONESIA_PORTS).forEach(([portName, info]) => {
      const inKawasan = !kawasan || info.kawasan === kawasan;
      if (!inKawasan && !routePortNames.has(portName)) return;

      const isHub = info.role === "Hub Utama";
      const portMarker = L.circleMarker(info.coords, {
        radius: isHub ? 5.5 : 4.2,
        color: "#ffffff",
        weight: 1.5,
        fillColor: isHub ? "#0c233c" : "#d97706",
        fillOpacity: 1,
      });

      portMarker
        .bindPopup(
          `<div style="font-family:'Inter',sans-serif;font-size:12px;line-height:1.45;">
            <div style="font-weight:600;color:#0f172a;">${escapeHtml(portName)}</div>
            <div style="color:#475569;margin-top:2px;">${escapeHtml(info.role)} · ${escapeHtml(info.kawasan)}</div>
            <div style="color:#64748b;font-size:11px;margin-top:2px;">${escapeHtml(
              formatCoord(info.coords[0], info.coords[1]),
            )}</div>
          </div>`,
        )
        .bindTooltip(portName, {
          direction: "top",
          offset: [0, -6],
          className: "maritime-port-tooltip",
        })
        .addTo(ports);
    });

    if (showWeather) {
      kapals
        .filter(
          (k) =>
            k.latitude != null &&
            k.longitude != null &&
            Number(k.tinggi_gelombang_m) >= 2.0,
        )
        .forEach((kapal) => {
          const wave = Number(kapal.tinggi_gelombang_m);
          const isSevere = wave >= 2.5;
          const color = isSevere ? "#dc2626" : "#d97706";
          const areaLabel = kapal.lokasi_perairan || kapal.rute_tujuan;
          const center = [Number(kapal.latitude), Number(kapal.longitude)];

          L.circle(center, {
            radius: isSevere ? 95000 : 65000,
            color,
            weight: 1.5,
            dashArray: "6 5",
            fillColor: color,
            fillOpacity: isSevere ? 0.18 : 0.1,
          })
            .bindPopup(
              `<div style="font-family:'Inter',sans-serif;font-size:12px;line-height:1.45;">
                <div style="font-weight:600;color:${color};">Gelombang ${isSevere ? "Tinggi" : "Sedang"}</div>
                <div style="color:#0f172a;margin-top:2px;">${escapeHtml(areaLabel)}</div>
                <div style="color:#475569;margin-top:2px;">Tinggi: <strong>${wave.toFixed(1)} m</strong></div>
                <div style="color:#64748b;font-size:11px;margin-top:2px;">Kapal: ${escapeHtml(kapal.nama_kapal)}</div>
              </div>`,
            )
            .addTo(weather);

          const badgeIcon = L.divIcon({
            className: "",
            html: `<div style="white-space:nowrap;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,0.95);border:1px solid ${color};color:${color};font-family:'Inter',sans-serif;font-size:10px;font-weight:600;box-shadow:0 1px 2px rgba(15,23,42,0.14);">${escapeHtml(
              areaLabel,
            )} ${wave.toFixed(1)} m</div>`,
            iconAnchor: [52, -16],
          });
          L.marker(center, { icon: badgeIcon, interactive: false }).addTo(
            weather,
          );
        });
    }

    if (showAis) {
      kapals.forEach((kapal) => {
        const isSelected =
          selectedVessel && Number(kapal.id) === Number(selectedVessel.id);
        const color = getVesselColor(kapal.status_pelayaran);
        const { origin, transit, dest, pos } = getVesselRouteCoords(kapal);

        if (origin && pos) {
          const traveled = transit ? [origin, transit, pos] : [origin, pos];
          L.polyline(traveled, {
            color,
            weight: isSelected ? 3.2 : 1.8,
            opacity: isSelected ? 0.95 : 0.7,
          }).addTo(routes);
        }

        if (pos && dest && kapal.status_pelayaran !== "Bersandar") {
          L.polyline([pos, dest], {
            color,
            weight: isSelected ? 2.5 : 1.5,
            opacity: isSelected ? 0.85 : 0.5,
            dashArray: "6 6",
          }).addTo(routes);
        }

        if (!pos) return;

        const heading = Number(kapal.haluan_derajat ?? 0);
        const isDelayed = kapal.status_pelayaran === "Tertunda Cuaca";

        const iconHtml = `
          <div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;cursor:pointer;">
            ${
              isDelayed || isSelected
                ? `<span class="vessel-ping-ring" style="position:absolute;inset:2px;border-radius:9999px;border:2px solid ${color};background:${color}1f;"></span>`
                : ""
            }
            <div style="position:relative;width:${isSelected ? 26 : 22}px;height:${
              isSelected ? 26 : 22
            }px;border-radius:9999px;background:#ffffff;border:2px solid ${color};box-shadow:0 1px 4px rgba(15,23,42,0.28);display:flex;align-items:center;justify-content:center;">
              <svg viewBox="0 0 24 24" width="12" height="12" style="transform:rotate(${heading}deg);" fill="${color}">
                <path d="M12 2L19 21l-7-4-7 4L12 2z" />
              </svg>
            </div>
          </div>
        `;

        const vesselIcon = L.divIcon({
          className: "",
          html: iconHtml,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });

        const marker = L.marker(pos, { icon: vesselIcon }).addTo(vessels);
        marker.on("click", () => {
          onSelectVessel?.(kapal.id);
        });
        marker.bindTooltip(`${kapal.nama_kapal} (${kapal.status_pelayaran})`, {
          direction: "top",
          offset: [0, -14],
          className: "maritime-port-tooltip",
        });
        marker.bindPopup(
          `<div style="font-family:'Inter',sans-serif;font-size:12px;line-height:1.45;min-width:185px;">
            <div style="font-weight:600;color:#0f172a;">${escapeHtml(kapal.nama_kapal)}</div>
            <div style="color:#64748b;font-size:11px;">${escapeHtml(
              kapal.koridor_trayek || kapal.kode_kapal,
            )}</div>
            <div style="margin-top:6px;color:#334155;">
              <div>Rute: ${escapeHtml(kapal.rute_asal)} &rarr; ${escapeHtml(kapal.rute_tujuan)}</div>
              <div>Gelombang: <strong>${Number(kapal.tinggi_gelombang_m).toFixed(1)} m</strong> · ${Number(kapal.kecepatan_knot ?? 0).toFixed(1)} kn</div>
              <div>ETA: ${escapeHtml(formatDate(kapal.eta_tiba))}</div>
            </div>
          </div>`,
        );
      });
    }
  }, [kapals, kawasan, layerMode, onSelectVessel, selectedVessel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedVessel) return;
    if (selectedVessel.latitude != null && selectedVessel.longitude != null) {
      map.flyTo(
        [Number(selectedVessel.latitude), Number(selectedVessel.longitude)],
        Math.max(map.getZoom(), 6),
        { duration: 0.6 },
      );
    }
  }, [selectedVessel]);

  function handleResetView() {
    onSelectVessel?.(null);
    const map = mapRef.current;
    if (map) {
      map.fitBounds(activeViewport.bounds, {
        padding: [24, 24],
        maxZoom: kawasan ? 7 : 5,
        animate: true,
      });
    }
  }

  return (
    <section className="nc-card overflow-hidden">
      <div className="nc-card-header px-4 py-3 flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">
            Peta Sebaran Armada &amp; Cuaca
          </h2>
          <span className="text-xs text-slate-500">
            {activeViewport.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={basemap}
            onChange={(e) => setBasemap(e.target.value)}
            aria-label="Pilih gaya peta"
            className="nc-select px-2.5 py-1 text-xs"
          >
            {Object.entries(BASEMAPS).map(([key, cfg]) => (
              <option key={key} value={key}>
                {cfg.label}
              </option>
            ))}
          </select>

          <div className="inline-flex bg-slate-100 p-0.5 rounded-md border border-slate-200 text-xs">
            {[
              { id: "all", label: "Semua" },
              { id: "ais", label: "Jalur" },
              { id: "weather", label: "Cuaca" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLayerMode(tab.id)}
                className={`px-2 py-1 rounded font-medium transition-colors cursor-pointer ${
                  layerMode === tab.id
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleResetView}
            className="nc-btn-secondary px-2.5 py-1 text-xs"
          >
            Reset
          </button>
        </div>
      </div>

      {/* 2-Pane Split GIS Console: Map + Docked Fleet List */}
      <div className="grid lg:grid-cols-12">
        <div className="lg:col-span-8 xl:col-span-9 relative h-[400px] lg:h-[468px] bg-slate-200">
          <div ref={mapContainerRef} className="h-full w-full z-0" />
          {tileError && (
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-[450] px-3 py-2 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Layanan peta eksternal sedang tidak terjangkau. Posisi kapal &amp; daftar armada tetap tersedia di panel samping.
            </div>
          )}

          <div className="hidden sm:flex absolute top-3 right-3 z-[400] items-center gap-3 px-2.5 py-1 rounded bg-white/95 border border-slate-300/80 text-[11px] text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-sky-600" />
              Berlayar
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-600" />
              Tertunda
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              Bersandar
            </span>
            <span className="border-l border-slate-200 pl-2.5 inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0c233c]" />
              Hub
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
              3T
            </span>
          </div>
        </div>

        <aside className="lg:col-span-4 xl:col-span-3 border-t lg:border-t-0 lg:border-l border-slate-300 bg-white flex flex-col max-h-[320px] lg:max-h-none lg:h-[468px]">
          <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between text-xs shrink-0">
            <span className="font-medium text-slate-700">Armada Aktif</span>
            <span className="text-slate-500 tabular-nums">
              {kapals.length} kapal
            </span>
          </div>

          <div className="divide-y divide-slate-200 overflow-y-auto flex-1">
            {kapals.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 text-center">
                Tidak ada armada di kawasan ini.
              </div>
            ) : (
              kapals.map((kapal) => {
                const isSelected =
                  selectedVessel && Number(kapal.id) === Number(selectedVessel.id);
                const wave = Number(kapal.tinggi_gelombang_m);
                const isHighWave = wave >= 2.5;
                return (
                  <div
                    key={kapal.id}
                    className={`transition-colors ${
                      isSelected
                        ? "bg-sky-50/60 shadow-[inset_2px_0_0_#0f4c81]"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSelectVessel?.(isSelected ? null : kapal.id)
                      }
                      className="w-full text-left px-3.5 py-2.5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              background: getVesselColor(kapal.status_pelayaran),
                            }}
                          />
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {kapal.nama_kapal}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                          {Number(kapal.kecepatan_knot ?? 0).toFixed(1)} kn
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-600 mt-1 truncate pl-4">
                        {kapal.rute_asal} &rarr; {kapal.rute_tujuan}
                      </div>

                      <div className="flex items-center justify-between text-[11px] mt-1 pl-4 tabular-nums">
                        <span
                          className={
                            isHighWave
                              ? "text-red-700 font-medium"
                              : "text-slate-500"
                          }
                        >
                          Ombak {wave.toFixed(1)} m
                        </span>
                        <span className="text-slate-500">
                          ETA {formatDate(kapal.eta_tiba)} ·{" "}
                          {kapal.persentase_progres}%
                        </span>
                      </div>
                    </button>

                    {isSelected && (
                      <div className="px-3.5 pb-3 pl-7.5 space-y-2 text-[11px] text-slate-600">
                        <div className="h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                          <div
                            className="h-1.5 rounded-full transition-[width] duration-300"
                            style={{
                              width: `${kapal.persentase_progres}%`,
                              background: getVesselColor(kapal.status_pelayaran),
                            }}
                          />
                        </div>
                        <div className="tabular-nums text-slate-500">
                          Posisi: {formatCoord(kapal.latitude, kapal.longitude)}
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          Sumber: {kapal.sumber_data || "Manual Petugas"}
                        </div>
                        <div className="text-slate-700 leading-snug">
                          Muatan ({Number(kapal.kapasitas_ton).toLocaleString("id-ID")} ton):{" "}
                          {kapal.muatan_utama}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 pt-0.5">
                          <Link
                            to="/armada"
                            className="font-medium text-primary-700 hover:underline"
                          >
                            Lihat daftar
                          </Link>
                          {onAnnounceVessel && (
                            <button
                              type="button"
                              onClick={() => onAnnounceVessel(kapal)}
                              className="font-medium text-slate-800 hover:text-primary-700 hover:underline cursor-pointer"
                            >
                              Umumkan info
                            </button>
                          )}
                          {canEditLogistik && (
                            <Link
                              to={`/armada/${kapal.id}/edit`}
                              className="font-medium text-slate-700 hover:text-slate-900 hover:underline"
                            >
                              Edit jadwal
                            </Link>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
