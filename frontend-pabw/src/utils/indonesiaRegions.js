export const KAWASAN_OPTIONS = [
  { value: "", label: "Seluruh Indonesia" },
  { value: "Kawasan Barat", label: "Kawasan Barat (Sumatera & Kepri)" },
  { value: "Kawasan Tengah", label: "Kawasan Tengah (Kalimantan, Sulawesi & NTT)" },
  { value: "Kawasan Timur", label: "Kawasan Timur (Maluku & Papua)" },
];

export const KAWASAN_VALUES = [
  "Kawasan Barat",
  "Kawasan Tengah",
  "Kawasan Timur",
];

export const ZONA_HET_OPTIONS = [
  {
    value: "Zona 1",
    label: "Zona 1 (Jawa, Bali, NTB, Sulawesi)",
    berasRef: 12500,
    skDefault: "Perbadan Pangan No. 5/2024 (Zona 1)",
  },
  {
    value: "Zona 2",
    label: "Zona 2 (Sumatera, Kepri, Kalimantan, NTT)",
    berasRef: 13100,
    skDefault: "Perbadan Pangan No. 5/2024 (Zona 2)",
  },
  {
    value: "Zona 3",
    label: "Zona 3 (Maluku & Papua)",
    berasRef: 13500,
    skDefault: "Perbadan Pangan No. 5/2024 (Zona 3)",
  },
];

export const WILAYAH_KERJA_OPTIONS = [
  "Nasional (Pusat)",
  "Kawasan Barat",
  "Kawasan Tengah",
  "Kawasan Timur",
];

export function defaultKawasanFromUser(user) {
  const wk = user?.wilayah_kerja || "";
  if (KAWASAN_VALUES.includes(wk)) {
    return wk;
  }
  return "";
}

export function zonaBadgeStyle(zona) {
  if (zona === "Zona 3") {
    return "bg-red-50 text-red-700 border-red-200";
  }
  if (zona === "Zona 2") {
    return "bg-amber-50 text-amber-800 border-amber-200";
  }
  return "bg-sky-50 text-sky-700 border-sky-200";
}

export const REGION_VIEWPORTS = {
  "": {
    label: "Seluruh Indonesia",
    bounds: [
      [-11.2, 94.8],
      [6.2, 141.2],
    ],
    maxZoom: 5,
  },
  "Kawasan Barat": {
    label: "Kawasan Barat",
    bounds: [
      [-6.8, 95.0],
      [5.8, 110.0],
    ],
    maxZoom: 6,
  },
  "Kawasan Tengah": {
    label: "Kawasan Tengah",
    bounds: [
      [-11.0, 112.0],
      [4.5, 126.5],
    ],
    maxZoom: 6,
  },
  "Kawasan Timur": {
    label: "Kawasan Timur",
    bounds: [
      [-9.5, 125.5],
      [2.8, 141.2],
    ],
    maxZoom: 6,
  },
};

