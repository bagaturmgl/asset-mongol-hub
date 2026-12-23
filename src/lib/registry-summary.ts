import { CONTROLLER_TYPES, allSignals, ioSummary, pct, type Controller } from "@/lib/controllers";
import { ageOf } from "@/lib/dashboard";
import type { Equipment } from "@/lib/equipment";
import { CD109_RENEW_MBQ, cdActivityNow, wear as rslWear, type RslItem } from "@/lib/rsl";
import { isRecorder, spareChannels, type CamItem } from "@/lib/cam";
import { isDigital, isFixed, type RcgItem } from "@/lib/rcg";
import type { GtrItem, GtrMachine, GtrWialon } from "@/lib/gtr";
import { oldAtLeast, type FasModel, type FasObject, type FasObjectItem } from "@/lib/fas";
import { osExpired, type SrvItem } from "@/lib/srv";

/**
 * Хянах самбарын "Эрхлэгчдийн бүртгэл" картууд. Тооцоо нь бүртгэл бүрийн
 * хуудасны дээд хэсгийн үзүүлэлттэй ижил байх ёстой — тэндээ өөрчилбөл энд ч засна.
 */
export type SummaryLine = { label: string; value: string; tone?: "warn" | "bad" | undefined };
export type RegistrySummary = { total: number; totalLabel: string; lines: SummaryLine[] };

const n = (v: number) => v.toLocaleString("mn-MN");
const pctText = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);
const warnIf = (count: number, tone: "warn" | "bad" = "warn") => (count > 0 ? tone : undefined);

/** Тоог их нь эхэнд: "ASU 1 650 · MNU 120" */
function countBy<T>(rows: T[], key: (r: T) => string | null | undefined): string {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = key(r) || "—";
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return (
    [...m.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([k, c]) => `${k} ${n(c)}`)
      .join(" · ") || "—"
  );
}

/** ХХХА: нийтэд нээлттэй статистикаас (dashboard_equipment_stats) */
export function summarizeEquipment(
  items: Pick<Equipment, "unit" | "year">[],
  currentYear = new Date().getFullYear(),
): RegistrySummary {
  const ages = items.map((i) => ageOf(i.year, currentYear)).filter((a): a is number => a !== null);
  const avg = ages.length ? ages.reduce((s, a) => s + a, 0) / ages.length : null;
  const over20 = ages.filter((a) => a > 20).length;
  return {
    total: items.length,
    totalLabel: "тоног төхөөрөмж",
    lines: [
      { label: "Эрхлэгчээр", value: countBy(items, (i) => i.unit) },
      { label: "Дундаж нас", value: avg === null ? "—" : `${avg.toFixed(1)} жил` },
      { label: "20-оос дээш жил", value: n(over20), tone: warnIf(over20) },
    ],
  };
}

export function summarizeControllers(rows: Controller[]): RegistrySummary {
  const withCh = rows.filter((r) => ioSummary(r).channels !== null);
  const totalCh = withCh.reduce((s, r) => s + (ioSummary(r).channels ?? 0), 0);
  const spare = withCh.reduce((s, r) => s + (ioSummary(r).spare ?? 0), 0);
  return {
    total: rows.length,
    totalLabel: "контроллер",
    lines: [
      {
        label: "Төрлөөр",
        value: CONTROLLER_TYPES.map(
          (t) => `${t} ${n(rows.filter((r) => r.ctype === t).length)}`,
        ).join(" · "),
      },
      { label: "Нийт сигнал", value: n(rows.reduce((s, r) => s + allSignals(r), 0)) },
      {
        label: "Нөөц суваг",
        value: withCh.length
          ? `${n(spare)} · ${pctText(pct(spare, totalCh))}`
          : "модулийн мэдээлэлгүй",
      },
    ],
  };
}

export function summarizeRsl(items: RslItem[]): RegistrySummary {
  const analyzers = items.filter((i) => i.category === "analyzer");
  const lab = items.filter((i) => i.category === "lab").length;
  const dadas = items.filter((i) => i.category === "dadas").length;
  const expired = items.filter(
    (i) => (i.category === "analyzer" || i.category === "lab") && (rslWear(i) ?? 0) >= 1,
  ).length;
  const renew = items.filter(
    (i) => i.category === "source" && (cdActivityNow(i) ?? Infinity) < CD109_RENEW_MBQ,
  ).length;
  return {
    total: analyzers.length,
    totalLabel: "шингэн дээжний анализатор",
    lines: [
      { label: "Лаборатори · ДАДАС", value: `${n(lab)} · ${n(dadas)}` },
      { label: "Ашиглалтын хугацаа хэтэрсэн", value: n(expired), tone: warnIf(expired, "bad") },
      { label: "Cd-109 шинэчлэх", value: n(renew), tone: warnIf(renew) },
    ],
  };
}

