import { buildCsv, pct } from "@/lib/csv";
import { STATUSES, statusLabel } from "@/lib/equipment";
import { ownerName } from "@/lib/owners";

/** CAM эрхлэгчийн бүртгэлийн нэг бичлэг — public.cam_equipment. */
export type CamKind = "NVR" | "IVSS" | "CAM" | "VW" | "FLS" | "OTH";

export type CamItem = {
  id: string;
  tag: string;
  kind: CamKind;
  owner_code: string;
  location: string | null;
  manufacturer: string | null;
  model: string | null;
  /** Бичигчийн сувгийн багтаамж */
  channels: number | null;
  /** Холбогдсон камерын тоо */
  cameras: number | null;
  ip: string | null;
  port: number | null;
  /** DSS — Dahua нэгдсэн сүлжээ; LOCAL — дотоод, DSS-д холбогдоогүй */
  network: string | null;
  year: number | null;
  serial: string | null;
  status: string;
  notes: string | null;
  maintenance_history: string | null;
  created_at: string;
  updated_at: string;
};

export const CAM_STATUSES = STATUSES;

export const CAM_KINDS: { code: CamKind; label: string; recorder: boolean }[] = [
  { code: "NVR", label: "NVR — сүлжээний бичигч", recorder: true },
  { code: "IVSS", label: "IVSS — ухаалаг видео сервер", recorder: true },
  { code: "CAM", label: "IP камер (шууд холбогдсон)", recorder: false },
  { code: "VW", label: "Видео хана", recorder: false },
  { code: "FLS", label: "Технологийн (хөөсний) камер", recorder: false },
  { code: "OTH", label: "Бусад", recorder: false },
];
export const isRecorder = (k: string | null | undefined) => k === "NVR" || k === "IVSS";
export const kindLabel = (k: string) => CAM_KINDS.find((x) => x.code === k)?.label ?? k;

export const NETWORKS = [
  { code: "DSS", label: "Dahua нэгдсэн сүлжээ (DSS)" },
  { code: "LOCAL", label: "Дотоод сүлжээ" },
] as const;

/** Сул суваг = багтаамж − холбогдсон камер (аль нэг нь хоосон бол тодорхойгүй) */
export const spareChannels = (i: Pick<CamItem, "channels" | "cameras">) =>
  i.channels === null || i.cameras === null ? null : i.channels - i.cameras;

/** Загварын нэрээс сувгийн тоо: NVR5864 → 64, NVR608H-128 → 128, DS-7608NI → 8, "NVR 32 channel" → 32 */
export function channelsFromModel(model: string | null | undefined): number | null {
  const m = (model ?? "").toUpperCase();
  const pick = (re: RegExp) => {
    const g = m.match(re);
    return g ? Number(g[1]) : null;
  };
  return (
    pick(/NVR6\d\d\w*-(\d+)/) ??
    pick(/NVR\d\d(\d\d)/) ??
    pick(/DS-\d\d(\d\d)N/) ??
    pick(/(\d+)\s*(?:CHANNEL|CH)\b/)
  );
}

/** Tag: CAM-<эзэмшигч>-<төрөл><дугаар>-<он> — CAM-OF-NVR01-2022 */
export function buildCamTag(
  i: Pick<CamItem, "owner_code" | "kind" | "year">,
  existing: string[],
): string {
  const prefix = `CAM-${i.owner_code}-${i.kind}`;
  const used = existing
    .filter((t) => t.startsWith(prefix))
    .map((t) => Number(t.slice(prefix.length).split("-")[0]) || 0);
  const n = String(Math.max(0, ...used) + 1).padStart(2, "0");
  return `${prefix}${n}-${i.year ?? "0000"}`;
}

export const ageYears = (i: Pick<CamItem, "year">, now = new Date()) =>
  i.year ? Math.max(0, now.getFullYear() - i.year) : null;
/** Ашиглалтын хугацааны норм — 10 жил (≥ 1 бол хэтэрсэн) */
export const CAM_NORM_YEARS = 10;
export const wear = (i: Pick<CamItem, "year">) => {
  const a = ageYears(i);
  return a === null ? null : a / CAM_NORM_YEARS;
};

/* ---------- CSV ---------- */
export function camToCsv(rows: CamItem[]) {
  const headers = [
    "Tag",
    "Эзэмшигч код",
    "Эзэмшигч нэгж",
    "Төрөл",
    "Байршил",
    "Үйлдвэрлэгч",
    "Загвар",
    "Сувгийн багтаамж",
    "Холбогдсон камер",
    "Сул суваг",
    "Сүлжээ",
    "IP хаяг",
    "Порт",
    "Сериал №",
    "Үйлдвэрлэсэн он",
    `Насжилт / норм (${CAM_NORM_YEARS} жил), %`,
    "Төлөв",
    "Тэмдэглэл",
    "Засвар үйлчилгээний түүх",
  ];
  const order = CAM_KINDS.map((k) => k.code as string);
  const sorted = [...rows].sort(
    (a, b) =>
      a.owner_code.localeCompare(b.owner_code) ||
      order.indexOf(a.kind) - order.indexOf(b.kind) ||
      a.tag.localeCompare(b.tag),
  );
  const lines = sorted.map((i) => [
    i.tag,
    i.owner_code,
    ownerName(i.owner_code),
    kindLabel(i.kind),
    i.location,
    i.manufacturer,
    i.model,
    i.channels,
    i.cameras,
    spareChannels(i),
    NETWORKS.find((n) => n.code === i.network)?.label ?? i.network,
    i.ip,
    i.port,
    i.serial,
    i.year,
    pct(wear(i)),
    statusLabel(i.status),
    i.notes,
    i.maintenance_history,
  ]);
  return buildCsv(headers, lines);
}
