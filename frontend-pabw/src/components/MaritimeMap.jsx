import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import { formatCoord, formatDate } from "../utils/format";

const PORTS = {
  "Tenau (Kupang)": [-10.193, 123.532],
  "Wini (TTU)": [-9.18, 124.492],
  "Kalabahi (Alor)": [-8.221, 124.539],
  "Ba'a (Rote Ndao)": [-10.728, 123.041],
  "Waingapu (Sumba Timur)": [-9.647, 120.264],
  "Larantuka (Flores Timur)": [-8.344, 122.981],
  "Tanjung Perak (Surabaya)": [-8.55, 118.95],
  "Labuan Bajo": [-8.496, 119.888],
};

const SELAT_PANTAR_CENTER = [-8.52, 124.2];

function getVesselColor(status) {
  if (status === "Tertunda Cuaca") return "#ef4444";
  if (status === "Bersandar") return "#10b981";
  return "#38bdf8";
}

function getVesselRouteCoords(kapal) {
  const origin = PORTS[kapal.rute_asal];
  const transit = kapal.pelabuhan_transit ? PORTS[kapal.pelabuhan_transit] : null;
  const dest = PORTS[kapal.rute_tujuan];
  const pos =
    kapal.latitude != null && kapal.longitude != null
      ? [Number(kapal.latitude), Number(kapal.longitude)]
      : null;

  return { origin, transit, dest, pos };
}

