import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  RadioTower,
  Atom,
  Cctv,
  Cpu,
  Download,
  Factory,
  LayoutDashboard,
  List,
  LogIn,
  Plus,
  Search,
  Trash2,
  Truck,
  Server,
  Flame,
} from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useControllers } from "@/hooks/useRegistries";
import { supabase } from "@/integrations/supabase/client";
import {
  SRV_AREAS,
  SRV_GROUPS,
  SRV_KINDS,
  SRV_STATUSES,
  SRV_SYSTEMS,
  srvSystemLabel,
  systemOf,
  areasOf,
  buildSrvTag,
  dependentsOf,
  inArea,
  mainLabel,
  osExpired,
  parseServes,
  splitList,
  srvAge,
  srvKindLabel,
  srvTagPrefix,
  srvToCsv,
  type SrvGroup,
  type SrvItem,
} from "@/lib/srv";
import { downloadCsv } from "@/lib/csv";
import { SUB_SECTIONS, canonicalVendor, sectionsForUnit, statusLabel } from "@/lib/equipment";
import { mainEquipmentOptions } from "@/lib/main-equipments";

export const Route = createFileRoute("/srv")({
  head: () => ({
    meta: [
      { title: "SRV — ҮТ сервер, станц | ХМТАЦ ҮТ" },
      {
        name: "description",
        content:
          "ҮТ-ийн физик, виртуаль сервер, инженерийн, операторын станц, HMI панелийн бүртгэл.",
      },
    ],
  }),
  component: SrvPage,
});

const ALL = "all";
const SECTION_OPTIONS = sectionsForUnit("ASU");

