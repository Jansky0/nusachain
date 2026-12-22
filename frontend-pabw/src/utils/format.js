export function formatRupiah(value) {
  return `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
}

export function formatDate(dateString, monthFormat = "short") {
  if (!dateString) return "-";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return String(dateString);
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: monthFormat,
    year: "numeric",
  });
}

export function formatDateInput(dateString) {
  if (!dateString) return "";
  return String(dateString).slice(0, 10);
}

export function formatCoord(lat, lng) {
  if (lat == null || lng == null) return "-";
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (Number.isNaN(latNum) || Number.isNaN(lngNum)) return "-";
  const ns = latNum >= 0 ? "LU" : "LS";
  const ew = lngNum >= 0 ? "BT" : "BB";
  return `${Math.abs(latNum).toFixed(4)}° ${ns}, ${Math.abs(lngNum).toFixed(4)}° ${ew}`;
}

export function isImageFile(fileName) {
  return /\.(jpe?g|png|gif|webp)$/i.test(fileName || "");
}

export function kapalStatusBadge(status) {
  if (status === "Tertunda Cuaca") {
    return "bg-red-50 text-red-700 border-red-200";
  }
  if (status === "Bersandar") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  return "bg-sky-50 text-sky-700 border-sky-200";
}

export function kapalProgressBar(status) {
  if (status === "Tertunda Cuaca") return "bg-red-500";
  if (status === "Bersandar") return "bg-emerald-500";
  return "bg-primary-600";
}

export function stokStatusBadge(status) {
  if (status === "Kritis") {
    return "bg-red-50 text-red-700 border-red-200";
  }
  if (status === "Waspada") {
    return "bg-amber-50 text-amber-800 border-amber-200";
  }
  return "bg-emerald-50 text-emerald-700 border-emerald-200";
}

export function aduanStatusBadge(status) {
  if (status === "Ditindaklanjuti") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (status === "Terverifikasi") {
    return "bg-sky-50 text-sky-700 border-sky-200";
  }
  if (status === "Ditolak") {
    return "bg-slate-100 text-slate-600 border-slate-200";
  }
  return "bg-amber-50 text-amber-800 border-amber-200";
}

export function roleBadgeStyle(role) {
  if (role === "admin") {
    return "bg-slate-100 text-slate-800 border-slate-300";
  }
  if (role === "disperindag") {
    return "bg-sky-50 text-sky-700 border-sky-200";
  }
  return "bg-emerald-50 text-emerald-700 border-emerald-200";
}

export function roleLabel(role) {
  if (role === "admin") return "Admin";
  if (role === "disperindag") return "Disperindag";
  if (role === "logistik") return "Logistik";
  return role || "-";
}

export function getInitials(name) {
  if (!name) return "?";
  const cleaned = String(name)
    .replace(/^(drs\.?|dr\.?|ir\.?|ibu|bpk\.?|bapak|h\.?|hj\.?)\s+/i, "")
    .replace(/,\s*.*$/, "")
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function statusDotColor(status) {
  if (
    status === "Kritis" ||
    status === "Tertunda Cuaca" ||
    status === "Nonaktif"
  ) {
    return "bg-red-500";
  }
  if (status === "Waspada" || status === "Menunggu Verifikasi") {
    return "bg-amber-500";
  }
  if (
    status === "Aman" ||
    status === "Bersandar" ||
    status === "Ditindaklanjuti" ||
    status === "Aktif"
  ) {
    return "bg-emerald-500";
  }
  if (status === "Berlayar" || status === "Terverifikasi") {
    return "bg-sky-500";
  }
  return "bg-slate-400";
}
