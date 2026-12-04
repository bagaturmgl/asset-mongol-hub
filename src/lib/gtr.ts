import { STATUSES } from "@/lib/equipment";

/**
 * GTR (УТАТАХ — уул тээврийн ажлын технологийн автоматжуулалт) бүртгэл:
 * Питрамын тоноглолыг техник (экскаватор, өөрөө буулгагч, өрмийн машин, бульдозер) тус бүрээр.
 */
export type GtrMachineKind = "EXC" | "DMP" | "DRL" | "DOZ";

export type GtrMachine = {
  /** Техникийн код — Tag-д ордог тул өөрчлөхгүй: EKG12, LBH24, BEL74, KOM1001, SBSH21, BUL47 */
  code: string;
  /** Судалгаанд бичигдсэн нэр: ЭКГ-12, Белаз-74 */
  name: string;
  kind: GtrMachineKind;
  model: string | null;
  capacity: string | null;
  owner_code: string;
  /** Питрам системд холбогдсон эсэх */
  pitram: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type GtrDevice =
  "MC" | "ANT" | "BDS" | "RPS" | "GPS" | "GSM" | "PSU" | "DPT" | "INC" | "MAG" | "IOB";

export type GtrItem = {
  id: string;
  tag: string;
  /** null — техникт суурилуулаагүй (склад, засвар): Tag-д STK */
  machine_code: string | null;
  device: GtrDevice;
  manufacturer: string | null;
  model: string | null;
  serial: string | null;
  year: number | null;
  status: string;
  notes: string | null;
  maintenance_history: string | null;
  created_at: string;
  updated_at: string;
};

/** Wialon: эзэмшигч нэгжээр холбогдсон техникийн тоо (төхөөрөмж тус бүрийн жагсаалт ирэх хүртэл). */
export type GtrWialon = {
  owner_code: string;
  connected: number;
  planned: number | null;
  fuel_planned: number | null;
  notes: string | null;
  updated_at: string;
};

export const GTR_STATUSES = STATUSES;

export const MACHINE_KINDS: { code: GtrMachineKind; label: string; prefix: string }[] = [
  { code: "EXC", label: "Экскаватор", prefix: "EKG, LBH" },
  { code: "DMP", label: "Өөрөө буулгагч", prefix: "BEL, KOM" },
  { code: "DRL", label: "Өрмийн машин", prefix: "SBSH" },
  { code: "DOZ", label: "Бульдозер", prefix: "BUL" },
];
export const machineKindLabel = (k: string) => MACHINE_KINDS.find((x) => x.code === k)?.label ?? k;

/** Тоноглолын төрөл. ANT-ийн загвар нь Vx7, VSx7, VZx6, VZx7. */
export const DEVICES: { code: GtrDevice; label: string }[] = [
  { code: "MC", label: "Мобайл компьютер" },
  { code: "ANT", label: "Өндөр нарийвчлалын GNSS антен" },
  { code: "GPS", label: "GPS антен" },
  { code: "GSM", label: "GSM антен" },
  { code: "PSU", label: "Тэжээлийн блок" },
  { code: "BDS", label: "Body sensor" },
  { code: "RPS", label: "Тросстой мэдрэгч" },
  { code: "MAG", label: "Соронзон датчик" },
  { code: "INC", label: "Хазайлт хэмжигч" },
  { code: "DPT", label: "Гүн хэмжигч" },
  { code: "IOB", label: "IO Box" },
];
export const deviceLabel = (d: string) => DEVICES.find((x) => x.code === d)?.label ?? d;
export const DEVICE_ORDER = DEVICES.map((d) => d.code as string);

export const ANT_MODELS = ["Vx7", "VSx7", "VZx6", "VZx7"] as const;
export const MC_MODELS = ["MC-8", "MC-10"] as const;

/** Техникт суурилуулаагүй тоноглолын Tag-ийн байрлал */
export const STOCK = "STK";

/** Tag: GTR-<техник|STK>-<төрөл><дугаар>-<он|0000> — GTR-BEL74-MC01-2024 */
export function gtrPrefix(i: Pick<GtrItem, "machine_code" | "device">) {
  return `GTR-${i.machine_code || STOCK}-${i.device}`;
}
export function buildGtrTag(
  i: Pick<GtrItem, "machine_code" | "device" | "year">,
  existing: string[],
) {
  const prefix = gtrPrefix(i);
  const used = existing
    .filter((t) => t.startsWith(prefix) && /^\d{2}-/.test(t.slice(prefix.length)))
    .map((t) => Number(t.slice(prefix.length, prefix.length + 2)) || 0);
  return `${prefix}${String(Math.max(0, ...used) + 1).padStart(2, "0")}-${i.year ?? "0000"}`;
}

/** Tag-ийн дугаар: GTR-SBSH21-MAG02-0000 → "02" (body sensor, соронзон датчикийн №) */
export const tagSeq = (tag: string) => tag.match(/-[A-Z]+(\d{2})-\d{4}$/)?.[1] ?? "";

/** Төрлөөр эрэмбэлэх (MC, ANT, GPS, …) дараа нь Tag-аар */
export const byDevice = (a: GtrItem, b: GtrItem) =>
  DEVICE_ORDER.indexOf(a.device) - DEVICE_ORDER.indexOf(b.device) || a.tag.localeCompare(b.tag);

/** Техникийн дугаараар: EKG12 < EKG21 < LBH24 < EKG25, BEL74 < BEL150 < KOM1001 */
const fleetNo = (code: string) => Number(code.match(/\d+$/)?.[0] ?? 0);
export const byMachineCode = (a: string, b: string) =>
  fleetNo(a) - fleetNo(b) || a.localeCompare(b);
