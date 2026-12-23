import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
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
  RadioTower,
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
import { canonicalVendor } from "@/lib/equipment";
import { OWNER_UNITS, ownerName } from "@/lib/owners";
import {
  CONFIG_FIELDS,
  CONFIG_PLACEHOLDER,
  RCG_KINDS,
  RCG_STATUSES,
  SUB_UNITS,
  SYSTEMS,
  buildRcgTag,
  isDigital,
  isFixed,
  kindShort,
  rcgPrefix,
  subName,
  wear,
  type ConfigKey,
  type RcgConfig,
  type RcgItem,
  type RcgKind,
  rcgToCsv,
} from "@/lib/rcg";
import { downloadCsv } from "@/lib/csv";

export const Route = createFileRoute("/rcg")({
  head: () => ({
    meta: [
      { title: "RCG — Радио холбоо | ХМТАЦ ҮТ" },
      { name: "description", content: "Радио холбооны тоног төхөөрөмжийн бүртгэл (RCG эрхлэгч)." },
    ],
  }),
  component: RcgPage,
});

const statusLabel = (s: string) => RCG_STATUSES.find((x) => x.code === s)?.label ?? s;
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

function StatusPill({ i }: { i: RcgItem }) {
  return i.status === "active" ? (
    <Pill tone="ok">ажиллаж байна</Pill>
  ) : (
    <Pill tone="muted">{statusLabel(i.status)}</Pill>
  );
}

function SystemPill({ s }: { s: string | null }) {
  if (!s) return <span className="text-xs text-muted-foreground">—</span>;
  return <Pill tone={isDigital(s) ? "info" : "warn"}>{s}</Pill>;
}

