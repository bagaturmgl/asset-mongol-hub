import { buildCsv, pct } from "@/lib/csv";
import { STATUSES, statusLabel } from "@/lib/equipment";
import { ownerName } from "@/lib/owners";

/** RCG (радио холбоо) бүртгэлийн нэг бичлэг — public.rcg_equipment. */
export type RcgKind = "PR" | "MR" | "BS" | "RP";

export type RcgItem = {
  id: string;
  tag: string;
  kind: RcgKind;
  owner_code: string;
  /** Эзэмшигчийн дэд нэгж: OF → IFO, KSI, DTO, FSO, ZAH, DIS; ROR → BB */
  sub_unit: string | null;
  /** Хариуцагч (ажилтан, машин) */
  holder: string | null;
  /** Суурин станц, дамжуулагчийн байршил */
  location: string | null;
  manufacturer: string | null;
  model: string | null;
  /** Tetra, DMR + аналог, NXDN + аналог, Аналог */
  system: string | null;
  /** Тохируулсан горим: TMO, DMO, тоон DMR, аналог … */
  mode: string | null;
  serial: string | null;
  year: number | null;
  status: string;
  notes: string | null;
  maintenance_history: string | null;
  created_at: string;
  updated_at: string;
};

/** Тохиргооны мэдээлэл — public.rcg_config; зөвхөн RCG засах эрхтэй хэрэглэгчид харагдана. */
export type RcgConfig = {
  equipment_id: string;
  issi: string | null;
  tei: string | null;
  talkgroup_id: string | null;
  talkgroups: string | null;
  /** DMO talkgroup — ID эсвэл нэр (жишээ 2000); нэгээс олон бол таслалаар */
  dmo: string | null;
  frequency: string | null;
  tone: string | null;
  color_code: string | null;
  radio_id: string | null;
  updated_at: string;
};
export const CONFIG_FIELDS = [
  ["issi", "ISSI (радио ID)"],
  ["tei", "TEI"],
  ["talkgroup_id", "Talkgroup ID"],
  ["talkgroups", "TMO talkgroup-ууд"],
  ["dmo", "DMO talkgroup"],
  ["frequency", "Давтамж, МГц"],
  ["tone", "Tone"],
  ["color_code", "Color code"],
  ["radio_id", "Radio ID (DMR)"],
] as const;
export type ConfigKey = (typeof CONFIG_FIELDS)[number][0];
export const CONFIG_PLACEHOLDER: Partial<Record<ConfigKey, string>> = {
  talkgroups: "Н.Б.Х, Ө.Н.Х, …",
  dmo: "2000",
  frequency: "380.0125",
};

export const RCG_STATUSES = STATUSES;

export const RCG_KINDS: { code: RcgKind; label: string; fixed: boolean }[] = [
  { code: "PR", label: "PR — гар станц", fixed: false },
  { code: "MR", label: "MR — явуулын (машины) станц", fixed: false },
  { code: "BS", label: "BS — суурин станц", fixed: true },
  { code: "RP", label: "RP — дамжуулагч", fixed: true },
];
export const isFixed = (k: string | null | undefined) => k === "BS" || k === "RP";
export const kindShort = (k: string) =>
  ({ PR: "Гар", MR: "Машины", BS: "Суурин", RP: "Дамжуулагч" })[k] ?? k;

export const SYSTEMS = ["Tetra", "DMR + аналог", "NXDN + аналог", "Аналог"] as const;
export const isDigital = (s: string | null | undefined) => !!s && !/^аналог/i.test(s);

/** Эзэмшигч нэгжийн дэд нэгжүүд (Tag-д эзэмшигчийн дараа орно) */
export const SUB_UNITS: Record<string, { code: string; name: string }[]> = {
  OF: [
    { code: "IFO", name: "НБХ" },
    { code: "KSI", name: "ӨНХ" },
    { code: "DTO", name: "БТХ" },
    { code: "FSO", name: "ШХХ" },
    { code: "ZAH", name: "Захиргаа" },
    { code: "DIS", name: "Диспетчер" },
  ],
  ROR: [{ code: "BB", name: "ВВ" }],
};
export const subName = (owner: string, sub: string | null) =>
  sub ? (SUB_UNITS[owner]?.find((s) => s.code === sub)?.name ?? sub) : null;

/** Tag: RCG-<эзэмшигч>[-<дэд нэгж>]-<төрөл><дугаар>-<он> — RCG-OF-IFO-PR001-2024 */
export function rcgPrefix(i: Pick<RcgItem, "owner_code" | "sub_unit" | "kind">) {
  return ["RCG", i.owner_code, i.sub_unit, i.kind].filter(Boolean).join("-");
}
export function buildRcgTag(
  i: Pick<RcgItem, "owner_code" | "sub_unit" | "kind" | "year">,
  existing: string[],
) {
  const prefix = rcgPrefix(i);
  const used = existing
    .filter((t) => t.startsWith(prefix) && /^\d{3}-/.test(t.slice(prefix.length)))
    .map((t) => Number(t.slice(prefix.length, prefix.length + 3)) || 0);
  return `${prefix}${String(Math.max(0, ...used) + 1).padStart(3, "0")}-${i.year ?? "0000"}`;
}

export const RCG_NORM_YEARS = 10;
export const wear = (i: Pick<RcgItem, "year">, now = new Date()) =>
  i.year ? Math.max(0, now.getFullYear() - i.year) / RCG_NORM_YEARS : null;

/* ---------- CSV ---------- */
/** Тохиргооны (rcg_config — ISSI, TEI, ярианы групп, давтамж) мэдээллийг CSV-д оруулахгүй. */
export function rcgToCsv(rows: RcgItem[]) {
  const headers = [
    "Tag",
    "Эзэмшигч код",
    "Эзэмшигч нэгж",
    "Дэд нэгж",
    "Төрөл",
    "Хариуцагч",
    "Байршил",
    "Үйлдвэрлэгч",
    "Загвар",
    "Систем",
    "Горим",
    "Сериал №",
    "Үйлдвэрлэсэн он",
    `Насжилт / норм (${RCG_NORM_YEARS} жил), %`,
    "Төлөв",
    "Тэмдэглэл",
    "Засвар үйлчилгээний түүх",
  ];
  const order = RCG_KINDS.map((k) => k.code as string);
  const sorted = [...rows].sort(
    (a, b) =>
      a.owner_code.localeCompare(b.owner_code) ||
      (a.sub_unit ?? "").localeCompare(b.sub_unit ?? "") ||
      order.indexOf(a.kind) - order.indexOf(b.kind) ||
      a.tag.localeCompare(b.tag),
  );
  const lines = sorted.map((i) => [
    i.tag,
    i.owner_code,
    ownerName(i.owner_code),
    subName(i.owner_code, i.sub_unit),
    RCG_KINDS.find((k) => k.code === i.kind)?.label ?? i.kind,
    i.holder,
    i.location,
    i.manufacturer,
    i.model,
    i.system,
    i.mode,
    i.serial,
    i.year,
    pct(wear(i)),
    statusLabel(i.status),
    i.notes,
    i.maintenance_history,
  ]);
  return buildCsv(headers, lines);
}
