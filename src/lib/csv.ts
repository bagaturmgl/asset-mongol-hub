/**
 * Бүртгэлүүдийн CSV экспорт. Excel кирилл үсгийг зөв уншихын тулд UTF-8 BOM-той,
 * талбар бүрийг давхар хашилтанд (ХХХА, DCS/PLC-ийн CSV-тэй ижил хэлбэр).
 */
export const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export function buildCsv(headers: string[], rows: unknown[][]) {
  return "﻿" + [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
}

/** Файлын нэр: <name>-YYYY-MM-DD.csv */
export function downloadCsv(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 0.873 → 87 (хувь, бүхэл) */
export const pct = (r: number | null | undefined) =>
  r === null || r === undefined ? "" : Math.round(r * 100);

export const isoDate = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");