function RcgPage() {
  const auth = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"mobile" | "fixed">("mobile");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Partial<RcgItem> | null>(null);
  const [deleting, setDeleting] = useState<RcgItem | null>(null);
  const [closed, setClosed] = useState<Set<string>>(new Set());

  const q = useQuery({
    queryKey: ["rcg-items"],
    enabled: !!auth.user,
    queryFn: async () => {
      const { data, error } = await supabase.from("rcg_equipment").select("*").order("tag");
      if (error) throw error;
      return (data ?? []) as RcgItem[];
    },
  });
  const items = useMemo(() => q.data ?? [], [q.data]);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["rcg-items"] });
    void qc.invalidateQueries({ queryKey: ["rcg-config"] });
  };

  const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter(
    (i) =>
      !terms.length ||
      terms.every((t) =>
        [
          i.tag,
          i.model,
          i.manufacturer,
          i.serial,
          i.holder,
          i.location,
          i.system,
          i.mode,
          i.owner_code,
          ownerName(i.owner_code),
          subName(i.owner_code, i.sub_unit),
          i.notes,
          i.maintenance_history,
        ]
          .join(" ")
          .toLowerCase()
          .includes(t),
      ),
  );

  const radios = items.filter((i) => !isFixed(i.kind));
  const digital = radios.filter((i) => isDigital(i.system)).length;
  const fixed = items.filter((i) => isFixed(i.kind));
  const noSerial = items.filter((i) => !i.serial).length;

  const toggle = (code: string) =>
    setClosed((p) => {
      const n = new Set(p);
      if (n.has(code)) n.delete(code);
      else n.add(code);
      return n;
    });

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
            <span className={buttonVariants({ size: "sm" })} aria-current="page">
              <RadioTower className="size-4" /> RCG
            </span>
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
            <RadioTower className="mx-auto size-8 text-primary" aria-hidden />
            <h2 className="mt-3 text-lg font-semibold">Радио холбооны бүртгэл</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Зөвхөн нэвтэрсэн хэрэглэгчид харагдана.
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
                <h2 className="text-xl font-semibold tracking-tight">RCG — радио холбоо</h2>
                <p className="text-sm text-muted-foreground">
                  ХДХ-ийн радио холбооны групп. Гар, машины станцыг эзэмшигч цех, нэгжээр бүртгэнэ.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={!shown.length}
                  title={`Хайлтад тохирсон ${shown.length} бичлэг. Тохиргооны (ISSI, давтамж) мэдээлэл орохгүй.`}
                  onClick={() => downloadCsv("rcg", rcgToCsv(shown))}
                >
                  <Download className="size-4" /> CSV
                </Button>
                {auth.canEditRcg && (
                  <Button
                    onClick={() =>
                      setEditing({
                        kind: tab === "fixed" ? "BS" : "PR",
                        status: "active",
                        system: "Tetra",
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
                label="Гар, машины станц"
                value={String(radios.length)}
                note={`гар ${radios.filter((i) => i.kind === "PR").length} · машины ${radios.filter((i) => i.kind === "MR").length}`}
              />
              <Metric
                label="Тоон станц"
                value={fmtPct(radios.length ? digital / radios.length : null)}
                note={`${digital} тоон (Tetra, DMR, NXDN) · ${radios.length - digital} аналог`}
              />
              <Metric
                label="Суурин станц, дамжуулагч"
                value={String(fixed.length)}
                note={`суурин ${fixed.filter((i) => i.kind === "BS").length} · дамжуулагч ${fixed.filter((i) => i.kind === "RP").length}`}
              />
              <Metric
                label="Сериал бөглөөгүй"
                value={String(noSerial)}
                note={`нийт ${items.length} бүртгэлээс`}
                tone={noSerial ? "warn" : undefined}
              />
            </div>

            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="MTP3550, OF, НБХ, сериал, хариуцагч…"
                className="pl-9"
              />
            </div>

            <Tabs value={tab} onValueChange={(v) => setTab(v as "mobile" | "fixed")}>
              <TabsList className="flex-wrap">
                <TabsTrigger value="mobile">Гар ба машины станц</TabsTrigger>
                <TabsTrigger value="fixed">Суурин станц, дамжуулагч</TabsTrigger>
              </TabsList>

              <TabsContent value="mobile" className="mt-4 space-y-3">
                {OWNER_UNITS.filter((o) =>
                  shown.some((i) => i.owner_code === o.code && !isFixed(i.kind)),
                ).map((o) => {
                  const list = shown.filter((i) => i.owner_code === o.code && !isFixed(i.kind));
                  const open = !closed.has(o.code);
                  const subs = SUB_UNITS[o.code] ?? [];
                  const groups: [string | null, RcgItem[]][] = [
                    ...subs.map(
                      (s) =>
                        [s.code, list.filter((i) => i.sub_unit === s.code)] as [string, RcgItem[]],
                    ),
                    [
                      null,
                      list.filter((i) => !i.sub_unit || !subs.some((s) => s.code === i.sub_unit)),
                    ],
                  ];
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
                          гар {list.filter((i) => i.kind === "PR").length} · машины{" "}
                          {list.filter((i) => i.kind === "MR").length}
                          <ChevronDown
                            className={`size-4 transition-transform ${open ? "" : "-rotate-90"}`}
                          />
                        </span>
                      </button>
                      {open && (
                        <div className="space-y-3 border-t p-3">
                          {groups
                            .filter(([, g]) => g.length)
                            .map(([sub, g]) => (
                              <div key={sub ?? "_"}>
                                {subs.length > 0 && (
                                  <p className="mb-1 text-xs font-semibold text-muted-foreground">
                                    {sub
                                      ? `${sub} · ${subName(o.code, sub)}`
                                      : "Дэд нэгж заагаагүй"}{" "}
                                    ({g.length})
                                  </p>
                                )}
                                <RadioTable items={g} onOpen={setEditing} />
                              </div>
                            ))}
                        </div>
                      )}
                    </section>
                  );
                })}
                {!shown.some((i) => !isFixed(i.kind)) && <Empty />}
              </TabsContent>

              <TabsContent value="fixed" className="mt-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {shown
                    .filter((i) => isFixed(i.kind))
                    .map((i) => (
                      <button
                        key={i.id}
                        type="button"
                        onClick={() => setEditing(i)}
                        className="rounded-xl border bg-card p-3 text-left hover:bg-muted/40"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {[i.manufacturer, i.model].filter(Boolean).join(" ") || "—"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {kindShort(i.kind)} · {ownerName(i.owner_code)}
                            </p>
                          </div>
                          <StatusPill i={i} />
                        </div>
                        <p className="mt-2 font-mono text-[11px] text-muted-foreground">{i.tag}</p>
                        <div className="mt-2 flex items-center justify-between text-xs">
                          <span>{i.location ?? "байршил —"}</span>
                          <SystemPill s={i.system} />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{i.year ?? "он —"}</p>
                      </button>
                    ))}
                </div>
                {!shown.some((i) => isFixed(i.kind)) && <Empty />}
              </TabsContent>
            </Tabs>
          </>
        )}
      </main>

      {editing && (
        <ItemDialog
          row={editing}
          all={items}
          canEdit={auth.canEditRcg}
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
                  .from("rcg_equipment")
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

function Metric({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  tone?: "warn" | undefined;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p
        className={`mt-1 text-3xl font-semibold tabular-nums ${tone === "warn" ? "text-amber-600 dark:text-amber-400" : ""}`}
      >
        {value}
      </p>
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function RadioTable({ items, onOpen }: { items: RcgItem[]; onOpen: (i: RcgItem) => void }) {
  const th = "px-3 py-1.5 text-left font-medium";
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            <th className={th}>Tag</th>
            <th className={th}>Төрөл</th>
            <th className={th}>Загвар</th>
            <th className={th}>Систем</th>
            <th className={th}>Сериал</th>
            <th className={th}>Хариуцагч</th>
            <th className={th}>Он</th>
            <th className={th}>Төлөв</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => {
            const w = wear(i);
            return (
              <tr
                key={i.id}
                className="cursor-pointer border-t hover:bg-muted/40"
                onClick={() => onOpen(i)}
              >
                <td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs">{i.tag}</td>
                <td className="px-3 py-1.5 text-xs">{kindShort(i.kind)}</td>
                <td className="px-3 py-1.5 text-xs">
                  {[i.manufacturer, i.model].filter(Boolean).join(" ") || "—"}
                </td>
                <td className="px-3 py-1.5">
                  <SystemPill s={i.system} />
                </td>
                <td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs">
                  {i.serial ?? <span className="text-muted-foreground">—</span>}
                </td>
                <td className="px-3 py-1.5 text-xs">{i.holder ?? "—"}</td>
                <td
                  className={`px-3 py-1.5 text-xs ${w !== null && w >= 1 ? "font-medium text-destructive" : ""}`}
                >
                  {i.year ?? "—"}
                </td>
                <td className="px-3 py-1.5">
                  <StatusPill i={i} />
                </td>
              </tr>
            );
          })}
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

const NONE = "__none__";
const STR = [
  "holder",
  "location",
  "manufacturer",
  "model",
  "mode",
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
  row: Partial<RcgItem>;
  all: RcgItem[];
  canEdit: boolean;
  canDelete: boolean;
  onDelete: (i: RcgItem) => void;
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
  const [kind, setKind] = useState<RcgKind>((row.kind as RcgKind) ?? "PR");
  const [owner, setOwner] = useState(row.owner_code ?? "");
  const [sub, setSub] = useState(row.sub_unit ?? "");
  const [system, setSystem] = useState(row.system ?? "Tetra");
  const [status, setStatus] = useState(row.status ?? "active");
  const [year, setYear] = useState(row.year ? String(row.year) : "");
  const [cfg, setCfg] = useState<Record<ConfigKey, string>>(
    () => Object.fromEntries(CONFIG_FIELDS.map(([k]) => [k, ""])) as Record<ConfigKey, string>,
  );
  const [saving, setSaving] = useState(false);
  const set = (k: StrKey, val: string) => setV((p) => ({ ...p, [k]: val }));

  // Тохиргоо (ISSI, TEI, давтамж…) — зөвхөн засах эрхтэй хэрэглэгчид уншина (RLS)
  const cfgQ = useQuery({
    queryKey: ["rcg-config", row.id],
    enabled: canEdit && !!row.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rcg_config")
        .select("*")
        .eq("equipment_id", row.id!)
        .maybeSingle();
      if (error) throw error;
      return data as RcgConfig | null;
    },
  });
  useEffect(() => {
    if (cfgQ.data)
      setCfg(
        Object.fromEntries(CONFIG_FIELDS.map(([k]) => [k, cfgQ.data?.[k] ?? ""])) as Record<
          ConfigKey,
          string
        >,
      );
  }, [cfgQ.data]);

  const subs = SUB_UNITS[owner] ?? [];
  const subVal = subs.some((s) => s.code === sub) ? sub : "";
  const yr = /^\d{4}$/.test(year) ? Number(year) : null;
  const draft = { owner_code: owner, sub_unit: subVal || null, kind };
  const prefix = rcgPrefix(draft);
  const keep =
    !isNew && !!row.tag?.startsWith(prefix) && /^\d{3}-/.test(row.tag.slice(prefix.length));
  const tag = keep
    ? `${row.tag!.slice(0, row.tag!.lastIndexOf("-"))}-${yr ?? "0000"}`
    : buildRcgTag(
        { ...draft, year: yr },
        all.filter((i) => i.id !== row.id).map((i) => i.tag),
      );
  const ready = !!owner && (!year || !!yr);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || ro) return;
    setSaving(true);
    const s = (k: StrKey) => v[k].trim() || null;
    const payload = {
      tag,
      kind,
      owner_code: owner,
      sub_unit: subVal || null,
      holder: s("holder"),
      location: isFixed(kind) ? s("location") : null,
      manufacturer: canonicalVendor(v.manufacturer),
      model: s("model"),
      system,
      mode: s("mode"),
      serial: s("serial"),
      year: yr,
      status,
      notes: s("notes"),
      maintenance_history: s("maintenance_history"),
    };
    const res = isNew
      ? await supabase.from("rcg_equipment").insert(payload).select("id").single()
      : await supabase
          .from("rcg_equipment")
          .update(payload)
          .eq("id", row.id!)
          .select("id")
          .single();
    if (res.error) {
      setSaving(false);
      toast.error(
        res.error.code === "23505"
          ? "Ийм Tag эсвэл сериал аль хэдийн бүртгэгдсэн байна."
          : res.error.code === "42501" || /row-level security/i.test(res.error.message)
            ? "RCG бүртгэл засах эрх танд байхгүй байна."
            : "Хадгалахад алдаа гарлаа: " + res.error.message,
      );
      return;
    }
    const cfgPayload = Object.fromEntries(CONFIG_FIELDS.map(([k]) => [k, cfg[k].trim() || null]));
    if (Object.values(cfgPayload).some(Boolean) || cfgQ.data) {
      const { error } = await supabase
        .from("rcg_config")
        .upsert({ equipment_id: res.data.id, ...cfgPayload });
      if (error) toast.error("Тохиргоо хадгалахад алдаа: " + error.message);
    }
    setSaving(false);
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
                onChange={(x) => {
                  setOwner(x);
                  setSub("");
                }}
                disabled={ro}
                options={OWNER_UNITS.map((o) => [o.code, `${o.code} — ${o.name}`])}
              />
            </F>
            <F label="Дэд нэгж">
              <Pick
                value={subVal || NONE}
                onChange={(x) => setSub(x === NONE ? "" : x)}
                disabled={ro || !subs.length}
                options={[
                  [NONE, subs.length ? "— заагаагүй" : "— байхгүй"],
                  ...subs.map((s) => [s.code, `${s.code} — ${s.name}`] as [string, string]),
                ]}
              />
            </F>
            <F label="Төрөл">
              <Pick
                value={kind}
                onChange={(x) => setKind(x as RcgKind)}
                disabled={ro}
                options={RCG_KINDS.map((k) => [k.code, k.label])}
              />
            </F>
            <F label="Tag">
              <div className="flex h-9 items-center rounded-md border bg-muted/50 px-3 font-mono text-sm">
                {owner ? tag : "…"}
              </div>
            </F>
            <F label="Үйлдвэрлэгч">{In("manufacturer", "Motorola")}</F>
            <F label="Загвар">{In("model", "MTP3550")}</F>
            <F label="Систем">
              <Pick
                value={system}
                onChange={setSystem}
                disabled={ro}
                options={SYSTEMS.map((s) => [s, s])}
              />
            </F>
            <F label="Горим">{In("mode", "TMO, DMO, аналог…")}</F>
            {isFixed(kind) ? (
              <F label="Байршил / цэг">{In("location", "Захиргааны 1-р байр")}</F>
            ) : (
              <F label="Хариуцагч">{In("holder", "Ажилтны код, албан тушаал эсвэл машин")}</F>
            )}
            <F label="Сериал №">{In("serial")}</F>
            <F label="Ашиглалтад орсон он">
              <Input
                value={year}
                disabled={ro}
                inputMode="numeric"
                placeholder="2024"
                className={year && !yr ? "border-destructive" : ""}
                onChange={(e) => setYear(e.target.value)}
              />
            </F>
            <F label="Төлөв">
              <Pick
                value={status}
                onChange={setStatus}
                disabled={ro}
                options={RCG_STATUSES.map((s) => [s.code, s.label])}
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
          {canEdit && (
            <section className="space-y-2 rounded-lg border bg-muted/30 p-3">
              <h3 className="text-sm font-semibold">Тохиргоо</h3>
              <p className="text-xs text-muted-foreground">
                Зөвхөн RCG засах эрхтэй хэрэглэгчид харагдана.
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {CONFIG_FIELDS.map(([k, l]) => (
                  <F key={k} label={l}>
                    <Input
                      value={cfg[k]}
                      placeholder={CONFIG_PLACEHOLDER[k]}
                      onChange={(e) => setCfg((p) => ({ ...p, [k]: e.target.value }))}
                    />
                  </F>
                ))}
              </div>
            </section>
          )}
          <div className="flex items-center justify-between gap-2">
            <div>
              {!isNew && canDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => onDelete(row as RcgItem)}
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
