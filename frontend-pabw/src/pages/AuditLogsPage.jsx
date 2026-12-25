import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { SearchIcon } from "../components/Icons";
import { formatDate } from "../utils/format";

function maskIp(ip) {
  if (!ip) return "-";
  if (ip.includes(".")) {
    const parts = ip.split(".");
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.***`;
    }
  }
  return ip.slice(0, 12) + "***";
}

function summarizeMetadata(meta) {
  if (!meta || typeof meta !== "object") return "-";
  const hiddenKeys = ["password", "token", "access_token", "authorization", "secret"];
  const entries = Object.entries(meta)
    .filter(([k]) => !hiddenKeys.includes(k.toLowerCase()))
    .slice(0, 5)
    .map(([k, v]) => `${k}: ${String(v)}`);
  return entries.length > 0 ? entries.join(" · ") : "-";
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [actionFilter, setActionFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchLogs() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (actionFilter.trim()) params.set("action", actionFilter.trim());
        params.set("page", String(page));
        params.set("per_page", "25");
        const res = await apiRequest(`/audit-logs?${params.toString()}`);
        if (!active) return;
        setLogs(Array.isArray(res?.data) ? res.data : []);
        setMeta({
          current_page: res?.current_page || 1,
          last_page: res?.last_page || 1,
          total: res?.total || 0,
        });
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchLogs();
    return () => {
      active = false;
    };
  }, [actionFilter, page]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 tracking-tight">
            Audit Log Sistem
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Catatan aktivitas keamanan, perubahan status, stok, dan pengelolaan akun (password &amp; token tidak dicatat).
          </p>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          Total: {meta.total} aktivitas
        </span>
      </div>

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
          {error}
        </div>
      )}

      <section className="nc-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#e5e9ef] flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Filter aksi (mis. auth., aduan., stok.)..."
              className="nc-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="nc-btn-subtle disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <span>
              Hal {meta.current_page} / {meta.last_page}
            </span>
            <button
              type="button"
              disabled={page >= meta.last_page}
              onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
              className="nc-btn-subtle disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/80 text-[11px] font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Waktu</th>
                <th className="px-4 py-2.5">Aksi</th>
                <th className="px-4 py-2.5">Petugas</th>
                <th className="px-4 py-2.5">Objek &amp; Wilayah</th>
                <th className="px-4 py-2.5">IP (Disamarkan)</th>
                <th className="px-4 py-2.5">Detail Aman</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Memuat audit log...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Belum ada catatan aktivitas yang sesuai filter.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600 tabular-nums">
                      {formatDate(log.created_at, "long")}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap font-medium text-slate-900">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="text-slate-800">{log.user?.name || "Publik / Sistem"}</div>
                      <div className="text-[11px] text-slate-400">{log.user?.role || "-"}</div>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                      {log.subject_type ? `${log.subject_type} #${log.subject_id ?? "-"}` : "-"}
                      {log.kawasan ? ` · ${log.kawasan}` : ""}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-500 tabular-nums">
                      {maskIp(log.ip_address)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 max-w-xs truncate" title={summarizeMetadata(log.metadata)}>
                      {summarizeMetadata(log.metadata)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
