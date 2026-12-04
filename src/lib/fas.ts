/**
 * FAS (ГАС — галын дохиоллын автомат систем) бүртгэл.
 * 1-р шат: нэгдсэн бүртгэл — загвар тус бүрийн тоо ширхэг (fas_models).
 * Объект (барилга) болон төхөөрөмж тус бүрийн нарийвчилсан бүртгэлийг дараа нь
 * объектоор бөглөх загвараар цуглуулж, тусдаа хүснэгтэд оруулна.
 */
export type FasCategory = "CTL" | "EXT" | "PWR" | "COM" | "DET" | "PA";

export type FasModel = {
  /** Төхөөрөмжийн код — нарийвчилсан бүртгэлийн Tag-д орно: FAS-OF01-C2KM01-2012 */
  code: string;
  model: string;
  device_type: string;
  category: FasCategory;
  /** true — нэг бүрчлэн (сериалтай); false — объектоор тоогоор (мэдрэгч, дохиологч) */
  per_unit: boolean;
  quantity: number;
  /** 15-аас дээш жилтэйн эзлэх хувь (доод хязгаар) */
  old_share_pct: number | null;
  /** Үйлдвэрлэгч / систем — шинэчлэлтээр өөр вендорын IP систем нэмэгдэхэд ялгана */
  vendor: string | null;
  spec: string | null;
  notes: string | null;
  sort: number;
  created_at: string;
  updated_at: string;
};

export const FAS_CATEGORIES: { code: FasCategory; label: string }[] = [
  { code: "CTL", label: "Хяналт, хүлээн авах" },
  { code: "EXT", label: "Гал унтраах удирдлага" },
  { code: "PWR", label: "Тэжээл, хамгаалалт" },
  { code: "COM", label: "Холбоо, дамжуулалт" },
  { code: "DET", label: "Мэдрэгч, дохиологч" },
  { code: "PA", label: "Зарлан мэдээлэл" },
];
export const fasCategoryLabel = (c: string) => FAS_CATEGORIES.find((x) => x.code === c)?.label ?? c;

/** Нарийвчилсан бүртгэлийн Tag-ийн хэлбэр (объектоор бөглөх загвартай ижил). */
export const FAS_TAG_EXAMPLE = "FAS-OF01-C2KM01-2012";

/** 15-аас дээш жилтэй (доод хязгаар): 4 900 × 50% = 2 450 */
export const oldAtLeast = (m: Pick<FasModel, "quantity" | "old_share_pct">) =>
  m.old_share_pct == null ? 0 : Math.floor((m.quantity * m.old_share_pct) / 100);

export const bySort = (a: FasModel, b: FasModel) => a.sort - b.sort || a.code.localeCompare(b.code);

/* ---------- Объект (багц) ---------- */

export type FasConnection = "GSM" | "IP" | "GSM_IP" | "NONE";
export type FasObjectStatus = "active" | "maintenance" | "faulty" | "inactive";

/** Нэг барилга, байгууламжийн галын дохиоллын систем — бүрэлдэхүүн нь FasObjectItem-д. */
export type FasObject = {
  /** Эзэмшигч код + дугаар: OF01, ROR02, XMTA01 */
  code: string;
  /** FAS-<код>-<суурилуулсан он|0000>: FAS-OF01-2008 */
  tag: string;
  name: string;
  owner_code: string;
  location: string | null;
  egida_no: string | null;
  connection: FasConnection | null;
  installed_year: number | null;
  upgraded_year: number | null;
  zones: number | null;
  extinguishing: boolean;
  voice: boolean;
  status: FasObjectStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type FasObjectItem = {
  object_code: string;
  model_code: string;
  quantity: number;
  updated_at: string;
};

export const CONNECTIONS: { code: FasConnection; label: string }[] = [
  { code: "GSM", label: "GSM (УО-4С)" },
  { code: "IP", label: "IP (С2000-PGE)" },
  { code: "GSM_IP", label: "GSM + IP" },
  { code: "NONE", label: "Холбогдоогүй" },
];
export const connectionLabel = (c: string | null) =>
  CONNECTIONS.find((x) => x.code === c)?.label ?? "—";

export const FAS_STATUSES: { code: FasObjectStatus; label: string }[] = [
  { code: "active", label: "Ажиллаж байна" },
  { code: "maintenance", label: "Засварт" },
  { code: "faulty", label: "Ажиллагаагүй" },
  { code: "inactive", label: "Ашиглалтаас гарсан" },
];
export const fasStatusLabel = (s: string) => FAS_STATUSES.find((x) => x.code === s)?.label ?? s;

export const objectTag = (code: string, installedYear: number | null) =>
  `FAS-${code}-${installedYear ?? "0000"}`;

/** Эзэмшигчийн дараагийн чөлөөт код: OF + 01, 02 … */
export function nextObjectCode(owner: string, existing: string[]) {
  const used = existing
    .filter((c) => c.startsWith(owner) && /^\d{2,3}$/.test(c.slice(owner.length)))
    .map((c) => Number(c.slice(owner.length)));
  return `${owner}${String(Math.max(0, ...used) + 1).padStart(2, "0")}`;
}

/** Системийн нас: сүүлд шинэчилсэн, эсвэл суурилуулсан оноос. */
export function systemAge(
  o: Pick<FasObject, "installed_year" | "upgraded_year">,
  currentYear = new Date().getFullYear(),
) {
  const y = o.upgraded_year ?? o.installed_year;
  return y ? currentYear - y : null;
}