function Pill({
  tone,
  children,
}: {
  tone: "ok" | "warn" | "bad" | "muted" | "info";
  children: React.ReactNode;
}) {
  const cls = {
    ok: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    warn: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
    bad: "bg-destructive/15 text-destructive",
    muted: "bg-muted text-muted-foreground",
    info: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  }[tone];
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium ${cls}`}
    >
      {children}
    </span>
  );
}

function StatusPill({ i }: { i: SrvItem }) {
  return i.status === "active" ? (
    <Pill tone="ok">ажиллаж байна</Pill>
  ) : (
    <Pill tone="muted">{statusLabel(i.status)}</Pill>
  );
}

function Os({ os }: { os: string | null }) {
  const end = osExpired(os);
  return (
    <span className="block text-xs">
      {os ?? "—"}
      {end && (
        <span className="mt-0.5 block" title={`Үндсэн дэмжлэг ${end}-нд дууссан`}>
          <Pill tone="warn">дэмжлэг дууссан</Pill>
        </span>
      )}
    </span>
  );
}

function SrvPage() {
  const auth = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<SrvGroup>("station");
  const [search, setSearch] = useState("");
  const [area, setArea] = useState(ALL);
  const [system, setSystem] = useState(ALL);
  const [editing, setEditing] = useState<Partial<SrvItem> | null>(null);
  const [deleting, setDeleting] = useState<SrvItem | null>(null);
  // Сервер, VM — SRV админ; станц, HMI — ASU инженер
  const canEdit = (g: SrvGroup) => (g === "station" ? auth.canEditStations : auth.canEditSrv);

  const q = useQuery({
    queryKey: ["srv-items"],
    enabled: !!auth.user,
    queryFn: async () => {
      const { data, error } = await supabase.from("ot_computers").select("*").order("tag");
      if (error) throw error;
      return (data ?? []) as unknown as SrvItem[];
    },
  });
  const items = useMemo(() => q.data ?? [], [q.data]);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["srv-items"] });

  const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((i) => {
    if (area !== ALL && !inArea(i, area)) return false;
    if (system !== ALL && (systemOf(i) ?? NONE) !== system) return false;
    const text = [
      i.tag,
      i.name,
      srvKindLabel(i),
      srvSystemLabel(i),
      i.role,
      i.location,
      mainLabel(i),
      i.rack,
      i.serves,
      i.cluster,
      i.host,
      i.os,
      i.software,
      i.controllers,
      i.manufacturer,
      i.model,
      i.serial,
      i.cpu,
      i.ip,
      i.responsible,
      i.notes,
      i.maintenance_history,
    ]
      .join(" ")
      .toLowerCase();
    return terms.every((t) => text.includes(t));
  });
  const of = (g: SrvGroup) => shown.filter((i) => i.grp === g);
  const stations = items.filter((i) => i.grp === "station");
  const servers = items.filter((i) => i.grp === "server");
  const vms = items.filter((i) => i.grp === "vm");
  const expired = items.filter((i) => osExpired(i.os));
  const noYear = items.filter((i) => i.grp !== "vm" && !i.year).length;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Factory className="size-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold tracking-tight">
                ХМТАЦ-ийн ҮТ-н тоног төхөөрөмжийн бүртгэл
              </h1>
              <p className="text-xs text-muted-foreground">
                Tag name генератор ба нэгдсэн бүртгэлийн сан
              </p>
            </div>
          </div>
          <nav
            className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 p-1"
            aria-label="Үндсэн цэс"
          >
            <Button size="sm" variant="ghost" asChild>
              <Link to="/">
                <LayoutDashboard className="size-4" /> Хянах самбар
              </Link>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/equipment">
                <List className="size-4" /> ХХХА-н ТТ-н бүртгэл
              </Link>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/controllers">
                <Cpu className="size-4" /> DCS/PLC
              </Link>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/rsl">
                <Atom className="size-4" /> RSEL
              </Link>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/cam">
                <Cctv className="size-4" /> CAM
              </Link>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/rcg">
                <RadioTower className="size-4" /> RCG
              </Link>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/gtr">
                <Truck className="size-4" /> GTR
              </Link>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/fas">
                <Flame className="size-4" /> FAS
              </Link>
            </Button>
            <span className={buttonVariants({ size: "sm" })} aria-current="page">
              <Server className="size-4" /> SRV
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        {auth.loading ? null : !auth.user ? (
          <div className="mx-auto max-w-md rounded-xl border bg-card p-8 text-center">
            <Server className="mx-auto size-8 text-primary" aria-hidden />
            <h2 className="mt-3 text-lg font-semibold">ҮТ сервер, станцын бүртгэл</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Сервер, IP хаягийн мэдээлэл агуулдаг тул зөвхөн нэвтэрсэн хэрэглэгчид харагдана.
            </p>
            <Button className="mt-5" asChild>
              <Link to="/auth">
                <LogIn className="size-4" /> Нэвтрэх
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">SRV — ҮТ сервер, станц</h2>
                <p className="text-sm text-muted-foreground">
                  Сервер — дата төвд, SRV админ хариуцна. Ажлын станц, HMI — БҮ-ийн хэсгүүд дээр,
                  ASU инженер хариуцна.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={!shown.length}
                  title={`Шүүлтэд тохирсон ${shown.length} бичлэг, бүх бүлгээр`}
                  onClick={() => downloadCsv("srv", srvToCsv(shown))}
                >
                  <Download className="size-4" /> CSV
                </Button>
                {canEdit(tab) && (
                  <Button
                    onClick={() =>
                      setEditing({
                        grp: tab,
                        kind: SRV_KINDS[tab][tab === "station" ? 1 : 0]!.code,
                        status: "active",
                        location: tab === "station" ? null : "Дата төв",
                      })
                    }
                  >
                    <Plus className="size-4" /> Шинэ бүртгэл
                  </Button>
                )}
              </div>
            </div>

            {q.isError && (
              <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
                Бүртгэл ачаалж чадсангүй: {(q.error as Error).message}
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric
                label="Ажлын станц, HMI"
                value={String(stations.length)}
                note={`${stations.filter((i) => i.kind === "HMI").length} HMI панель · ${stations.filter((i) => i.kind === "OWS").length} операторын станц`}
              />
              <Metric
                label="Физик сервер"
                value={String(servers.length)}
                note={`${servers.filter((i) => i.kind === "HV").length} гипервизор`}
              />
              <Metric
                label="Виртуаль сервер"
                value={String(vms.length)}
                note={
                  vms.length
                    ? `${vms.filter((i) => i.powered_on).length} асаалттай`
                    : "жагсаалт хүлээгдэж байна"
                }
              />
              <Metric
                label="ҮС-ийн дэмжлэг дууссан"
                value={String(expired.length)}
                note={`үйлдвэрлэсэн он дутуу ${noYear}`}
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="relative w-full max-w-md">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Нэр, загвар, ҮС, систем, IP…"
                  aria-label="Хайх"
                  className="pl-9"
                />
              </div>
              <Select value={area} onValueChange={(x) => x && setArea(x)}>
                <SelectTrigger className="w-full sm:w-72" aria-label="Хэсгээр шүүх">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Бүх хэсэг</SelectItem>
                  {SECTION_OPTIONS.map((s) => [
                    <SelectItem key={s.code} value={s.code}>
                      {s.label}
                    </SelectItem>,
                    ...SRV_AREAS.filter(
                      (a) => a.code.startsWith(`${s.code}-`) && !a.code.endsWith("-0"),
                    ).map((a) => (
                      <SelectItem
                        key={a.code}
                        value={a.code}
                        className="pl-6 text-muted-foreground"
                      >
                        {a.label}
                      </SelectItem>
                    )),
                  ])}
                </SelectContent>
              </Select>
              <Select value={system} onValueChange={(x) => x && setSystem(x)}>
                <SelectTrigger className="w-full sm:w-64" aria-label="Харьяалах системээр шүүх">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Бүх систем</SelectItem>
                  {SRV_SYSTEMS.map((s) => (
                    <SelectItem key={s.code} value={s.code}>
                      {s.label}
                    </SelectItem>
                  ))}
                  <SelectItem value={NONE}>Тодорхойгүй</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Tabs value={tab} onValueChange={(v) => setTab(v as SrvGroup)}>
              <TabsList className="h-auto flex-wrap">
                {SRV_GROUPS.map((g) => (
                  <TabsTrigger key={g.code} value={g.code}>
                    {g.label} ({of(g.code).length})
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value="station" className="mt-4">
                <Rows items={of("station")} onOpen={setEditing} cols={STATION_COLS} />
              </TabsContent>
              <TabsContent value="server" className="mt-4">
                <Rows items={of("server")} onOpen={setEditing} cols={SERVER_COLS} />
              </TabsContent>
              <TabsContent value="vm" className="mt-4">
                <Rows items={of("vm")} onOpen={setEditing} cols={VM_COLS} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </main>

      {editing && (
        <ItemDialog
          key={editing.id ?? "new"}
          row={editing}
          all={items}
          canEdit={canEdit(editing.grp ?? "station")}
          canDelete={auth.isAdmin}
          onDelete={(i) => {
            setEditing(null);
            setDeleting(i);
          }}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Бүртгэлийг устгах уу?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-mono font-medium text-foreground">{deleting?.tag}</span> устана.
              Энэ үйлдлийг буцаах боломжгүй.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Болих</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async (e) => {
                e.preventDefault();
                if (!deleting) return;
                const { error } = await supabase
                  .from("ot_computers")
                  .delete()
                  .eq("id", deleting.id);
                if (error) {
                  toast.error(error.message);
                  return;
                }
                toast.success("Бүртгэл устгагдлаа.");
                setDeleting(null);
                refresh();
              }}
            >
              Устгах
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Empty() {
  return (
    <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
      Бүртгэл алга.
    </p>
  );
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

type Col = [string, (i: SrvItem) => React.ReactNode];

const hw = (i: SrvItem) =>
  [
    i.cores !== null && `${i.cores} ${i.grp === "vm" ? "vCPU" : "цөм"}`,
    i.ram_gb !== null && `${i.ram_gb} GB`,
    i.disk_tb !== null && `${i.disk_tb} TB`,
  ]
    .filter(Boolean)
    .join(" · ") || "—";
const year = (i: SrvItem) => {
  const a = srvAge(i);
  return i.year ? <span className="whitespace-nowrap">{`${i.year} (${a} жил)`}</span> : "—";
};
const roleCell = (i: SrvItem) => <span className="block min-w-44 text-xs">{i.role ?? "—"}</span>;

const STATION_COLS: Col[] = [
  ["Төрөл", (i) => srvKindLabel(i)],
  [
    "Байрлал",
    (i) => (
      <span className="block min-w-44">
        <span className="font-mono">{areasOf(i)[0] ?? "—"}</span>
        {mainLabel(i) && ` · ${mainLabel(i)}`}
        <span className="block text-muted-foreground">{i.location ?? "—"}</span>
      </span>
    ),
  ],
  ["Үүрэг / систем", roleCell],
  [
    "Холболт",
    (i) =>
      i.host || i.controllers ? (
        <span className="block min-w-32">
          {i.host && <span className="block">Сервер: {i.host}</span>}
          {i.controllers && <span className="block font-mono">{i.controllers}</span>}
        </span>
      ) : (
        "—"
      ),
  ],
  ["Загвар", (i) => [i.manufacturer, i.model].filter(Boolean).join(" ") || "—"],
  ["Үйлдлийн систем", (i) => <Os os={i.os} />],
  ["Он", year],
  ["Төлөв", (i) => <StatusPill i={i} />],
];
const SERVER_COLS: Col[] = [
  ["Нэр", (i) => i.name ?? "—"],
  ["Төрөл", (i) => srvKindLabel(i)],
  ["Харьяалах систем", (i) => srvSystemLabel(i) ?? "—"],
  ["Үүрэг", roleCell],
  ["Үйлчилдэг хэсэг", (i) => i.serves ?? "—"],
  ["Загвар", (i) => [i.manufacturer, i.model].filter(Boolean).join(" ") || "—"],
  ["Үйлдлийн систем", (i) => <Os os={i.os} />],
  ["Хүчин чадал", hw],
  ["Он", year],
  ["Төлөв", (i) => <StatusPill i={i} />],
];
const VM_COLS: Col[] = [
  ["Нэр", (i) => i.name ?? "—"],
  ["Төрөл", (i) => srvKindLabel(i)],
  ["Хост", (i) => i.host ?? "—"],
  ["Харьяалах систем", (i) => srvSystemLabel(i) ?? "—"],
  ["Үүрэг", roleCell],
  ["Үйлчилдэг хэсэг", (i) => i.serves ?? "—"],
  ["Үйлдлийн систем", (i) => <Os os={i.os} />],
  ["Хүчин чадал", hw],
  ["Асаалттай", (i) => (i.powered_on === null ? "—" : i.powered_on ? "Тийм" : "Үгүй")],
  ["Төлөв", (i) => <StatusPill i={i} />],
];

function Rows({
  items,
  cols,
  onOpen,
}: {
  items: SrvItem[];
  cols: Col[];
  onOpen: (i: SrvItem) => void;
}) {
  if (!items.length) return <Empty />;
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            {["Tag", ...cols.map((c) => c[0])].map((h) => (
              <th key={h} className="whitespace-nowrap px-3 py-2 text-left font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr
              key={i.id}
              className="cursor-pointer border-t align-top hover:bg-muted/40"
              onClick={() => onOpen(i)}
            >
              <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                <button type="button" className="hover:underline">
                  {i.tag}
                </button>
              </td>
              {cols.map(([h, render]) => (
                <td key={h} className="px-3 py-2 text-xs">
                  {render(i)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function F({
  label,
  children,
  wide,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <Label className={`grid gap-1.5 font-normal ${wide ? "sm:col-span-2" : ""}`}>
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </Label>
  );
}

function Pick({
  value,
  onChange,
  options,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  disabled?: boolean;
}) {
  return (
    <Select
      value={value}
      onValueChange={(x) => {
        if (x) onChange(x);
      }}
      disabled={!!disabled}
    >
      <SelectTrigger className="w-full">
        <SelectValue placeholder="Сонгох…" />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, l]) => (
          <SelectItem key={v} value={v}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Таслалаар тусгаарласан жагсаалт: сонгож нэмнэ, гараар ч засна */
function ListInput({
  value,
  onChange,
  options,
  disabled,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  disabled: boolean;
  placeholder: string;
  label: string;
}) {
  const picked = splitList(value);
  const rest = options.filter(([v]) => !picked.includes(v));
  return (
    <div className="grid gap-1.5 sm:col-span-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-2">
        <Input
          className="min-w-48 flex-1"
          aria-label={label}
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
        {!disabled && rest.length > 0 && (
          <Select value="" onValueChange={(x) => x && onChange([...picked, x].join(", "))}>
            <SelectTrigger className="w-full sm:w-52" aria-label={`${label} — жагсаалтаас нэмэх`}>
              <SelectValue placeholder="Жагсаалтаас нэмэх" />
            </SelectTrigger>
            <SelectContent>
              {rest.map(([v, l]) => (
                <SelectItem key={v} value={v}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    </div>
  );
}

const STR = [
  "name",
  "role",
  "location",
  "rack",
  "serves",
  "cluster",
  "host",
  "os",
  "software",
  "controllers",
  "manufacturer",
  "model",
  "serial",
  "cpu",
  "ip",
  "responsible",
  "notes",
  "maintenance_history",
] as const;
type StrKey = (typeof STR)[number];
const NUM = ["cores", "threads", "ram_gb", "disk_tb", "screens", "year"] as const;
type NumKey = (typeof NUM)[number];
/** Select хоосон утга авдаггүй тул "сонгоогүй"-г үүгээр илэрхийлнэ */
const NONE = "-";

function ItemDialog({
  row,
  all,
  canEdit,
  canDelete,
  onDelete,
  onClose,
  onSaved,
}: {
  row: Partial<SrvItem>;
  all: SrvItem[];
  canEdit: boolean;
  canDelete: boolean;
  onDelete: (i: SrvItem) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !row.id;
  const ro = !canEdit;
  const grp = row.grp ?? "station";
  const station = grp === "station";
  const vm = grp === "vm";
  const [v, setV] = useState<Record<StrKey | NumKey, string>>(() => {
    const o = {} as Record<StrKey | NumKey, string>;
    for (const k of [...STR, ...NUM]) o[k] = row[k] == null ? "" : String(row[k]);
    return o;
  });
  const [kind, setKind] = useState(row.kind ?? SRV_KINDS[grp][0]!.code);
  const [section, setSection] = useState(row.section ?? "");
  const [sub, setSub] = useState(row.sub_section ?? "");
  const [main, setMain] = useState(row.main_equipment ?? NONE);
  const [power, setPower] = useState(row.powered_on == null ? NONE : row.powered_on ? "on" : "off");
  const [status, setStatus] = useState(row.status ?? "active");
  const [owner, setOwner] = useState(row.owner_system ?? NONE);
  const [saving, setSaving] = useState(false);
  const set = (k: StrKey | NumKey, val: string) => setV((p) => ({ ...p, [k]: val }));

  const num = (k: NumKey) => {
    const s = v[k].trim().replace(",", ".");
    return s === "" ? null : Number(s);
  };
  const bad = (k: NumKey) => {
    const x = num(k);
    if (x === null) return false;
    if (k === "year") return !(Number.isInteger(x) && x >= 1980 && x <= 2100);
    return !(x >= 0 && (Number.isInteger(x) || k === "ram_gb" || k === "disk_tb"));
  };
  const ipOk =
    !v.ip.trim() || /^\d{1,3}(\.\d{1,3}){3}(\s*,\s*\d{1,3}(\.\d{1,3}){3})*$/.test(v.ip.trim());
  const badAreas = station
    ? []
    : parseServes(v.serves).filter(
        (a) => !SRV_AREAS.some((x) => x.code === a) && !SECTION_OPTIONS.some((s) => s.code === a),
      );

  const place = {
    grp,
    kind,
    section: station ? section || null : null,
    sub_section: station ? sub || null : null,
    main_equipment: station && main !== NONE ? main : null,
    year: vm || bad("year") ? null : num("year"),
  };
  // Угтвар хэвээр бол дугаараа хадгалж, зөвхөн оныг шинэчилнэ
  const prefix = srvTagPrefix(place);
  const kept =
    !isNew && row.tag?.startsWith(prefix)
      ? row.tag.slice(prefix.length).match(/^(\d+)(?:-|$)/)?.[1]
      : undefined;
  const tag = kept
    ? vm
      ? `${prefix}${kept}`
      : `${prefix}${kept}-${place.year ?? "0000"}`
    : buildSrvTag(
        place,
        all.filter((i) => i.id !== row.id).map((i) => i.tag),
      );
  const ready =
    (!station || (!!section && !!sub)) &&
    (!vm || !!v.name.trim()) &&
    ipOk &&
    !badAreas.length &&
    !NUM.some(bad);

  const mains = mainEquipmentOptions(section, sub);
  const plcs = useControllers(station);
  // Станцын хэсэгт үйлчилдэг сервер, тухайн хэсгийн контроллер жагсаалтын эхэнд
  const here = `${section}-${sub}`;
  const serverOptions = all
    .filter((i) => i.grp !== "station" && i.name && i.kind !== "HV" && i.kind !== "STO")
    .sort((a, b) => Number(inArea(b, here)) - Number(inArea(a, here)))
    .map((i): [string, string] => [i.name!, i.serves ? `${i.name} (${i.serves})` : i.name!]);
  const near = (c: { section: string; sub_section: string | null }) =>
    Number(c.section === section) + Number(c.section === section && c.sub_section === sub);
  const plcOptions = [...(plcs.data ?? [])]
    .sort((a, b) => near(b) - near(a) || a.tag.localeCompare(b.tag))
    .map((c): [string, string] => [c.tag, c.tag]);
  const dependents = isNew ? [] : dependentsOf(row as SrvItem, all);
  const hosts = [
    ...new Set(
      all
        .filter((i) => i.grp === "server")
        .flatMap((i) => [i.kind === "HV" || i.kind === "VMS" ? i.name : null, i.cluster]),
    ),
  ].filter((x): x is string => !!x && x !== "Standalone");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || ro) return;
    setSaving(true);
    const s = (k: StrKey) => v[k].trim() || null;
    const payload = {
      tag,
      ...place,
      name: s("name"),
      owner_system: station || owner === NONE ? null : owner,
      role: s("role"),
      location: s("location"),
      rack: s("rack"),
      serves: station ? null : parseServes(v.serves).join(", ") || null,
      cluster: s("cluster"),
      host: s("host"),
      powered_on: power === NONE ? null : power === "on",
      os: s("os"),
      software: s("software"),
      controllers: s("controllers"),
      manufacturer: canonicalVendor(v.manufacturer),
      model: s("model"),
      serial: s("serial"),
      cpu: s("cpu"),
      cores: num("cores"),
      threads: num("threads"),
      ram_gb: num("ram_gb"),
      disk_tb: num("disk_tb"),
      screens: num("screens"),
      ip: s("ip"),
      status,
      responsible: s("responsible"),
      notes: s("notes"),
      maintenance_history: s("maintenance_history"),
    };
    const { error } = isNew
      ? await supabase.from("ot_computers").insert(payload)
      : await supabase.from("ot_computers").update(payload).eq("id", row.id!);
    setSaving(false);
    if (error) {
      toast.error(
        error.code === "23505"
          ? "Ийм Tag аль хэдийн бүртгэгдсэн байна."
          : error.code === "42501" || /row-level security/i.test(error.message)
            ? "Сервер, станцын бүртгэл засах эрх танд байхгүй байна."
            : "Хадгалахад алдаа гарлаа: " + error.message,
      );
      return;
    }
    toast.success(isNew ? "Бүртгэл нэмэгдлээ." : "Хадгалагдлаа.");
    onSaved();
  };

  const In = (k: StrKey, ph = "", invalid = false, list?: string) => (
    <Input
      value={v[k]}
      disabled={ro}
      placeholder={ph}
      list={list}
      className={invalid ? "border-destructive" : ""}
      onChange={(e) => set(k, e.target.value)}
    />
  );
  const Nu = (k: NumKey, ph = "") => (
    <Input
      value={v[k]}
      disabled={ro}
      inputMode="decimal"
      placeholder={ph}
      className={bad(k) ? "border-destructive" : ""}
      onChange={(e) => set(k, e.target.value)}
    />
  );

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-mono">
            {isNew ? `Шинэ: ${SRV_GROUPS.find((g) => g.code === grp)!.label}` : row.tag}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Төрөл">
              <Pick
                value={kind}
                onChange={setKind}
                disabled={ro}
                options={SRV_KINDS[grp].map((k) => [k.code, k.label])}
              />
            </F>
            <F label="Tag">
              <div className="flex h-9 items-center truncate rounded-md border bg-muted/50 px-3 font-mono text-sm">
                {!station || (section && sub) ? tag : "…"}
              </div>
            </F>
            {station && (
              <>
                <F label="Хэсэг">
                  <Pick
                    value={section}
                    onChange={(x) => {
                      setSection(x);
                      const subs = SUB_SECTIONS[x] ?? [];
                      setSub(subs.length === 1 ? subs[0]!.code : "");
                      setMain(NONE);
                    }}
                    disabled={ro}
                    options={SECTION_OPTIONS.map((s) => [s.code, s.label])}
                  />
                </F>
                <F label="Дэд хэсэг">
                  <Pick
                    value={sub}
                    onChange={(x) => {
                      setSub(x);
                      setMain(NONE);
                    }}
                    disabled={ro || !section}
                    options={(SUB_SECTIONS[section] ?? []).map((s) => [
                      s.code,
                      s.label === "0" ? "Ерөнхий" : `${s.code} — ${s.label}`,
                    ])}
                  />
                </F>
                <F label="Үндсэн тоног төхөөрөмж">
                  <Pick
                    value={main}
                    onChange={setMain}
                    disabled={ro || !sub}
                    options={[
                      [NONE, "Секц ерөнхий"],
                      ...mains.map((m): [string, string] => [m.code, `${m.code} — ${m.label}`]),
                    ]}
                  />
                </F>
              </>
            )}
            <F label={vm ? "VM нэр" : "Нэр (hostname)"}>{In("name", vm ? "ecs-hist-01" : "")}</F>
            {!station && (
              <F label="Харьяалах систем">
                <Pick
                  value={owner}
                  onChange={setOwner}
                  disabled={ro}
                  options={[
                    [NONE, "Тодорхойгүй"],
                    ...SRV_SYSTEMS.map((s): [string, string] => [s.code, s.label]),
                  ]}
                />
              </F>
            )}
            <F label={station ? "Үүрэг / систем" : "Үүрэг"} wide>
              {In("role", "НБХ 5-р секцийн процессийн удирдлага")}
            </F>
            {vm && (
              <>
                <F label="Хост эсвэл кластер">
                  {In("host", "pcs-esxi-15", false, "srv-hosts")}
                  <datalist id="srv-hosts">
                    {hosts.map((h) => (
                      <option key={h} value={h} />
                    ))}
                  </datalist>
                </F>
                <F label="Асаалттай эсэх">
                  <Pick
                    value={power}
                    onChange={setPower}
                    disabled={ro}
                    options={[
                      [NONE, "Тодорхойгүй"],
                      ["on", "Асаалттай"],
                      ["off", "Унтраалттай"],
                    ]}
                  />
                </F>
              </>
            )}
            {!vm && (
              <F label={station ? "Байрлал (өрөө, шкаф)" : "Байрлал"}>
                {In("location", station ? "НБХ-н операторын өрөө" : "Дата төв")}
              </F>
            )}
            {grp === "server" && <F label="Rack (U)">{In("rack", "OT A01 (12)")}</F>}
            {!station && (
              <F
                label={
                  badAreas.length
                    ? `Буруу код: ${badAreas.join(", ")}`
                    : "Үйлчилдэг хэсэг (таслалаар)"
                }
              >
                {In("serves", "IFO-S5, IFO-S6", !!badAreas.length)}
              </F>
            )}
            {grp === "server" && <F label="Кластер">{In("cluster", "OT Cluster")}</F>}
            <F label="Үйлдлийн систем">
              {In("os", station ? "Windows 10 IoT Enterprise LTSC 2021" : "Windows Server 2022")}
            </F>
            {station && (
              <>
                <F label="HMI / SCADA програм">{In("software", "FLSmidth ECS")}</F>
                <F label="Дэлгэцийн тоо">{Nu("screens")}</F>
              </>
            )}
            {!vm && (
              <>
                <F label="Үйлдвэрлэгч">{In("manufacturer", "Dell")}</F>
                <F label="Загвар">{In("model", station ? "Precision 5860" : "PowerEdge R760")}</F>
                <F label={station ? "Сериал №" : "Service Tag"}>{In("serial")}</F>
                <F label="Үйлдвэрлэсэн он">{Nu("year", "2024")}</F>
              </>
            )}
            {grp === "server" && (
              <>
                <F label="CPU" wide>
                  {In("cpu")}
                </F>
                <F label="Нийт thread">{Nu("threads")}</F>
              </>
            )}
            {!station && (
              <>
                <F label={vm ? "vCPU" : "Нийт цөм"}>{Nu("cores")}</F>
                <F label="RAM, GB">{Nu("ram_gb")}</F>
                <F label={vm ? "Диск, TB" : "Диск (RAID дараа), TB"}>{Nu("disk_tb")}</F>
              </>
            )}
            {station && (
              <>
                <ListInput
                  label="Холбогдсон сервер (DCS серверээр дамжих станц)"
                  value={v.host}
                  onChange={(x) => set("host", x)}
                  options={serverOptions}
                  disabled={ro}
                  placeholder="ecs5271svr01, ecs5271svr02"
                />
                <ListInput
                  label="Холбогдсон контроллер (PLC-тэй шууд холбогдох станц)"
                  value={v.controllers}
                  onChange={(x) => set("controllers", x)}
                  options={plcOptions}
                  disabled={ro}
                  placeholder="ASU-FSO-CC-PF1-PLC"
                />
              </>
            )}
            <F label="IP хаяг">{In("ip", "", !ipOk)}</F>
            <F label="Төлөв">
              <Pick
                value={status}
                onChange={setStatus}
                disabled={ro}
                options={SRV_STATUSES.map((s) => [s.code, s.label])}
              />
            </F>
            <F label="Хариуцагч">{In("responsible", "Автоматикийн инженер")}</F>
            <F label="Тэмдэглэл (нэвтрэх нэр, нууц үг бичихгүй)" wide>
              <Textarea
                rows={2}
                value={v.notes}
                disabled={ro}
                onChange={(e) => set("notes", e.target.value)}
              />
            </F>
            <F label="Засвар үйлчилгээний түүх" wide>
              <Textarea
                rows={3}
                value={v.maintenance_history}
                disabled={ro}
                onChange={(e) => set("maintenance_history", e.target.value)}
              />
            </F>
          </div>
          {!station && !isNew && (
            <section className="rounded-lg border bg-muted/30 p-3 text-sm">
              <h3 className="font-medium">Энэ серверээс хамаарах ({dependents.length})</h3>
              {dependents.length ? (
                <ul className="mt-1 space-y-0.5 text-xs">
                  {dependents.map((d) => (
                    <li key={d.id}>
                      <span className="font-mono">{d.tag}</span> ·{" "}
                      {d.role ?? d.location ?? srvKindLabel(d)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">Холбогдсон станц, VM алга.</p>
              )}
            </section>
          )}
          <div className="flex flex-wrap justify-between gap-2">
            {canDelete && !isNew ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={() => onDelete(row as SrvItem)}
              >
                <Trash2 className="size-4" /> Устгах
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
                {ro ? "Хаах" : "Болих"}
              </Button>
              {!ro && (
                <Button type="submit" disabled={!ready || saving}>
                  Хадгалах
                </Button>
              )}
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
