import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  RadioTower,
  Atom,
  Cctv,
  ChevronDown,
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
  Flame,
  Server,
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
import { supabase } from "@/integrations/supabase/client";
import {
  CAM_KINDS,
  CAM_STATUSES,
  NETWORKS,
  buildCamTag,
  channelsFromModel,
  isRecorder,
  kindLabel,
  spareChannels,
  wear,
  type CamItem,
  type CamKind,
  camToCsv,
} from "@/lib/cam";
import { downloadCsv } from "@/lib/csv";
import { canonicalVendor } from "@/lib/equipment";
import { OWNER_UNITS, ownerName } from "@/lib/owners";

export const Route = createFileRoute("/cam")({
  head: () => ({
    meta: [
      { title: "CAM — Камер, бичигч | ХМТАЦ ҮТ" },
      {
        name: "description",
        content: "Камер, бичигчийн тоног төхөөрөмжийн бүртгэл (CAM эрхлэгч).",
      },
    ],
  }),
  component: CamPage,
});

const statusLabel = (s: string) => CAM_STATUSES.find((x) => x.code === s)?.label ?? s;
const fmtPct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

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

function NetPill({ net }: { net: string | null }) {
  if (net === "DSS") return <Pill tone="info">DSS</Pill>;
  if (net === "LOCAL") return <Pill tone="warn">дотоод</Pill>;
  return <Pill tone="muted">сүлжээ —</Pill>;
}

function StatusPill({ i }: { i: CamItem }) {
  return i.status === "active" ? (
    <Pill tone="ok">ажиллаж байна</Pill>
  ) : (
    <Pill tone="muted">{statusLabel(i.status)}</Pill>
  );
}

