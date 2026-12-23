import { buildCsv } from "@/lib/csv";
import { SECTIONS, STATUSES, SUB_SECTIONS, statusLabel } from "@/lib/equipment";
import { mainEquipmentOptions } from "@/lib/main-equipments";

/**
 * Сервер, VM-ийг SRV админ (Tag: SRV-…), станц, HMI-г ASU инженер (Tag: ASU-…) хариуцна.
 * SRV — ҮТ-ийн физик сервер, виртуаль сервер, ажлын станц (public.ot_computers).
 * Гурвуулаа нэг хүснэгтэд, `grp`-ээр ялгана. Сервер дата төвд байрлаж `serves` хэсгүүдэд үйлчилнэ;
 * станц БҮ-ийн хэсэг / дэд хэсэг дээр байрлана.
 */
export type SrvGroup = "server" | "vm" | "station";

export type SrvItem = {
  id: string;
  tag: string;
  grp: SrvGroup;
  kind: string;
  /** hostname; VM-д VM-ийн нэр */
  name: string | null;
  /** Үүрэг / систем */
  role: string | null;
  /** Сервер, VM-ийн харьяалах систем (SRV_SYSTEMS); станц үргэлж ASU тул хоосон */
  owner_system: string | null;
  /** Станцын байрлал */
  section: string | null;
  sub_section: string | null;
  main_equipment: string | null;
  /** Станц: өрөө, шкаф; сервер: "Дата төв" */
  location: string | null;
  rack: string | null;
  /** Сервер, VM: үйлчилдэг хэсгүүд, таслалаар — "IFO-S5, KSI-S4" */
  serves: string | null;
  /** Физик серверийн кластер */
  cluster: string | null;
  /** VM: хост эсвэл кластер; станц: дамжиж ажилладаг сервер(үүд)-ийн нэр, таслалаар */
  host: string | null;
  powered_on: boolean | null;
  os: string | null;
  software: string | null;
  /** Шууд холбогдсон контроллерын Tag, таслалаар (агрегатын станц → PLC) */
  controllers: string | null;
  manufacturer: string | null;
  model: string | null;
  serial: string | null;
  cpu: string | null;
  cores: number | null;
  threads: number | null;
  ram_gb: number | null;
  disk_tb: number | null;
  screens: number | null;
  ip: string | null;
  year: number | null;
  status: string;
  responsible: string | null;
  notes: string | null;
  maintenance_history: string | null;
  created_at: string;
  updated_at: string;
};

export const SRV_STATUSES = STATUSES;

export const SRV_GROUPS: { code: SrvGroup; label: string }[] = [
  { code: "station", label: "Ажлын станц, HMI" },
  { code: "server", label: "Физик сервер" },
  { code: "vm", label: "Виртуаль сервер" },
];

export const SRV_KINDS: Record<SrvGroup, { code: string; label: string }[]> = {
  server: [
    { code: "HV", label: "Гипервизор" },
    { code: "DCS", label: "DCS сервер" },
    { code: "ECS", label: "ECS сервер (эксперт удирдлага)" },
    { code: "AMS", label: "AMS сервер (анализатор)" },
    { code: "VMS", label: "VMS сервер (камер)" },
    { code: "STO", label: "Storage" },
    { code: "SRV", label: "Бусад сервер" },
  ],
  vm: [
    { code: "DCS", label: "DCS сервер" },
    { code: "ECS", label: "ECS сервер (эксперт удирдлага)" },
    { code: "AMS", label: "AMS сервер (анализатор)" },
    { code: "VMS", label: "VMS сервер (камер)" },
    { code: "SCA", label: "SCADA / HMI сервер" },
    { code: "HIS", label: "Historian сервер" },
    { code: "OPC", label: "OPC / интерфейс" },
    { code: "EWS", label: "Инженерийн станц" },
    { code: "OWS", label: "Операторын станц" },
    { code: "DOM", label: "Domain controller" },
    { code: "DBS", label: "Өгөгдлийн сан" },
    { code: "BAK", label: "Нөөцлөлт" },
    { code: "SRV", label: "Бусад" },
  ],
  station: [
    { code: "EWS", label: "Инженерийн станц" },
    { code: "OWS", label: "Операторын станц" },
    { code: "AGS", label: "Агрегатын станц" },
    { code: "HMI", label: "HMI панель" },
    { code: "TC", label: "Thin client" },
    { code: "PC", label: "Бусад" },
  ],
};
export const srvKindLabel = (i: Pick<SrvItem, "grp" | "kind">) =>
  SRV_KINDS[i.grp].find((k) => k.code === i.kind)?.label ?? i.kind;