export const INDONESIA_PORTS = {
  // Kawasan Barat
  "Sabang (Aceh)": { coords: [5.894, 95.321], kawasan: "Kawasan Barat", role: "Pelabuhan 3T" },
  "Belawan (Medan)": { coords: [3.788, 98.693], kawasan: "Kawasan Barat", role: "Hub Utama" },
  "Teluk Bayur (Padang)": { coords: [-0.996, 100.371], kawasan: "Kawasan Barat", role: "Hub Utama" },
  "Tuapejat (Mentawai)": { coords: [-2.025, 99.591], kawasan: "Kawasan Barat", role: "Pelabuhan 3T" },
  "Tanjung Priok (Jakarta)": { coords: [-6.102, 106.883], kawasan: "Kawasan Barat", role: "Hub Utama" },
  "Kijang (Bintan)": { coords: [0.858, 104.614], kawasan: "Kawasan Barat", role: "Hub Utama" },
  "Ranai (Natuna)": { coords: [3.946, 108.387], kawasan: "Kawasan Barat", role: "Pelabuhan 3T" },
  "Pontianak (Kalbar)": { coords: [-0.022, 109.337], kawasan: "Kawasan Barat", role: "Hub Utama" },

  // Kawasan Tengah
  "Tanjung Perak (Surabaya)": { coords: [-7.199, 112.734], kawasan: "Kawasan Tengah", role: "Hub Utama" },
  "Makassar (Sulawesi Selatan)": { coords: [-5.118, 119.406], kawasan: "Kawasan Tengah", role: "Hub Utama" },
  "Bitung (Sulawesi Utara)": { coords: [1.441, 125.197], kawasan: "Kawasan Tengah", role: "Hub Utama" },
  "Tahuna (Kep. Sangihe)": { coords: [3.611, 125.487], kawasan: "Kawasan Tengah", role: "Pelabuhan 3T" },
  "Labuan Bajo": { coords: [-8.496, 119.888], kawasan: "Kawasan Tengah", role: "Pelabuhan 3T" },
  "Waingapu (Sumba Timur)": { coords: [-9.647, 120.264], kawasan: "Kawasan Tengah", role: "Pelabuhan 3T" },
  "Tenau (Kupang)": { coords: [-10.193, 123.532], kawasan: "Kawasan Tengah", role: "Hub Utama" },
  "Wini (TTU)": { coords: [-9.18, 124.492], kawasan: "Kawasan Tengah", role: "Pelabuhan 3T" },
  "Kalabahi (Alor)": { coords: [-8.221, 124.539], kawasan: "Kawasan Tengah", role: "Pelabuhan 3T" },
  "Ba'a (Rote Ndao)": { coords: [-10.728, 123.041], kawasan: "Kawasan Tengah", role: "Pelabuhan 3T" },
  "Larantuka (Flores Timur)": { coords: [-8.344, 122.981], kawasan: "Kawasan Tengah", role: "Pelabuhan 3T" },

  // Kawasan Timur
  "Ambon (Maluku)": { coords: [-3.695, 128.181], kawasan: "Kawasan Timur", role: "Hub Utama" },
  "Tual (Maluku)": { coords: [-5.637, 132.752], kawasan: "Kawasan Timur", role: "Pelabuhan 3T" },
  "Saumlaki (Kep. Tanimbar)": { coords: [-7.981, 131.298], kawasan: "Kawasan Timur", role: "Pelabuhan 3T" },
  "Morotai (Maluku Utara)": { coords: [2.054, 128.294], kawasan: "Kawasan Timur", role: "Pelabuhan 3T" },
  "Sorong (Papua Barat Daya)": { coords: [-0.883, 131.251], kawasan: "Kawasan Timur", role: "Hub Utama" },
  "Manokwari (Papua Barat)": { coords: [-0.862, 134.063], kawasan: "Kawasan Timur", role: "Hub Utama" },
  "Biak (Papua)": { coords: [-1.186, 136.082], kawasan: "Kawasan Timur", role: "Pelabuhan 3T" },
  "Jayapura (Papua)": { coords: [-2.536, 140.718], kawasan: "Kawasan Timur", role: "Hub Utama" },
  "Merauke (Papua Selatan)": { coords: [-8.493, 140.401], kawasan: "Kawasan Timur", role: "Pelabuhan 3T" },
};

export const PORT_NAMES = Object.keys(INDONESIA_PORTS);

export function resolvePortCoords(name) {
  if (!name) return null;
  if (INDONESIA_PORTS[name]) return INDONESIA_PORTS[name].coords;
  const lower = String(name).toLowerCase();
  const matched = Object.entries(INDONESIA_PORTS).find(([portName]) =>
    portName.toLowerCase().includes(lower) || lower.includes(portName.split(" (")[0].toLowerCase()),
  );
  return matched ? matched[1].coords : null;
}