export default function MaritimeMap({
  kapals = [],
  selectedVesselId = null,
  onSelectVessel,
  maxGelombang = 0,
  canEditLogistik = false,
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef({
    ports: null,
    routes: null,
    vessels: null,
    weather: null,
  });

  const [layerMode, setLayerMode] = useState("all");

  const selectedVessel = useMemo(() => {
    if (!kapals.length) return null;
    if (selectedVesselId != null) {
      const found = kapals.find((k) => Number(k.id) === Number(selectedVesselId));
      if (found) return found;
    }
    return (
      kapals.find((k) => k.status_pelayaran === "Tertunda Cuaca") || kapals[0]
    );
  }, [kapals, selectedVesselId]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-9.22, 122.95],
      zoom: 7,
      minZoom: 5,
      maxZoom: 12,
      zoomControl: false,
    });

    L.control.zoom({ position: "topright" }).addTo(map);

    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      {
        attribution: "&copy; OpenStreetMap &copy; CARTO",
        subdomains: "abcd",
        maxZoom: 18,
      },
    ).addTo(map);

    layersRef.current = {
      ports: L.layerGroup().addTo(map),
      routes: L.layerGroup().addTo(map),
      weather: L.layerGroup().addTo(map),
      vessels: L.layerGroup().addTo(map),
    };

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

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

    Object.entries(PORTS).forEach(([portName, coords]) => {
      const isMainHub =
        portName === "Tenau (Kupang)" || portName === "Kalabahi (Alor)";
      const portIcon = L.divIcon({
        className: "",
        html: `<div style="width:${isMainHub ? 10 : 8}px;height:${
          isMainHub ? 10 : 8
        }px;border-radius:9999px;background:${
          isMainHub ? "#f59e0b" : "#38bdf8"
        };border:2px solid #0f172a;"></div>`,
        iconSize: [isMainHub ? 10 : 8, isMainHub ? 10 : 8],
        iconAnchor: [isMainHub ? 5 : 4, isMainHub ? 5 : 4],
      });

      L.marker(coords, { icon: portIcon })
        .bindTooltip(portName, {
          permanent: isMainHub,
          direction: portName.includes("Kalabahi") ? "right" : "left",
          offset: [portName.includes("Kalabahi") ? 8 : -8, 0],
          className: "maritime-port-tooltip",
        })
        .addTo(ports);
    });

    if (showWeather) {
      const isSevere = maxGelombang >= 2.5;
      const hazardColor = isSevere ? "#ef4444" : "#f59e0b";

      L.circle(SELAT_PANTAR_CENTER, {
        radius: 32000,
        color: hazardColor,
        weight: 1.5,
        dashArray: "6 6",
        fillColor: hazardColor,
        fillOpacity: isSevere ? 0.2 : 0.12,
      }).addTo(weather);

      const badgeIcon = L.divIcon({
        className: "",
        html: `<div style="white-space:nowrap;padding:2px 7px;border-radius:4px;background:rgba(15,23,42,0.92);border:1px solid ${hazardColor};color:#f1f5f9;font-family:'Inter',sans-serif;font-size:11px;font-weight:500;">Selat Pantar ${Number(
          maxGelombang || 2.7,
        ).toFixed(1)} m</div>`,
        iconAnchor: [58, -22],
      });
      L.marker(SELAT_PANTAR_CENTER, { icon: badgeIcon, interactive: false }).addTo(
        weather,
      );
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
            weight: isSelected ? 3 : 1.75,
            opacity: isSelected ? 0.95 : 0.55,
          }).addTo(routes);
        }

        if (pos && dest && kapal.status_pelayaran !== "Bersandar") {
          L.polyline([pos, dest], {
            color,
            weight: isSelected ? 2.5 : 1.5,
            opacity: isSelected ? 0.85 : 0.45,
            dashArray: "6 6",
          }).addTo(routes);
        }

        if (!pos) return;

        const heading = Number(kapal.haluan_derajat ?? 0);
        const isDelayed = kapal.status_pelayaran === "Tertunda Cuaca";

        const iconHtml = `
          <div style="position:relative;width:32px;height:32px;display:flex;align-items:center;justify-content:center;cursor:pointer;">
            ${
              isDelayed || isSelected
                ? `<span class="vessel-ping-ring" style="position:absolute;inset:3px;border-radius:9999px;border:1.5px solid ${color};background:${color}22;"></span>`
                : ""
            }
            <div style="position:relative;width:${isSelected ? 26 : 22}px;height:${
              isSelected ? 26 : 22
            }px;border-radius:9999px;background:#0f172a;border:2px solid ${color};display:flex;align-items:center;justify-content:center;">
              <svg viewBox="0 0 24 24" width="12" height="12" style="transform:rotate(${heading}deg);" fill="${color}">
                <path d="M12 2L19 21l-7-4-7 4L12 2z" />
              </svg>
            </div>
          </div>
        `;

        const vesselIcon = L.divIcon({
          className: "",
          html: iconHtml,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });

        const marker = L.marker(pos, { icon: vesselIcon }).addTo(vessels);
        marker.on("click", () => {
          onSelectVessel?.(kapal.id);
        });
        marker.bindTooltip(
          `${kapal.nama_kapal} (${Number(kapal.kecepatan_knot ?? 0).toFixed(1)} kn)`,
          {
            direction: "top",
            offset: [0, -14],
            className: "maritime-port-tooltip",
          },
        );
      });
    }
  }, [kapals, layerMode, maxGelombang, onSelectVessel, selectedVessel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedVessel) return;
    if (selectedVessel.latitude != null && selectedVessel.longitude != null) {
      map.panTo(
        [Number(selectedVessel.latitude), Number(selectedVessel.longitude)],
        { animate: true, duration: 0.4 },
      );
    }
  }, [selectedVessel]);

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Peta Jalur Kapal &amp; Cuaca Selat Pantar
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Klik penanda kapal untuk melihat detail posisi, kecepatan, dan muatan.
          </p>
        </div>

        <div className="inline-flex bg-slate-100 p-0.5 rounded-md border border-slate-200 text-xs">
          {[
            { id: "all", label: "Semua" },
            { id: "ais", label: "Jalur Kapal" },
            { id: "weather", label: "Cuaca" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setLayerMode(tab.id)}
              className={`px-2.5 py-1 rounded font-medium transition-colors cursor-pointer ${
                layerMode === tab.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative h-[420px] sm:h-[460px] w-full bg-[#0b1220]">
        <div ref={mapContainerRef} className="h-full w-full z-0" />

        <div className="hidden sm:flex absolute top-3 left-3 z-[400] items-center gap-3 px-2.5 py-1 rounded-md bg-slate-900/90 border border-slate-700 text-xs text-slate-200">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-sky-400" />
            Berlayar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500" />
            Tertunda
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Bersandar
          </span>
        </div>

        {selectedVessel && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[340px] z-[400] rounded-lg bg-slate-900/95 border border-slate-800 text-white p-3.5 text-xs">
            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-800">
              <div>
                <div className="font-semibold text-sm text-white leading-tight">
                  {selectedVessel.nama_kapal}
                </div>
                <div className="text-slate-400 mt-0.5 tabular-nums">
                  {selectedVessel.kode_kapal}
                  {selectedVessel.mmsi ? ` · MMSI ${selectedVessel.mmsi}` : ""}
                </div>
              </div>
              <span className="text-slate-200 font-medium tabular-nums shrink-0">
                {Number(selectedVessel.kecepatan_knot ?? 0).toFixed(1)} kn
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 py-2.5">
              <div>
                <div className="text-slate-400">Koordinat</div>
                <div className="text-slate-100 tabular-nums mt-0.5">
                  {formatCoord(selectedVessel.latitude, selectedVessel.longitude)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Estimasi tiba</div>
                <div className="text-slate-100 tabular-nums mt-0.5">
                  {formatDate(selectedVessel.eta_tiba)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Rute</div>
                <div className="text-slate-100 mt-0.5 leading-snug">
                  {selectedVessel.rute_asal}
                  {selectedVessel.pelabuhan_transit
                    ? ` - ${selectedVessel.pelabuhan_transit}`
                    : ""}{" "}
                  - {selectedVessel.rute_tujuan}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Gelombang</div>
                <div
                  className={`tabular-nums mt-0.5 font-medium ${
                    Number(selectedVessel.tinggi_gelombang_m) >= 2.5
                      ? "text-red-400"
                      : "text-emerald-400"
                  }`}
                >
                  {Number(selectedVessel.tinggi_gelombang_m).toFixed(1)} m (
                  {selectedVessel.status_pelayaran})
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-400">
                  Muatan ({Number(selectedVessel.kapasitas_ton).toLocaleString("id-ID")} ton)
                </div>
                <div className="text-slate-200 mt-0.5 truncate">
                  {selectedVessel.muatan_utama}
                </div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between gap-3">
              <div className="flex-1">
                <div className="flex justify-between text-slate-400 mb-1 tabular-nums">
                  <span>Progres</span>
                  <span>{selectedVessel.persentase_progres}%</span>
                </div>
                <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-1 rounded-full transition-all"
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
                  className="px-2.5 py-1 rounded-md bg-primary-600 hover:bg-primary-500 text-white font-medium shrink-0 transition-colors"
                >
                  Ubah
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap gap-1.5">
        {kapals.map((kapal) => {
          const isSelected =
            selectedVessel && Number(kapal.id) === Number(selectedVessel.id);
          return (
            <button
              key={kapal.id}
              type="button"
              onClick={() => onSelectVessel?.(kapal.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                isSelected
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: getVesselColor(kapal.status_pelayaran) }}
              />
              <span>{kapal.nama_kapal}</span>
              <span
                className={`tabular-nums ${
                  isSelected ? "text-slate-300" : "text-slate-500"
                }`}
              >
                {kapal.persentase_progres}%
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
