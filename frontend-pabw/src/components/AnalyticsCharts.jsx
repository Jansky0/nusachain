import { formatRupiah } from "../utils/format";

function formatAxisTick(value) {
  if (value === 0) return "Rp 0";
  const thousands = value / 1000;
  const formatted = Number.isInteger(thousands)
    ? String(thousands)
    : thousands.toFixed(1).replace(".", ",");
  return `Rp ${formatted}rb`;
}

export function StatusDonutCard({
  title,
  subtitle,
  totalLabel = "item",
  segments = [],
}) {
  const total = segments.reduce((sum, seg) => sum + Number(seg.value || 0), 0);
  const radius = 46;
  const circumference = 2 * Math.PI * radius;

  const computedSegments = [];
  let runningOffset = 0;
  for (const seg of segments) {
    const val = Number(seg.value || 0);
    const ratio = total > 0 ? val / total : 0;
    const length = ratio * circumference;
    computedSegments.push({
      ...seg,
      val,
      ratio,
      length,
      offset: runningOffset,
    });
    runningOffset += length;
  }

  return (
    <section className="nc-card overflow-hidden">
      <div className="nc-card-header px-5 py-3.5">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {subtitle && (
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        )}
      </div>

      <div className="p-5 flex items-center gap-6">
        <div className="relative w-[124px] h-[124px] shrink-0">
          <svg
            viewBox="0 0 120 120"
            className="w-full h-full -rotate-90"
            aria-label={title}
            role="img"
          >
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="#eef2f6"
              strokeWidth="14"
            />
            {total > 0 &&
              computedSegments.map((seg) =>
                seg.val > 0 ? (
                  <circle
                    key={seg.label}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="14"
                    strokeDasharray={`${seg.length} ${circumference}`}
                    strokeDashoffset={-seg.offset}
                    className="transition-[stroke-dasharray,stroke-dashoffset] duration-300"
                  />
                ) : null,
              )}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="font-display text-2xl font-bold text-slate-950 tabular-nums leading-none">
              {total}
            </span>
            <span className="text-[11px] text-slate-500 mt-1">{totalLabel}</span>
          </div>
        </div>

        <ul className="flex-1 min-w-0 space-y-2.5 text-xs">
          {computedSegments.map((seg) => {
            const pct = Math.round(seg.ratio * 100);
            return (
              <li
                key={seg.label}
                className="flex items-center justify-between gap-3"
              >
                <span className="inline-flex items-center gap-2 min-w-0 text-slate-700">
                  <span
                    className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate font-medium">{seg.label}</span>
                </span>
                <span className="tabular-nums shrink-0 text-right">
                  <span className="font-semibold text-slate-900">{seg.val}</span>
                  <span className="text-slate-400 ml-1.5 inline-block w-8">
                    {pct}%
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function PriceHetAxisChart({ items = [] }) {
  const maxValue = items.reduce(
    (max, item) =>
      Math.max(max, Number(item.harga_pasar || 0), Number(item.het_resmi || 0)),
    0,
  );
  const maxScale = Math.max(20000, Math.ceil(maxValue / 5000) * 5000);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(t * maxScale));

  return (
    <section className="nc-card overflow-hidden">
      <div className="nc-card-header px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Perbandingan Harga Pasar vs HET Resmi Bapanas
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Skala harga per satuan dengan selisih tertinggi di kawasan terpilih.
          </p>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#dc2626]" />
            Harga Pasar (&gt;HET)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#94a3b8]" />
            HET Resmi
          </span>
        </div>
      </div>

      <div className="p-5">
        {items.length === 0 ? (
          <div className="py-10 text-sm text-slate-500 text-center">
            Belum ada data harga komoditas di kawasan ini.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative space-y-4 pb-1">
              {/* Vertical dashed gridlines spanning plot height */}
              <div
                className="pointer-events-none absolute inset-0 grid grid-cols-4"
                aria-hidden="true"
              >
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className={`border-l border-dashed border-slate-300 ${
                      i === 3 ? "border-r border-dashed border-slate-300" : ""
                    }`}
                  />
                ))}
              </div>

              {items.map((item) => {
                const marketVal = Number(item.harga_pasar || 0);
                const hetVal = Number(item.het_resmi || 0);
                const marketPct = Math.min(100, (marketVal / maxScale) * 100);
                const hetPct = Math.min(100, (hetVal / maxScale) * 100);
                const disp = Number(item.persen_disparitas ?? 0);
                const marketColor =
                  disp >= 20
                    ? "#dc2626"
                    : disp > 5
                      ? "#d97706"
                      : "#0f4c81";

                return (
                  <div key={item.id} className="relative z-10 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900">
                          {item.nama_komoditas}
                        </span>
                        <span className="text-slate-500 ml-1.5">
                          {item.wilayah} · {item.zona_het}
                        </span>
                      </div>
                      <div className="tabular-nums shrink-0">
                        <span className="font-semibold text-slate-900">
                          {formatRupiah(marketVal)}
                        </span>
                        <span className="text-slate-500 ml-1.5">
                          / HET {formatRupiah(hetVal)}
                        </span>
                        <span
                          className={`ml-2 font-semibold ${
                            disp >= 20
                              ? "text-red-700"
                              : disp > 5
                                ? "text-amber-700"
                                : "text-slate-600"
                          }`}
                        >
                          {disp > 0 ? `+${disp.toFixed(1)}%` : "Sesuai"}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="h-3 w-full rounded-r-sm overflow-hidden flex items-center">
                        <div
                          className="h-3 rounded-r-[3px] transition-[width] duration-300"
                          style={{
                            width: `${marketPct}%`,
                            backgroundColor: marketColor,
                          }}
                          title={`Harga Pasar: ${formatRupiah(marketVal)}`}
                        />
                      </div>
                      <div className="h-2 w-full rounded-r-sm overflow-hidden flex items-center">
                        <div
                          className="h-2 rounded-r-[3px] bg-slate-400/90 transition-[width] duration-300"
                          style={{ width: `${hetPct}%` }}
                          title={`HET Resmi: ${formatRupiah(hetVal)}`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* X-Axis Rupiah Tick Labels */}
            <div className="flex justify-between pt-2 border-t border-slate-200 text-[11px] text-slate-500 tabular-nums">
              {ticks.map((tick) => (
                <span key={tick}>{formatAxisTick(tick)}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
