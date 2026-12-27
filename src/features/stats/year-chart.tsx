"use client";

import { useState } from "react";
import { MEDIUMS, type Medium } from "@/domain/media";
import type { Period } from "@/services/stats";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ROWS: Record<Medium, { one: string; many: string; bar: string }> = {
  film: { one: "movie", many: "movies", bar: "bg-film" },
  television: { one: "TV episode", many: "TV episodes", bar: "bg-television" },
  anime: { one: "anime episode", many: "anime episodes", bar: "bg-anime" },
  manga: { one: "manga chapter", many: "manga chapters", bar: "bg-manga" },
};

/**
 * One row per type, each on its own scale. A film and a chapter aren't the same
 * amount of time, so stacking them on one axis would only be noise.
 */
export function YearChart({ year, months }: { year: string; months: Period[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const byMonth = MONTHS.map((_, i) => months.find((m) => m.key === `${year}-${String(i + 1).padStart(2, "0")}`)?.units);
  const rows = MEDIUMS.map((medium) => {
    const values = byMonth.map((units) => units?.[medium] ?? 0);
    return { medium, values, max: Math.max(1, ...values), total: values.reduce((a, b) => a + b, 0) };
  });

  return (
    <figure>
      <div className="flex flex-col gap-7" onPointerLeave={() => setHover(null)}>
        {rows.map(({ medium, values, max, total }) => {
          const shown = hover === null ? total : values[hover]!;
          const { one, many, bar } = ROWS[medium];
          return (
            <div key={medium} className="grid items-end gap-x-6 gap-y-2 sm:grid-cols-[9.5rem_1fr]">
              <p className="flex items-baseline gap-2.5 sm:block">
                <span className="title-face text-4xl sm:block">{shown.toLocaleString("en")}</span>
                <span className="text-sm text-muted">
                  <span className={`mr-1.5 inline-block size-2 rounded-full ${bar}`} aria-hidden />
                  {shown === 1 ? one : many}
                </span>
              </p>
              <div className="grid h-20 grid-cols-12 border-b border-line" aria-hidden>
                {values.map((value, index) => (
                  <div
                    key={index}
                    onPointerEnter={() => setHover(index)}
                    className="flex h-full items-end justify-center transition-opacity"
                    style={{ opacity: hover === null || hover === index ? 1 : 0.35 }}
                  >
                    {value > 0 && (
                      <div className={`w-full max-w-6 rounded-t ${bar}`} style={{ height: `max(3px, ${(value / max) * 100}%)`, marginInline: 1 }} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        <div className="grid gap-x-6 sm:grid-cols-[9.5rem_1fr]">
          <p className="hidden text-sm text-faint sm:block">{hover === null ? `All of ${year}` : `${MONTHS[hover]} ${year}`}</p>
          <div className="grid grid-cols-12 text-center text-xs text-faint" aria-hidden>
            {MONTHS.map((month, index) => (
              <span key={month} className={hover === index ? "text-ink" : undefined}>
                <span className="sm:hidden">{month[0]}</span>
                <span className="hidden sm:inline">{month}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-sm text-faint">Each row has its own scale. Rewatches count, and an anime film counts as one episode.</figcaption>
      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer text-muted hover:text-ink">Show as a table</summary>
        <table className="mt-3 w-full max-w-xl tabular-nums">
          <thead className="text-left text-faint">
            <tr>
              <th className="py-1 font-normal">Month</th>
              {MEDIUMS.map((m) => (
                <th key={m} className="py-1 text-right font-normal">{ROWS[m].many}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MONTHS.map((month, i) => (
              <tr key={month} className="border-t border-line/50">
                <th className="py-1 text-left font-normal">{month}</th>
                {rows.map((row) => (
                  <td key={row.medium} className="py-1 text-right">{row.values[i]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
