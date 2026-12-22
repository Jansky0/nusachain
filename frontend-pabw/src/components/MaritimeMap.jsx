import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import { formatCoord, formatDate } from "../utils/format";
import {
  INDONESIA_PORTS,
  REGION_VIEWPORTS,
  resolvePortCoords,
} from "../utils/indonesiaRegions";
import { AnchorIcon, EditIcon, LayersIcon, RefreshIcon } from "./Icons";

const BASEMAPS = {
  osm: {
    label: "OSM Standar",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    options: {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    },
  },
  voyager: {
    label: "CARTO Voyager",
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    options: {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      subdomains: "abcd",
      maxZoom: 18,
    },
  },
  satellite: {
    label: "Satelit Esri",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    options: {
      attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics",
      maxZoom: 17,
    },
  },
  dark: {
    label: "Gelap",
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    options: {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      subdomains: "abcd",
      maxZoom: 18,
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
  const [panelDismissed, setPanelDismissed] = useState(false);

  const selectedVessel = useMemo(() => {
    if (!kapals.length || selectedVesselId == null) return null;
    return (
      kapals.find((k) => Number(k.id) === Number(selectedVesselId)) || null
    );
  }, [kapals, selectedVesselId]);

  const activeViewport = REGION_VIEWPORTS[kawasan] || REGION_VIEWPORTS[""];

  // Initialize Leaflet map once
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

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Switch tile basemap cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cfg = BASEMAPS[basemap] || BASEMAPS.osm;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer(cfg.url, cfg.options).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [basemap]);

  // Reframe map whenever active kawasan changes (unless a specific vessel is selected)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || selectedVesselId != null) return;
    map.fitBounds(activeViewport.bounds, {
      padding: [24, 24],
      maxZoom: kawasan ? 7 : 5,
      animate: true,
    });
  }, [activeViewport, kawasan, selectedVesselId]);

  // Draw ports, dynamic BMKG wave hazards, routes, and AIS vessel markers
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

    // Collect ports relevant to active region + displayed vessels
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
        fillColor: isHub ? "#0c4a6e" : "#d97706",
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

    // Dynamic BMKG wave hazard zones around any vessel encountering >= 2.0 m waves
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
            fillOpacity: isSevere ? 0.2 : 0.12,
          })
            .bindPopup(
              `<div style="font-family:'Inter',sans-serif;font-size:12px;line-height:1.45;">
                <div style="font-weight:600;color:${color};">Peringatan Gelombang ${isSevere ? "Tinggi" : "Sedang"}</div>
                <div style="color:#0f172a;margin-top:2px;">${escapeHtml(areaLabel)} (${escapeHtml(kapal.kawasan || "")})</div>
                <div style="color:#475569;margin-top:2px;">Tinggi gelombang: <strong>${wave.toFixed(1)} m</strong></div>
                <div style="color:#64748b;font-size:11px;margin-top:2px;">Terdampak: ${escapeHtml(kapal.nama_kapal)}</div>
              </div>`,
            )
            .addTo(weather);

          const badgeIcon = L.divIcon({
            className: "",
            html: `<div style="white-space:nowrap;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,0.95);border:1px solid ${color};color:${color};font-family:'Inter',sans-serif;font-size:10px;font-weight:600;box-shadow:0 1px 3px rgba(15,23,42,0.18);">${escapeHtml(
              areaLabel,
            )} ${wave.toFixed(1)} m</div>`,
            iconAnchor: [52, -16],
          });
          L.marker(center, { icon: badgeIcon, interactive: false }).addTo(
            weather,
          );
        });
    }

    // AIS Vessel routes & directional ship markers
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
            weight: isSelected ? 3.2 : 2,
            opacity: isSelected ? 0.95 : 0.72,
          }).addTo(routes);
        }

        if (pos && dest && kapal.status_pelayaran !== "Bersandar") {
          L.polyline([pos, dest], {
            color,
            weight: isSelected ? 2.6 : 1.7,
            opacity: isSelected ? 0.9 : 0.55,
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
                ? `<span class="vessel-ping-ring" style="position:absolute;inset:2px;border-radius:9999px;border:2px solid ${color};background:${color}22;"></span>`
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
          setPanelDismissed(false);
          onSelectVessel?.(kapal.id);
        });
        marker.bindTooltip(
          `${kapal.nama_kapal} · ${kapal.status_pelayaran}`,
          {
            direction: "top",
            offset: [0, -14],
            className: "maritime-port-tooltip",
          },
        );
        marker.bindPopup(
          `<div style="font-family:'Inter',sans-serif;font-size:12px;line-height:1.45;min-width:190px;">
            <div style="font-weight:600;color:#0f172a;">${escapeHtml(kapal.nama_kapal)}</div>
            <div style="color:#475569;font-size:11px;">${escapeHtml(
              kapal.koridor_trayek || kapal.kode_kapal,
            )} · ${escapeHtml(kapal.kawasan || "")}</div>
            <div style="margin-top:6px;color:#334155;">
              <div><strong>Rute:</strong> ${escapeHtml(kapal.rute_asal)} &rarr; ${escapeHtml(kapal.rute_tujuan)}</div>
              <div><strong>Status:</strong> <span style="color:${color};font-weight:600;">${escapeHtml(kapal.status_pelayaran)}</span></div>
              <div><strong>Gelombang:</strong> ${Number(kapal.tinggi_gelombang_m).toFixed(1)} m · ${Number(kapal.kecepatan_knot ?? 0).toFixed(1)} kn</div>
              <div><strong>ETA:</strong> ${escapeHtml(formatDate(kapal.eta_tiba))}</div>
            </div>
          </div>`,
        );
      });
    }
  }, [kapals, kawasan, layerMode, onSelectVessel, selectedVessel]);

  // Smoothly pan/zoom to a selected vessel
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
    setPanelDismissed(false);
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
    <div className="nc-card overflow-hidden flex flex-col">
      <div className="nc-card-header px-4 py-3.5 flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-primary-50 text-primary-700 border border-primary-200/70 inline-flex items-center justify-center shrink-0">
            <AnchorIcon className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Peta Sebaran Armada &amp; Cuaca ({activeViewport.label})
              </h2>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200 tabular-nums">
                {kapals.length} kapal
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Peta interaktif Leaflet mencakup koridor Barat, Tengah, dan Timur Indonesia.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <LayersIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={basemap}
              onChange={(e) => setBasemap(e.target.value)}
              aria-label="Pilih gaya peta"
              className="nc-select pl-7 pr-2.5 py-1.5 text-xs text-slate-700"
            >
              {Object.entries(BASEMAPS).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex bg-slate-200/70 p-0.5 rounded-lg border border-slate-200 text-xs">
            {[
              { id: "all", label: "Semua" },
              { id: "ais", label: "Jalur" },
              { id: "weather", label: "Cuaca" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLayerMode(tab.id)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  layerMode === tab.id
                    ? "bg-white text-slate-900 shadow-xs"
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
            className="nc-btn-secondary px-2.5 py-1.5 text-xs"
          >
            <RefreshIcon className="w-3.5 h-3.5" />
            Reset tampilan
          </button>
        </div>
      </div>

      <div className="relative h-[440px] sm:h-[490px] w-full bg-slate-200">
        <div ref={mapContainerRef} className="h-full w-full z-0" />

        {/* Compact legible legend */}
        <div className="hidden sm:flex absolute top-3 right-3 z-[400] items-center gap-3 px-3 py-1.5 rounded-lg bg-white/95 border border-slate-200 shadow-sm text-xs text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
            Berlayar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
            Tertunda
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
            Bersandar
          </span>
          <span className="inline-flex items-center gap-1.5 border-l border-slate-200 pl-2.5">
            <span className="w-2 h-2 rounded-full bg-[#0c4a6e]" />
            Hub
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-600" />
            3T
          </span>
        </div>

        {/* Selected vessel overlay panel */}
        {selectedVessel && !panelDismissed && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[348px] z-[400] rounded-xl bg-white/95 border border-slate-200 shadow-lg text-slate-900 p-4 text-xs">
            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200">
              <div>
                <div className="font-semibold text-sm text-slate-900 leading-tight">
                  {selectedVessel.nama_kapal}
                </div>
                <div className="text-slate-500 mt-0.5 tabular-nums">
                  {selectedVessel.koridor_trayek || selectedVessel.kode_kapal} ·{" "}
                  {selectedVessel.kawasan}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPanelDismissed(true)}
                aria-label="Tutup panel kapal"
                className="px-1.5 py-0.5 rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 py-2.5">
              <div>
                <div className="text-slate-500">Koordinat</div>
                <div className="text-slate-900 tabular-nums mt-0.5">
                  {formatCoord(selectedVessel.latitude, selectedVessel.longitude)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Estimasi tiba</div>
                <div className="text-slate-900 tabular-nums mt-0.5">
                  {formatDate(selectedVessel.eta_tiba)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Rute</div>
                <div className="text-slate-900 mt-0.5 leading-snug">
                  {selectedVessel.rute_asal}
                  {selectedVessel.pelabuhan_transit
                    ? ` - ${selectedVessel.pelabuhan_transit}`
                    : ""}{" "}
                  - {selectedVessel.rute_tujuan}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Gelombang &amp; laju</div>
                <div
                  className={`tabular-nums mt-0.5 font-medium ${
                    Number(selectedVessel.tinggi_gelombang_m) >= 2.5
                      ? "text-red-700"
                      : "text-emerald-700"
                  }`}
                >
                  {Number(selectedVessel.tinggi_gelombang_m).toFixed(1)} m ·{" "}
                  {Number(selectedVessel.kecepatan_knot ?? 0).toFixed(1)} kn
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-500">
                  Muatan ({Number(selectedVessel.kapasitas_ton).toLocaleString("id-ID")} ton)
                </div>
                <div className="text-slate-800 mt-0.5 truncate">
                  {selectedVessel.muatan_utama}
                </div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between gap-3">
              <div className="flex-1">
                <div className="flex justify-between text-slate-500 mb-1 tabular-nums">
                  <span>{selectedVessel.status_pelayaran}</span>
                  <span>{selectedVessel.persentase_progres}%</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-2 rounded-full transition-[width] duration-300"
                    style={{
                      width: `${selectedVessel.persentase_progres}%`,
                      background: getVesselColor(selectedVessel.status_pelayaran),
                    }}
                  />
                </div>
              </div>
              {canEditLogistik && (
                <Link
                  to={`/armada/${selectedVessel.id}/edit`}
                  className="nc-btn-primary px-2.5 py-1.5 text-xs shrink-0"
                >
                  <EditIcon className="w-3 h-3" />
                  Ubah
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Quick vessel switcher chips */}
      <div className="px-4 py-3 bg-slate-50/90 border-t border-slate-200 flex flex-wrap gap-1.5">
        {kapals.length === 0 ? (
          <span className="text-xs text-slate-500">
            Tidak ada armada aktif di wilayah ini.
          </span>
        ) : (
          kapals.map((kapal) => {
            const isSelected =
              selectedVessel && Number(kapal.id) === Number(selectedVessel.id);
            return (
              <button
                key={kapal.id}
                type="button"
                onClick={() => {
                  setPanelDismissed(false);
                  onSelectVessel?.(kapal.id);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#0c4a6e] text-white border-[#0c4a6e]"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ background: getVesselColor(kapal.status_pelayaran) }}
                />
                <span>{kapal.nama_kapal}</span>
                <span
                  className={`tabular-nums ${
                    isSelected ? "text-sky-200" : "text-slate-500"
                  }`}
                >
                  {kapal.persentase_progres}%
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