export function summarizeCam(items: CamItem[]): RegistrySummary {
  const recorders = items.filter((i) => isRecorder(i.kind));
  const cameras = items.reduce((s, i) => s + (i.cameras ?? 0), 0);
  const capacity = recorders.reduce((s, i) => s + (i.channels ?? 0), 0);
  const spare = recorders.reduce((s, i) => s + Math.max(0, spareChannels(i) ?? 0), 0);
  const dss = items.filter((i) => i.network === "DSS").reduce((s, i) => s + (i.cameras ?? 0), 0);
  return {
    total: cameras,
    totalLabel: "холбогдсон камер",
    lines: [
      { label: "Бичигч (NVR, IVSS)", value: n(recorders.length) },
      { label: "Сул суваг", value: `${n(spare)} / ${n(capacity)}` },
      { label: "DSS-д холбогдсон", value: pctText(cameras ? dss / cameras : null) },
    ],
  };
}

export function summarizeRcg(items: RcgItem[]): RegistrySummary {
  const radios = items.filter((i) => !isFixed(i.kind));
  const digital = radios.filter((i) => isDigital(i.system)).length;
  const fixed = items.filter((i) => isFixed(i.kind));
  return {
    total: radios.length,
    totalLabel: "гар, машины станц",
    lines: [
      {
        label: "Гар · машины",
        value: `${n(radios.filter((i) => i.kind === "PR").length)} · ${n(radios.filter((i) => i.kind === "MR").length)}`,
      },
      { label: "Тоон станц", value: pctText(radios.length ? digital / radios.length : null) },
      {
        label: "Суурин · дамжуулагч",
        value: `${n(fixed.filter((i) => i.kind === "BS").length)} · ${n(fixed.filter((i) => i.kind === "RP").length)}`,
      },
    ],
  };
}

export function summarizeGtr({
  items,
  machines,
  wialon,
}: {
  items: GtrItem[];
  machines: GtrMachine[];
  wialon: GtrWialon[];
}): RegistrySummary {
  const installed = items.filter((i) => i.machine_code);
  const equipped = new Set(installed.map((i) => i.machine_code));
  const bare = machines.filter((m) => !equipped.has(m.code)).length;
  return {
    total: installed.length,
    totalLabel: "Питрамын суурилагдсан тоноглол",
    lines: [
      { label: "Техник", value: n(machines.length) },
      { label: "Тоноглолгүй техник", value: n(bare), tone: warnIf(bare) },
      {
        label: "Wialon-д холбогдсон техник",
        value: n(wialon.reduce((s, r) => s + r.connected, 0)),
      },
    ],
  };
}

export function summarizeFas({
  models,
  objects,
  items,
}: {
  models: FasModel[];
  objects: FasObject[];
  items: FasObjectItem[];
}): RegistrySummary {
  const total = models.reduce((s, m) => s + m.quantity, 0);
  const det = models.filter((m) => m.category === "DET").reduce((s, m) => s + m.quantity, 0);
  const old = models.reduce((s, m) => s + oldAtLeast(m), 0);
  const allocated = items.reduce((s, i) => s + i.quantity, 0);
  return {
    total,
    totalLabel: "галын дохиоллын төхөөрөмж",
    lines: [
      {
        label: "Объект (багц)",
        value: `${n(objects.length)} · ${total ? Math.round((allocated / total) * 100) : 0}%`,
      },
      { label: "Мэдрэгч, дохиологч", value: n(det) },
      { label: "15-аас дээш жилтэй мэдрэгч", value: old ? `≥ ${n(old)}` : "—", tone: warnIf(old) },
    ],
  };
}

export function summarizeSrv(items: SrvItem[]): RegistrySummary {
  const count = (g: SrvItem["grp"]) => items.filter((i) => i.grp === g).length;
  const expired = items.filter((i) => osExpired(i.os)).length;
  return {
    total: items.length,
    totalLabel: "сервер, станц",
    lines: [
      { label: "Станц, HMI", value: n(count("station")) },
      { label: "Физик · виртуаль", value: `${n(count("server"))} · ${n(count("vm"))}` },
      { label: "ҮС-ийн дэмжлэг дууссан", value: n(expired), tone: warnIf(expired) },
    ],
  };
}