export const srvGroupLabel = (g: SrvGroup) => SRV_GROUPS.find((x) => x.code === g)?.label ?? g;

/** Харьяалах систем: ҮТ-ийн серверт БТАХ-аас гадна бусад системийн сервер ажилладаг */
export const SRV_SYSTEMS = [
  { code: "ASU", label: "БТАХ — процессийн удирдлага" },
  { code: "FAS", label: "Галын систем" },
  { code: "MTS", label: "Уулын тээврийн систем" },
  { code: "RSL", label: "РСЭЛ" },
  { code: "COM", label: "Дундын дэд бүтэц" },
  { code: "OTH", label: "Бусад" },
];
export const systemOf = (i: Pick<SrvItem, "grp" | "owner_system">) =>
  i.grp === "station" ? "ASU" : i.owner_system;
export const srvSystemLabel = (i: Pick<SrvItem, "grp" | "owner_system">) => {
  const code = systemOf(i);
  return code ? (SRV_SYSTEMS.find((s) => s.code === code)?.label ?? code) : null;
};

/** "IFO-S5" хэлбэрийн бүх хэсэг-дэд хэсэг (MNU-ийн RIP-гүй) */
export const SRV_AREAS = SECTIONS.filter((s) => s.code !== "RIP").flatMap((s) =>
  (SUB_SECTIONS[s.code] ?? []).map((x) => ({
    code: `${s.code}-${x.code}`,
    label: x.label === "0" ? s.label : `${s.code}-${x.code} — ${x.label}`,
  })),
);
export const parseServes = (s: string | null | undefined) => [
  ...new Set(
    (s ?? "")
      .toUpperCase()
      .split(/[,;\s]+/)
      .filter(Boolean),
  ),
];
/** Бүртгэл хамаарах хэсгүүд: станц — байрлал, сервер/VM — үйлчилдэг хэсэг */
export const areasOf = (
  i: Pick<SrvItem, "grp" | "section" | "sub_section" | "serves">,
): string[] =>
  i.grp === "station"
    ? i.section
      ? [i.sub_section ? `${i.section}-${i.sub_section}` : i.section]
      : []
    : parseServes(i.serves);
/** `area` нь "IFO" (бүх дэд хэсэг) эсвэл "IFO-S5" */
export const inArea = (i: Parameters<typeof areasOf>[0], area: string) =>
  areasOf(i).some((a) => a === area || a.startsWith(`${area}-`));