/** Сувгийн ачаалал: ногоон < 80%, улбар < 100%, улаан ≥ 100% */
function ChannelBar({ i }: { i: CamItem }) {
  const sp = spareChannels(i);
  if (i.channels === null)
    return (
      <p className="text-xs text-muted-foreground">
        Суваг: {i.cameras ?? "—"} камер · багтаамж тодорхойгүй
      </p>
    );
  const load = i.cameras === null ? 0 : i.cameras / i.channels;
  const color = load >= 1 ? "bg-destructive" : load >= 0.8 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span>
          Суваг {i.cameras ?? "—"} / {i.channels}
        </span>
        <span
          className={
            sp !== null && sp < 0 ? "font-medium text-destructive" : "text-muted-foreground"
          }
        >
          {sp === null ? "" : sp < 0 ? `${-sp} хэтэрсэн` : `${sp} сул`}
        </span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-muted" aria-hidden>
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${Math.min(100, load * 100)}%` }}
        />
      </div>
    </div>
  );
}

function CamPage() {
  const auth = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"rec" | "cam" | "oth">("rec");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Partial<CamItem> | null>(null);
  const [deleting, setDeleting] = useState<CamItem | null>(null);
  const [closed, setClosed] = useState<Set<string>>(new Set());

  const q = useQuery({
    queryKey: ["cam-items"],
    enabled: !!auth.user,
    queryFn: async () => {
      const { data, error } = await supabase.from("cam_equipment").select("*").order("tag");
      if (error) throw error;
      return (data ?? []) as CamItem[];
    },
  });
  const items = useMemo(() => q.data ?? [], [q.data]);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["cam-items"] });

  const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter(
    (i) =>
      !terms.length ||
      terms.every((t) =>
        [
          i.tag,
          i.location,
          i.model,
          i.manufacturer,
          i.ip,
          i.serial,
          i.owner_code,
          ownerName(i.owner_code),
          i.notes,
          i.maintenance_history,
        ]
          .join(" ")
          .toLowerCase()
          .includes(t),
      ),
  );

  const recorders = items.filter((i) => isRecorder(i.kind));
  const camSum = items.reduce((s, i) => s + (i.cameras ?? 0), 0);
  const capSum = recorders.reduce((s, i) => s + (i.channels ?? 0), 0);
  const spareSum = recorders.reduce((s, i) => s + Math.max(0, spareChannels(i) ?? 0), 0);
  const dssCams = items
    .filter((i) => i.network === "DSS")
    .reduce((s, i) => s + (i.cameras ?? 0), 0);

  const toggle = (code: string) =>
    setClosed((p) => {
      const n = new Set(p);
      if (n.has(code)) n.delete(code);
      else n.add(code);
      return n;
    });

  const owners = OWNER_UNITS.filter((o) => shown.some((i) => i.owner_code === o.code));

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
            <span className={buttonVariants({ size: "sm" })} aria-current="page">
              <Cctv className="size-4" /> CAM
            </span>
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
            <Button size="sm" variant="ghost" asChild>
              <Link to="/srv">
                <Server className="size-4" /> SRV
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        {auth.loading ? null : !auth.user ? (
          <div className="mx-auto max-w-md rounded-xl border bg-card p-8 text-center">
            <Cctv className="mx-auto size-8 text-primary" aria-hidden />
            <h2 className="mt-3 text-lg font-semibold">Камер, бичигчийн бүртгэл</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              IP хаяг агуулдаг тул зөвхөн нэвтэрсэн хэрэглэгчид харагдана.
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
                <h2 className="text-xl font-semibold tracking-tight">CAM — камер, бичигч</h2>
                <p className="text-sm text-muted-foreground">
                  Тоног төхөөрөмжийн бүртгэл. Төлөв хянах, гэмтэл, тайлан — camreg системд.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={!shown.length}
                  title={`Хайлтад тохирсон ${shown.length} бичлэг, бүх төрлөөр`}
                  onClick={() => downloadCsv("cam", camToCsv(shown))}
                >
                  <Download className="size-4" /> CSV
                </Button>
                {auth.canEditCam && (
                  <Button
                    onClick={() =>
                      setEditing({
                        kind: tab === "cam" ? "CAM" : tab === "oth" ? "VW" : "NVR",
                        status: "active",
                        network: "DSS",
                      })
                    }
                  >
                    <Plus className="size-4" /> Шинэ бүртгэл
                  </Button>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric
                label="Бичигч (NVR, IVSS)"
                value={String(recorders.length)}
                note={`${items.filter((i) => i.kind === "CAM").length} IP камер шууд холбогдсон`}
              />
              <Metric
                label="Холбогдсон камер"
                value={camSum.toLocaleString("mn-MN")}
                note={`${OWNER_UNITS.filter((o) => items.some((i) => i.owner_code === o.code)).length} эзэмшигч нэгж`}
              />
              <Metric
                label="Сул суваг"
                value={spareSum.toLocaleString("mn-MN")}
                note={`нийт ${capSum.toLocaleString("mn-MN")} сувгаас`}
              />
              <Metric
                label="DSS-д холбогдсон"
                value={fmtPct(camSum ? dssCams / camSum : null)}
                note={`${dssCams.toLocaleString("mn-MN")} камер`}
              />
            </div>

            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Байршил, загвар, IP, OF, NVR5864…"
                className="pl-9"
              />
            </div>

            <Tabs value={tab} onValueChange={(v) => setTab(v as "rec" | "cam" | "oth")}>
              <TabsList className="flex-wrap">
                <TabsTrigger value="rec">Бичигч</TabsTrigger>
                <TabsTrigger value="cam">IP камер</TabsTrigger>
                <TabsTrigger value="oth">Бусад</TabsTrigger>
              </TabsList>

              <TabsContent value="rec" className="mt-4 space-y-3">
                {owners
                  .filter((o) => shown.some((i) => i.owner_code === o.code && isRecorder(i.kind)))
                  .map((o) => {
                    const list = shown.filter((i) => i.owner_code === o.code && isRecorder(i.kind));
                    const cams = list.reduce((s, i) => s + (i.cameras ?? 0), 0);
                    const open = !closed.has(o.code);
                    return (
                      <section key={o.code} className="rounded-xl border bg-card">
                        <button
                          type="button"
                          onClick={() => toggle(o.code)}
                          aria-expanded={open}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                        >
                          <span className="text-sm font-semibold">
                            <span className="font-mono">{o.code}</span> · {o.name}
                          </span>
                          <span className="flex items-center gap-2 text-xs text-muted-foreground">
                            {list.length} бичигч · {cams} камер
                            <ChevronDown
                              className={`size-4 transition-transform ${open ? "" : "-rotate-90"}`}
                            />
                          </span>
                        </button>
                        {open && (
                          <div className="grid gap-2 border-t p-3 sm:grid-cols-2 lg:grid-cols-3">
                            {list.map((i) => (
                              <RecorderCard key={i.id} i={i} onOpen={() => setEditing(i)} />
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })}
                {!shown.some((i) => isRecorder(i.kind)) && <Empty />}
              </TabsContent>

              <TabsContent value="cam" className="mt-4">
                <DeviceTable items={shown.filter((i) => i.kind === "CAM")} onOpen={setEditing} />
              </TabsContent>

              <TabsContent value="oth" className="mt-4">
                <DeviceTable
                  items={shown.filter((i) => !isRecorder(i.kind) && i.kind !== "CAM")}
                  onOpen={setEditing}
                  showKind
                />
              </TabsContent>
            </Tabs>
          </>
        )}
      </main>

      {editing && (
        <ItemDialog
          row={editing}
          all={items}
          canEdit={auth.canEditCam}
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
                  .from("cam_equipment")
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

function RecorderCard({ i, onOpen }: { i: CamItem; onOpen: () => void }) {
  const w = wear(i);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="min-w-0 rounded-lg border p-2.5 text-left text-xs hover:bg-muted/40"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{i.location ?? "—"}</span>
          <span className="block truncate text-muted-foreground">{i.model ?? i.kind}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <StatusPill i={i} />
          <NetPill net={i.network} />
        </span>
      </div>
      <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
        {i.tag} · {i.manufacturer ?? "үйлдвэрлэгч —"}
      </p>
      <div className="mt-2">
        <ChannelBar i={i} />
      </div>
      <div className="mt-1.5 flex items-baseline justify-between">
        <span className="font-mono text-[11px]">
          {i.ip ? `${i.ip}${i.port ? `:${i.port}` : ""}` : "IP —"}
        </span>
        <span
          className={
            w !== null && w >= 1 ? "font-medium text-destructive" : "text-muted-foreground"
          }
        >
          {i.year ?? "он —"}
          {w !== null && w >= 1 ? " · хугацаа хэтэрсэн" : ""}
        </span>
      </div>
    </button>
  );
}

function DeviceTable({
  items,
  onOpen,
  showKind,
}: {
  items: CamItem[];
  onOpen: (i: CamItem) => void;
  showKind?: boolean;
}) {
  if (!items.length) return <Empty />;
  const th = "px-3 py-2 text-left font-medium";
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            <th className={th}>Tag</th>
            <th className={th}>Эзэмшигч</th>
            <th className={th}>Байршил</th>
            {showKind && <th className={th}>Төрөл</th>}
            <th className={th}>Загвар</th>
            <th className={th}>IP</th>
            <th className={th}>Сүлжээ</th>
            <th className={th}>Он</th>
            <th className={th}>Төлөв</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr
              key={i.id}
              className="cursor-pointer border-t hover:bg-muted/40"
              onClick={() => onOpen(i)}
            >
              <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{i.tag}</td>
              <td className="px-3 py-2 text-xs">{ownerName(i.owner_code)}</td>
              <td className="px-3 py-2">{i.location ?? "—"}</td>
              {showKind && <td className="px-3 py-2 text-xs">{kindLabel(i.kind)}</td>}
              <td className="px-3 py-2 text-xs">{i.model ?? "—"}</td>
              <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                {i.ip ? `${i.ip}${i.port ? `:${i.port}` : ""}` : "—"}
              </td>
              <td className="px-3 py-2">
                <NetPill net={i.network} />
              </td>
              <td className="px-3 py-2">{i.year ?? "—"}</td>
              <td className="px-3 py-2">
                <StatusPill i={i} />
              </td>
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

const STR = [
  "location",
  "manufacturer",
  "model",
  "ip",
  "serial",
  "notes",
  "maintenance_history",
] as const;
type StrKey = (typeof STR)[number];

function ItemDialog({
  row,
  all,
  canEdit,
  canDelete,
  onDelete,
  onClose,
  onSaved,
}: {
  row: Partial<CamItem>;
  all: CamItem[];
  canEdit: boolean;
  canDelete: boolean;
  onDelete: (i: CamItem) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !row.id;
  const ro = !canEdit;
  const [v, setV] = useState<Record<StrKey, string>>(() => {
    const o = {} as Record<StrKey, string>;
    for (const k of STR) o[k] = (row[k] as string | null | undefined) ?? "";
    return o;
  });
  const [kind, setKind] = useState<CamKind>((row.kind as CamKind) ?? "NVR");
  const [owner, setOwner] = useState(row.owner_code ?? "");
  const [network, setNetwork] = useState(row.network ?? "DSS");
  const [status, setStatus] = useState(row.status ?? "active");
  const [channels, setChannels] = useState(row.channels != null ? String(row.channels) : "");
  const [cameras, setCameras] = useState(row.cameras != null ? String(row.cameras) : "");
  const [port, setPort] = useState(row.port != null ? String(row.port) : "");
  const [year, setYear] = useState(row.year ? String(row.year) : "");
  const [saving, setSaving] = useState(false);
  const set = (k: StrKey, val: string) => setV((p) => ({ ...p, [k]: val }));

  const yr = /^\d{4}$/.test(year) ? Number(year) : null;
  const ipOk = !v.ip.trim() || /^\d{1,3}(\.\d{1,3}){3}$/.test(v.ip.trim());
  const prefix = `CAM-${owner}-${kind}`;
  // Ижил эзэмшигч, төрөл бол дугаараа хадгалж зөвхөн оныг солино
  const keep = !isNew && row.tag?.startsWith(prefix);
  const tag = keep
    ? `${row.tag!.slice(0, row.tag!.lastIndexOf("-"))}-${yr ?? "0000"}`
    : buildCamTag(
        { owner_code: owner, kind, year: yr },
        all.filter((i) => i.id !== row.id).map((i) => i.tag),
      );
  const ready = !!owner && !!kind && ipOk && (!year || !!yr);
  const num = (s: string) => (s.trim() === "" ? null : Math.max(0, Math.round(Number(s))));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || ro) return;
    setSaving(true);
    const s = (k: StrKey) => v[k].trim() || null;
    const payload = {
      tag,
      kind,
      owner_code: owner,
      location: s("location"),
      manufacturer: canonicalVendor(v.manufacturer),
      model: s("model"),
      channels: isRecorder(kind) ? num(channels) : null,
      cameras: num(cameras),
      ip: s("ip"),
      port: num(port),
      network,
      year: yr,
      serial: s("serial"),
      status,
      notes: s("notes"),
      maintenance_history: s("maintenance_history"),
    };
    const { error } = isNew
      ? await supabase.from("cam_equipment").insert(payload)
      : await supabase.from("cam_equipment").update(payload).eq("id", row.id!);
    setSaving(false);
    if (error) {
      toast.error(
        error.code === "23505"
          ? "Ийм Tag аль хэдийн бүртгэгдсэн байна."
          : error.code === "42501" || /row-level security/i.test(error.message)
            ? "CAM бүртгэл засах эрх танд байхгүй байна."
            : "Хадгалахад алдаа гарлаа: " + error.message,
      );
      return;
    }
    toast.success(isNew ? "Бүртгэл нэмэгдлээ." : "Хадгалагдлаа.");
    onSaved();
  };

  const In = (k: StrKey, ph = "") => (
    <Input value={v[k]} disabled={ro} placeholder={ph} onChange={(e) => set(k, e.target.value)} />
  );

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-mono">{isNew ? "Шинэ бүртгэл" : row.tag}</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Эзэмшигч нэгж">
              <Pick
                value={owner}
                onChange={setOwner}
                disabled={ro}
                options={OWNER_UNITS.map((o) => [o.code, `${o.code} — ${o.name}`])}
              />
            </F>
            <F label="Төрөл">
              <Pick
                value={kind}
                onChange={(x) => setKind(x as CamKind)}
                disabled={ro}
                options={CAM_KINDS.map((k) => [k.code, k.label])}
              />
            </F>
            <F label="Tag">
              <div className="flex h-9 items-center rounded-md border bg-muted/50 px-3 font-mono text-sm">
                {owner ? tag : "…"}
              </div>
            </F>
            <F label="Байршил / нэр">{In("location", "Nogoon zaal")}</F>
            <F label="Үйлдвэрлэгч">{In("manufacturer", "Dahua")}</F>
            <F label="Загвар">
              <Input
                value={v.model}
                disabled={ro}
                placeholder="DHI-NVR5864-16P-4KS2E"
                onChange={(e) => {
                  set("model", e.target.value);
                  const ch = channelsFromModel(e.target.value);
                  if (ch && !channels) setChannels(String(ch));
                }}
              />
            </F>
            {isRecorder(kind) && (
              <F label="Сувгийн багтаамж">
                <Input
                  value={channels}
                  disabled={ro}
                  type="number"
                  min={0}
                  onChange={(e) => setChannels(e.target.value)}
                />
              </F>
            )}
            <F label={isRecorder(kind) ? "Холбогдсон камер" : "Камерын тоо"}>
              <Input
                value={cameras}
                disabled={ro}
                type="number"
                min={0}
                onChange={(e) => setCameras(e.target.value)}
              />
            </F>
            <F label="IP хаяг">
              <Input
                value={v.ip}
                disabled={ro}
                placeholder="10.182.13.11"
                className={ipOk ? "" : "border-destructive"}
                onChange={(e) => set("ip", e.target.value)}
              />
            </F>
            <F label="Порт">
              <Input
                value={port}
                disabled={ro}
                type="number"
                min={0}
                placeholder="—"
                onChange={(e) => setPort(e.target.value)}
              />
            </F>
            <F label="Сүлжээ">
              <Pick
                value={network}
                onChange={setNetwork}
                disabled={ro}
                options={NETWORKS.map((n) => [n.code, n.label])}
              />
            </F>
            <F label="Ашиглалтад орсон он">
              <Input
                value={year}
                disabled={ro}
                inputMode="numeric"
                placeholder="2022"
                className={year && !yr ? "border-destructive" : ""}
                onChange={(e) => setYear(e.target.value)}
              />
            </F>
            <F label="Сериал №">{In("serial")}</F>
            <F label="Төлөв">
              <Pick
                value={status}
                onChange={setStatus}
                disabled={ro}
                options={CAM_STATUSES.map((s) => [s.code, s.label])}
              />
            </F>
            <F label="Тэмдэглэл" wide>
              <Textarea
                value={v.notes}
                disabled={ro}
                rows={2}
                onChange={(e) => set("notes", e.target.value)}
              />
            </F>
            <F label="Засвар үйлчилгээний түүх" wide>
              <Textarea
                value={v.maintenance_history}
                disabled={ro}
                rows={2}
                placeholder="YYYY-MM-DD — хийсэн ажил"
                onChange={(e) => set("maintenance_history", e.target.value)}
              />
            </F>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              {!isNew && canDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => onDelete(row as CamItem)}
                >
                  <Trash2 className="size-4" /> Устгах
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
                {ro ? "Хаах" : "Болих"}
              </Button>
              {!ro && (
                <Button type="submit" disabled={!ready || saving}>
                  {saving ? "Хадгалж байна…" : "Хадгалах"}
                </Button>
              )}
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