/** "a, b; c" → ["a", "b", "c"] */
export const splitList = (s: string | null | undefined) => [
  ...new Set(
    (s ?? "")
      .split(/[,;]+/)
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];
/** Серверээс хамаарах станц, VM: `host` нь серверийн нэр, VM-д кластер нь ч байж болно */
export function dependentsOf(server: SrvItem, all: SrvItem[]): SrvItem[] {
  if (server.grp === "station") return [];
  const name = server.name?.toLowerCase();
  const cluster = server.cluster === "Standalone" ? null : server.cluster?.toLowerCase();
  return all.filter((i) => {
    if (i.id === server.id || i.grp === "server") return false;
    const hosts = splitList(i.host).map((h) => h.toLowerCase());
    return (
      (!!name && hosts.includes(name)) || (i.grp === "vm" && !!cluster && hosts.includes(cluster))
    );
  });
}

export const mainLabel = (i: Pick<SrvItem, "section" | "sub_section" | "main_equipment">) =>
  i.main_equipment
    ? (mainEquipmentOptions(i.section ?? "", i.sub_section ?? "").find(
        (m) => m.code === i.main_equipment,
      )?.label ?? i.main_equipment)
    : null;

/** Tag-ийн угтвар: ASU-IFO-S3-FC-HMI (станц), SRV-DC-HV (сервер), SRV-DC-VM (виртуаль) */
export function srvTagPrefix(
  i: Pick<SrvItem, "grp" | "kind" | "section" | "sub_section" | "main_equipment">,
) {
  if (i.grp === "server") return `SRV-DC-${i.kind}`;
  if (i.grp === "vm") return "SRV-DC-VM";
  return ["ASU", i.section, i.sub_section, i.main_equipment, i.kind].filter(Boolean).join("-");
}
/** <угтвар><дугаар>-<он>; VM-д үйлдвэрлэсэн он байхгүй: SRV-DC-VM001 */
export function buildSrvTag(
  i: Parameters<typeof srvTagPrefix>[0] & Pick<SrvItem, "year">,
  existing: string[],
) {
  const prefix = srvTagPrefix(i);
  const used = existing.map((t) =>
    t.startsWith(prefix) ? Number(t.slice(prefix.length).match(/^(\d+)(?:-|$)/)?.[1] ?? 0) : 0,
  );
  const next = String(Math.max(0, ...used) + 1);
  return i.grp === "vm"
    ? `${prefix}${next.padStart(3, "0")}`
    : `${prefix}${next.padStart(2, "0")}-${i.year ?? "0000"}`;
}

export const srvAge = (i: Pick<SrvItem, "year">, now = new Date()) =>
  i.year ? Math.max(0, now.getFullYear() - i.year) : null;

/** Үйлдвэрлэгчийн үндсэн дэмжлэг дуусах огноо (ESU, LTSC/IoT-ийн сунгалтыг тооцоогүй) */
const OS_END: [RegExp, string][] = [
  [/windows xp/i, "2014-04-08"],
  [/windows 7/i, "2020-01-14"],
  [/windows 8/i, "2023-01-10"],
  [/windows 10/i, "2025-10-14"],
  [/server 2003/i, "2015-07-14"],
  [/server 2008/i, "2020-01-14"],
  [/server 2012/i, "2023-10-10"],
  [/server 2016/i, "2027-01-12"],
  [/server 2019/i, "2029-01-09"],
  [/server 2022/i, "2031-10-14"],
  [/esxi\s*6/i, "2022-10-15"],
  [/esxi\s*7/i, "2025-10-02"],
  [/esxi\s*8/i, "2027-10-11"],
];
/** Дэмжлэг дууссан бол огноо, үгүй/тодорхойгүй бол null. LTSC, IoT хувилбар өөр хугацаатай тул тооцохгүй. */
export function osExpired(os: string | null | undefined, now = new Date()): string | null {
  if (!os || /ltsc|ltsb|iot/i.test(os)) return null;
  const end = OS_END.find(([re]) => re.test(os))?.[1];
  return end && new Date(end) < now ? end : null;
}

export function srvToCsv(rows: SrvItem[]) {
  const headers = [
    "Tag",
    "Бүлэг",
    "Төрөл",
    "Нэр (hostname)",
    "Харьяалах систем",
    "Үүрэг",
    "Хэсэг",
    "Дэд хэсэг",
    "Үндсэн тоног төхөөрөмж",
    "Байрлал",
    "Rack",
    "Үйлчилдэг хэсэг",
    "Кластер",
    "Хост / холбогдсон сервер",
    "Асаалттай",
    "Үйлдлийн систем",
    "ҮС-ийн дэмжлэг дууссан",
    "HMI / SCADA програм",
    "Холбогдсон контроллер",
    "Үйлдвэрлэгч",
    "Загвар",
    "Сериал №",
    "CPU",
    "Цөм / vCPU",
    "Thread",
    "RAM, GB",
    "Диск, TB",
    "Дэлгэц",
    "IP хаяг",
    "Үйлдвэрлэсэн он",
    "Төлөв",
    "Хариуцагч",
    "Тэмдэглэл",
    "Засвар үйлчилгээний түүх",
  ];
  const order = SRV_GROUPS.map((g) => g.code);
  return buildCsv(
    headers,
    [...rows]
      .sort((a, b) => order.indexOf(a.grp) - order.indexOf(b.grp) || a.tag.localeCompare(b.tag))
      .map((i) => [
        i.tag,
        srvGroupLabel(i.grp),
        srvKindLabel(i),
        i.name,
        srvSystemLabel(i),
        i.role,
        i.section,
        i.sub_section,
        mainLabel(i),
        i.location,
        i.rack,
        i.serves,
        i.cluster,
        i.host,
        i.powered_on === null ? "" : i.powered_on ? "Тийм" : "Үгүй",
        i.os,
        osExpired(i.os),
        i.software,
        i.controllers,
        i.manufacturer,
        i.model,
        i.serial,
        i.cpu,
        i.cores,
        i.threads,
        i.ram_gb,
        i.disk_tb,
        i.screens,
        i.ip,
        i.year,
        statusLabel(i.status),
        i.responsible,
        i.notes,
        i.maintenance_history,
      ]),
  );
}
