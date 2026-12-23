import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Atom,
  Building2,
  Cctv,
  ChevronDown,
  Cpu,
  Factory,
  Flame,
  Server,
  Info,
  LayoutDashboard,
  List,
  LogIn,
  Plus,
  RadioTower,
  Search,
  Trash2,
  Truck,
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
import { Checkbox } from "@/components/ui/checkbox";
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
  CONNECTIONS,
  FAS_CATEGORIES,
  FAS_STATUSES,
  bySort,
  connectionLabel,
  fasStatusLabel,
  nextObjectCode,
  objectTag,
  oldAtLeast,
  systemAge,
  type FasCategory,
  type FasConnection,
  type FasModel,
  type FasObject,
  type FasObjectItem,
  type FasObjectStatus,
} from "@/lib/fas";
import { OWNER_UNITS, ownerName } from "@/lib/owners";

export const Route = createFileRoute("/fas")({
  head: () => ({
    meta: [
      { title: "FAS — Галын дохиоллын автомат систем | ХМТАЦ ҮТ" },
      {
        name: "description",
        content:
          "Галын дохиоллын автомат системийн тоног төхөөрөмжийн нэгдсэн бүртгэл, объектоор (багцаар) бүртгэл (FAS эрхлэгч).",
      },
    ],
  }),
  component: FasPage,
});

const n = (v: number) => v.toLocaleString("mn-MN");
/** Системийн насны босго — үүнээс дээш бол шар өнгөөр тэмдэглэнэ */
const OLD_YEARS = 15;

type Deleting = { kind: "model"; row: FasModel } | { kind: "object"; row: FasObject };

function FasPage() {
  const auth = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"models" | "objects">("models");
  const [search, setSearch] = useState("");
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Partial<FasModel> | null>(null);
  const [editingObject, setEditingObject] = useState<Partial<FasObject> | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);

  const modelsQ = useQuery({
    queryKey: ["fas-models"],
    enabled: !!auth.user,
    queryFn: async () => {
      const { data, error } = await supabase.from("fas_models").select("*").order("sort");
      if (error) throw error;
      return (data ?? []) as FasModel[];
    },
  });
  const objectsQ = useQuery({
    queryKey: ["fas-objects"],
    enabled: !!auth.user,
    queryFn: async () => {
      const { data, error } = await supabase.from("fas_objects").select("*").order("code");
      if (error) throw error;
      return (data ?? []) as FasObject[];
    },
  });
  const itemsQ = useQuery({
    queryKey: ["fas-object-items"],
    enabled: !!auth.user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fas_object_items")
        .select("*")
        .order("object_code");
      if (error) throw error;
      return (data ?? []) as FasObjectItem[];
    },
  });
  const models = useMemo(() => [...(modelsQ.data ?? [])].sort(bySort), [modelsQ.data]);
  const objects = useMemo(() => objectsQ.data ?? [], [objectsQ.data]);
  const items = useMemo(() => itemsQ.data ?? [], [itemsQ.data]);
  const refresh = () => {
    for (const key of ["fas-models", "fas-objects", "fas-object-items"])
      void qc.invalidateQueries({ queryKey: [key] });
  };

  /** Загвар тус бүрээс объектод хуваарилсан тоо */
  const allocated = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of items) m.set(i.model_code, (m.get(i.model_code) ?? 0) + i.quantity);
    return m;
  }, [items]);
  const itemsOf = useMemo(() => {
    const m = new Map<string, FasObjectItem[]>();
    for (const i of items) m.set(i.object_code, [...(m.get(i.object_code) ?? []), i]);
    return m;
  }, [items]);
  const modelOf = (code: string) => models.find((m) => m.code === code);

  const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
  const match = (m: FasModel) =>
    terms.every((t) =>
      [m.code, m.model, m.vendor, m.device_type, m.spec, m.notes]
        .join(" ")
        .toLowerCase()
        .includes(t),
    );
  const objectMatch = (o: FasObject) =>
    terms.every((t) =>
      [
        o.code,
        o.tag,
        o.name,
        o.location,
        o.egida_no,
        o.notes,
        ownerName(o.owner_code),
        ...(itemsOf.get(o.code) ?? []).map((i) => modelOf(i.model_code)?.model),
      ]
        .join(" ")
        .toLowerCase()
        .includes(t),
    );

  const sum = (list: FasModel[]) => list.reduce((s, m) => s + m.quantity, 0);
  const total = sum(models);
  const det = models.filter((m) => m.category === "DET");
  const old = models.reduce((s, m) => s + oldAtLeast(m), 0);
  const oldNote = models
    .filter((m) => m.old_share_pct != null)
    .map((m) => `${m.device_type.toLowerCase()} ${m.old_share_pct}%+`)
    .join(", ");
  const allocatedTotal = items.reduce((s, i) => s + i.quantity, 0);
  const allocPct = total ? Math.round((allocatedTotal / total) * 100) : 0;
  const oldSystems = objects.filter((o) => (systemAge(o) ?? 0) > OLD_YEARS).length;
  const ownersWithObjects = new Set(objects.map((o) => o.owner_code));

  const toggle = (code: string) =>
    setClosed((p) => {
      const s = new Set(p);
      if (s.has(code)) s.delete(code);
      else s.add(code);
      return s;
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
            <span className={buttonVariants({ size: "sm" })} aria-current="page">
              <Flame className="size-4" /> FAS
            </span>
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
            <Flame className="mx-auto size-8 text-primary" aria-hidden />
            <h2 className="mt-3 text-lg font-semibold">Галын дохиоллын системийн бүртгэл</h2>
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
                <h2 className="text-xl font-semibold tracking-tight">
                  FAS — галын дохиоллын автомат систем
                </h2>
                <p className="text-sm text-muted-foreground">
                  ХДХХ. Нэгдсэн бүртгэл (загвар, тоо) ба объект тус бүрийн систем — багцаар.
                </p>
              </div>
              {auth.canEditFas && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant={tab === "models" ? "outline" : "default"}
                    onClick={() => {
                      setTab("objects");
                      setEditingObject({
                        owner_code: "OF",
                        status: "active",
                        extinguishing: false,
                        voice: false,
                      });
                    }}
                  >
                    <Building2 className="size-4" /> Шинэ объект
                  </Button>
                  {tab === "models" && (
                    <Button
                      onClick={() =>
                        setEditing({
                          category: "CTL",
                          per_unit: true,
                          quantity: 0,
                          sort: Math.max(0, ...models.map((m) => m.sort)) + 1,
                        })
                      }
                    >
                      <Plus className="size-4" /> Шинэ загвар
                    </Button>
                  )}
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric
                label="Нийт төхөөрөмж"
                value={n(total)}
                note={`${models.length} загвар · объектод ${allocPct}% хуваарилсан`}
              />
              <Metric
                label="Объект (багц)"
                value={n(objects.length)}
                note={
                  objects.length
                    ? `${ownersWithObjects.size} нэгж · ${OLD_YEARS}-аас дээш жилтэй систем ${oldSystems}`
                    : "объектоор бүртгээгүй"
                }
                tone={oldSystems ? "warn" : undefined}
              />
              <Metric
                label="Мэдрэгч, дохиологч"
                value={n(sum(det))}
                note={`${det.length} загвар · хяналт, тэжээл, холбоо ${n(total - sum(det))}`}
              />
              <Metric
                label="15-аас дээш жилтэй мэдрэгч"
                value={old ? `≥ ${n(old)}` : "—"}
                note={oldNote || "мэдээлэл алга"}
                tone={old ? "warn" : undefined}
              />
            </div>

            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  tab === "models" ? "С2000, Сигнал, утааны, РИП…" : "OF01, корпус, Эгида №, С2000…"
                }
                className="pl-9"
              />
            </div>

            <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
              <TabsList>
                <TabsTrigger value="models">Нэгдсэн бүртгэл</TabsTrigger>
                <TabsTrigger value="objects">Объект (багц) · {objects.length}</TabsTrigger>
              </TabsList>

              <TabsContent value="models" className="mt-4 space-y-4">
                {FAS_CATEGORIES.map((c) => {
                  const list = models.filter((m) => m.category === c.code && match(m));
                  if (!list.length) return null;
                  return (
                    <section key={c.code} className="overflow-hidden rounded-xl border bg-card">
                      <div className="flex items-center justify-between gap-3 border-b bg-muted/40 px-4 py-2.5">
                        <h3 className="text-sm font-semibold">{c.label}</h3>
                        <span className="text-xs text-muted-foreground">
                          {list.length} загвар · {n(sum(list))} ш
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="text-xs text-muted-foreground">
                            <tr>
                              <th className="w-20 px-4 py-1.5 text-left font-medium">Код</th>
                              <th className="px-3 py-1.5 text-left font-medium">Загвар, төрөл</th>
                              <th className="w-24 px-3 py-1.5 text-right font-medium">Тоо</th>
                              <th className="w-36 px-3 py-1.5 text-left font-medium">Объектод</th>
                              <th className="px-4 py-1.5 text-left font-medium">Тайлбар</th>
                            </tr>
                          </thead>
                          <tbody>
                            {list.map((m) => (
                              <tr
                                key={m.code}
                                className="cursor-pointer border-t align-top hover:bg-muted/40"
                                onClick={() => setEditing(m)}
                              >
                                <td className="px-4 py-2 font-mono text-xs">{m.code}</td>
                                <td className="px-3 py-2">
                                  <p className="font-medium">{m.model}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {m.device_type}
                                    {m.vendor && ` · ${m.vendor}`}
                                  </p>
                                  {m.spec && (
                                    <p
                                      className="mt-0.5 line-clamp-2 max-w-xl text-xs text-muted-foreground/80"
                                      title={m.spec}
                                    >
                                      {m.spec}
                                    </p>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-right tabular-nums">
                                  {n(m.quantity)}
                                </td>
                                <td className="px-3 py-2">
                                  <Allocation done={allocated.get(m.code) ?? 0} of={m.quantity} />
                                </td>
                                <td className="space-y-1 px-4 py-2 text-xs">
                                  {m.old_share_pct != null && (
                                    <span className="inline-flex rounded-md bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-700 dark:text-amber-400">
                                      {m.old_share_pct}%+ нь 15-аас дээш жилтэй
                                    </span>
                                  )}
                                  {m.notes && <p className="text-muted-foreground">{m.notes}</p>}
                                  <p className="text-muted-foreground/70">
                                    {m.per_unit ? "Дэд бүртгэлд нэг бүрчлэн" : "Объектод тоогоор"}
                                  </p>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  );
                })}
                {!models.some(match) && (
                  <Empty>{modelsQ.isLoading ? "Ачаалж байна…" : "Бүртгэл алга."}</Empty>
                )}
              </TabsContent>

              <TabsContent value="objects" className="mt-4 space-y-3">
                <div className="flex gap-3 rounded-xl border border-sky-500/30 bg-sky-500/5 p-4 text-sm">
                  <Info
                    className="mt-0.5 size-4 shrink-0 text-sky-600 dark:text-sky-400"
                    aria-hidden
                  />
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">Нэг объект — нэг багц.</span>{" "}
                    Багцад загвар тус бүрийн тоо бүртгэгдэнэ. Багц доторх төхөөрөмж тус бүрийн
                    задаргааг (сериал, SIM, он) дараа нь дэд бүртгэлээр нэмнэ. Олон объектыг бөглөх
                    загвараар (Excel) бөөнөөр оруулж болно.
                  </p>
                </div>
                {OWNER_UNITS.map((u) => {
                  const list = objects.filter((o) => o.owner_code === u.code && objectMatch(o));
                  if (!list.length) return null;
                  const open = !closed.has(u.code);
                  return (
                    <section key={u.code} className="rounded-xl border bg-card">
                      <button
                        type="button"
                        onClick={() => toggle(u.code)}
                        aria-expanded={open}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                      >
                        <span className="text-sm font-semibold">
                          {u.name}{" "}
                          <span className="font-mono text-xs font-normal text-muted-foreground">
                            {u.code}
                          </span>
                        </span>
                        <span className="flex items-center gap-2 text-xs text-muted-foreground">
                          {list.length} объект
                          <ChevronDown
                            className={`size-4 transition-transform ${open ? "" : "-rotate-90"}`}
                          />
                        </span>
                      </button>
                      {open && (
                        <ObjectTable
                          objects={list}
                          itemsOf={itemsOf}
                          modelOf={modelOf}
                          onOpen={setEditingObject}
                        />
                      )}
                    </section>
                  );
                })}
                {!objects.some(objectMatch) && (
                  <Empty>
                    {objectsQ.isLoading
                      ? "Ачаалж байна…"
                      : objects.length
                        ? "Хайлтад тохирох объект алга."
                        : "Объект бүртгэгдээгүй байна. «Шинэ объект»-оор нэмэх, эсвэл бөглөсөн загварыг ирүүлж бөөнөөр оруулна."}
                  </Empty>
                )}
              </TabsContent>
            </Tabs>
          </>
        )}
      </main>

      {editing && (
        <ModelDialog
          row={editing}
          all={models}
          canEdit={auth.canEditFas}
          canDelete={auth.isAdmin}
          onDelete={(row) => {
            setEditing(null);
            setDeleting({ kind: "model", row });
          }}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
      {editingObject && (
        <ObjectDialog
          row={editingObject}
          all={objects}
          models={models}
          items={itemsOf.get(editingObject.code ?? "") ?? []}
          canEdit={auth.canEditFas}
          canDelete={auth.isAdmin}
          onDelete={(row) => {
            setEditingObject(null);
            setDeleting({ kind: "object", row });
          }}
          onClose={() => setEditingObject(null)}
          onSaved={() => {
            setEditingObject(null);
            refresh();
          }}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleting?.kind === "object" ? "Объектыг устгах уу?" : "Загварыг устгах уу?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">
                {deleting?.kind === "object"
                  ? `${deleting.row.tag} — ${deleting.row.name}`
                  : deleting
                    ? `${deleting.row.code} — ${deleting.row.model}`
                    : ""}
              </span>{" "}
              {deleting?.kind === "object"
                ? "бүрэлдэхүүнтэйгээ хамт устана."
                : "нэгдсэн бүртгэлээс устана."}{" "}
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
                const { error } =
                  deleting.kind === "object"
                    ? await supabase.from("fas_objects").delete().eq("code", deleting.row.code)
                    : await supabase.from("fas_models").delete().eq("code", deleting.row.code);
                if (error) {
                  toast.error(
                    error.code === "23503"
                      ? "Энэ загвар объектын бүрэлдэхүүнд бүртгэлтэй байна. Эхлээд объектоос хасна уу."
                      : error.message,
                  );
                  return;
                }
                toast.success("Устгагдлаа.");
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

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
      {children}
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

/** Нэгдсэн бүртгэлийн тооноос объектод хуваарилсан хэсэг; илүү бол улаан. */
function Allocation({ done, of }: { done: number; of: number }) {
  const pct = of ? Math.min(100, Math.round((done / of) * 100)) : 0;
  const over = done > of;
  return (
    <div className="space-y-1">
      <p className={`text-xs tabular-nums ${over ? "text-destructive" : "text-muted-foreground"}`}>
        {n(done)} / {n(of)}
        {over && " · илүү"}
      </p>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full ${over ? "bg-destructive" : "bg-primary"}`}
          style={{ width: `${over ? 100 : pct}%` }}
        />
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const cls =
    status === "active"
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
      : status === "faulty"
        ? "bg-destructive/15 text-destructive"
        : "bg-muted text-muted-foreground";
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium ${cls}`}
    >
      {fasStatusLabel(status)}
    </span>
  );
}

function ObjectTable({
  objects,
  itemsOf,
  modelOf,
  onOpen,
}: {
  objects: FasObject[];
  itemsOf: Map<string, FasObjectItem[]>;
  modelOf: (code: string) => FasModel | undefined;
  onOpen: (o: FasObject) => void;
}) {
  const th = "px-3 py-1.5 text-left font-medium";
  return (
    <div className="overflow-x-auto border-t">
      <table className="w-full text-sm">
        <thead className="bg-muted/40 text-xs text-muted-foreground">
          <tr>
            <th className={th}>Tag</th>
            <th className={th}>Объект</th>
            <th className={th}>Холболт</th>
            <th className={th}>Он</th>
            <th className={th}>Бүрэлдэхүүн</th>
            <th className={th}>Төлөв</th>
          </tr>
        </thead>
        <tbody>
          {objects.map((o) => {
            const list = itemsOf.get(o.code) ?? [];
            const units = list
              .filter((i) => modelOf(i.model_code)?.category !== "DET")
              .map((i) => `${modelOf(i.model_code)?.model ?? i.model_code} ${i.quantity}`);
            const det = list
              .filter((i) => modelOf(i.model_code)?.category === "DET")
              .reduce((s, i) => s + i.quantity, 0);
            const age = systemAge(o);
            return (
              <tr
                key={o.code}
                className="cursor-pointer border-t align-top hover:bg-muted/40"
                onClick={() => onOpen(o)}
              >
                <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{o.tag}</td>
                <td className="px-3 py-2">
                  <p className="font-medium">{o.name}</p>
                  {(o.location || o.egida_no) && (
                    <p className="text-xs text-muted-foreground">
                      {[o.location, o.egida_no && `Эгида №${o.egida_no}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-xs">
                  {connectionLabel(o.connection)}
                </td>
                <td
                  className={`whitespace-nowrap px-3 py-2 text-xs tabular-nums ${
                    (age ?? 0) > OLD_YEARS ? "text-amber-700 dark:text-amber-400" : ""
                  }`}
                >
                  {o.installed_year ?? "—"}
                  {o.upgraded_year && ` → ${o.upgraded_year}`}
                </td>
                <td className="px-3 py-2 text-xs">
                  {list.length ? (
                    <>
                      {units.length > 0 && <p>{units.join(" · ")}</p>}
                      {det > 0 && (
                        <p className="text-muted-foreground">мэдрэгч, дохиологч {n(det)}</p>
                      )}
                    </>
                  ) : (
                    <span className="text-muted-foreground">бөглөөгүй</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <StatusPill status={o.status} />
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
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => v && onChange(v)} disabled={!!disabled}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={placeholder ?? "Сонгох…"} />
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

function DialogActions({
  isNew,
  ro,
  saving,
  ready,
  canDelete,
  onDelete,
  onClose,
}: {
  isNew: boolean;
  ro: boolean;
  saving: boolean;
  ready: boolean;
  canDelete: boolean;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div>
        {!isNew && canDelete && (
          <Button type="button" variant="ghost" className="text-destructive" onClick={onDelete}>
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
  );
}

const saveError = (code: string | undefined, message: string) =>
  code === "23505"
    ? "Ийм код аль хэдийн бүртгэгдсэн байна."
    : code === "42501" || /row-level security/i.test(message)
      ? "FAS бүртгэл засах эрх танд байхгүй байна."
      : "Хадгалахад алдаа гарлаа: " + message;

const yearOf = (s: string) => (/^\d{4}$/.test(s.trim()) ? Number(s.trim()) : null);
const intOf = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : null);

function ObjectDialog({
  row,
  all,
  models,
  items,
  canEdit,
  canDelete,
  onDelete,
  onClose,
  onSaved,
}: {
  row: Partial<FasObject>;
  all: FasObject[];
  models: FasModel[];
  items: FasObjectItem[];
  canEdit: boolean;
  canDelete: boolean;
  onDelete: (o: FasObject) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !row.code;
  const ro = !canEdit;
  const [owner, setOwner] = useState(row.owner_code ?? "OF");
  const [name, setName] = useState(row.name ?? "");
  const [location, setLocation] = useState(row.location ?? "");
  const [egida, setEgida] = useState(row.egida_no ?? "");
  const [connection, setConnection] = useState<string>(row.connection ?? "");
  const [installed, setInstalled] = useState(row.installed_year ? String(row.installed_year) : "");
  const [upgraded, setUpgraded] = useState(row.upgraded_year ? String(row.upgraded_year) : "");
  const [zones, setZones] = useState(row.zones != null ? String(row.zones) : "");
  const [extinguishing, setExtinguishing] = useState(row.extinguishing ?? false);
  const [voice, setVoice] = useState(row.voice ?? false);
  const [status, setStatus] = useState<FasObjectStatus>(row.status ?? "active");
  const [notes, setNotes] = useState(row.notes ?? "");
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((i) => [i.model_code, String(i.quantity)])),
  );
  const [saving, setSaving] = useState(false);

  const code = isNew
    ? nextObjectCode(
        owner,
        all.map((o) => o.code),
      )
    : row.code!;
  const iy = yearOf(installed);
  const uy = yearOf(upgraded);
  const tag = objectTag(code, iy);
  const yearOk = (s: string) => s.trim() === "" || yearOf(s) !== null;
  const qtyOk = Object.values(qty).every((v) => v.trim() === "" || intOf(v) !== null);
  const ready =
    !!name.trim() &&
    yearOk(installed) &&
    yearOk(upgraded) &&
    (zones.trim() === "" || intOf(zones) !== null) &&
    qtyOk;
  const composition = Object.entries(qty)
    .map(([model_code, v]) => ({ model_code, quantity: intOf(v) ?? 0 }))
    .filter((r) => r.quantity > 0);
  const totalQty = composition.reduce((s, r) => s + r.quantity, 0);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || ro) return;
    setSaving(true);
    const payload = {
      tag,
      name: name.trim(),
      owner_code: owner,
      location: location.trim() || null,
      egida_no: egida.trim() || null,
      connection: (connection || null) as FasConnection | null,
      installed_year: iy,
      upgraded_year: uy,
      zones: intOf(zones),
      extinguishing,
      voice,
      status,
      notes: notes.trim() || null,
    };
    const { error } = isNew
      ? await supabase.from("fas_objects").insert({ code, ...payload })
      : await supabase.from("fas_objects").update(payload).eq("code", code);
    if (error) {
      setSaving(false);
      toast.error(saveError(error.code, error.message));
      return;
    }
    // Бүрэлдэхүүн: хассан загварыг устгаад, үлдсэнийг шинэчилнэ
    const keep = composition.map((r) => r.model_code);
    const removed = items.map((i) => i.model_code).filter((m) => !keep.includes(m));
    const del = removed.length
      ? await supabase
          .from("fas_object_items")
          .delete()
          .eq("object_code", code)
          .in("model_code", removed)
      : { error: null };
    const up = composition.length
      ? await supabase.from("fas_object_items").upsert(
          composition.map((r) => ({ object_code: code, ...r })),
          { onConflict: "object_code,model_code" },
        )
      : { error: null };
    setSaving(false);
    const itemErr = del.error ?? up.error;
    if (itemErr) {
      toast.error("Объект хадгалагдсан, бүрэлдэхүүнийг хадгалж чадсангүй: " + itemErr.message);
      onSaved();
      return;
    }
    toast.success(isNew ? "Объект нэмэгдлээ." : "Хадгалагдлаа.");
    onSaved();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-mono">{isNew ? "Шинэ объект" : row.tag}</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Эзэмшигч нэгж">
              <Pick
                value={owner}
                onChange={setOwner}
                disabled={ro || !isNew}
                options={OWNER_UNITS.map((o) => [o.code, `${o.code} — ${o.name}`])}
              />
            </F>
            <F label="Код · Tag">
              <div className="flex h-9 items-center gap-2 rounded-md border bg-muted/50 px-3 font-mono text-sm">
                {code} <span className="text-muted-foreground">·</span> {tag}
              </div>
            </F>
            <F label="Объектын нэр" wide>
              <Input
                value={name}
                disabled={ro}
                placeholder="Баяжуулах үйлдвэр, НБХ-ийн үндсэн корпус"
                onChange={(e) => setName(e.target.value)}
              />
            </F>
            <F label="Хаяг / байршил">
              <Input value={location} disabled={ro} onChange={(e) => setLocation(e.target.value)} />
            </F>
            <F label="Эгида-3 дахь объектын №">
              <Input value={egida} disabled={ro} onChange={(e) => setEgida(e.target.value)} />
            </F>
            <F label="Холболт">
              <Pick
                value={connection}
                onChange={setConnection}
                disabled={ro}
                options={CONNECTIONS.map((c) => [c.code, c.label])}
              />
            </F>
            <F label="Төлөв">
              <Pick
                value={status}
                onChange={(v) => setStatus(v as FasObjectStatus)}
                disabled={ro}
                options={FAS_STATUSES.map((s) => [s.code, s.label])}
              />
            </F>
            <F label="Систем суурилуулсан он">
              <Input
                value={installed}
                disabled={ro}
                inputMode="numeric"
                placeholder="2008"
                className={yearOk(installed) ? "" : "border-destructive"}
                onChange={(e) => setInstalled(e.target.value)}
              />
            </F>
            <F label="Сүүлд шинэчилсэн он">
              <Input
                value={upgraded}
                disabled={ro}
                inputMode="numeric"
                className={yearOk(upgraded) ? "" : "border-destructive"}
                onChange={(e) => setUpgraded(e.target.value)}
              />
            </F>
            <F label="Галын бүсийн тоо">
              <Input
                value={zones}
                disabled={ro}
                inputMode="numeric"
                onChange={(e) => setZones(e.target.value)}
              />
            </F>
            <div className="flex flex-col justify-end gap-2 pb-1">
              <Label className="flex items-center gap-2 font-normal">
                <Checkbox
                  checked={extinguishing}
                  disabled={ro}
                  onCheckedChange={(c) => setExtinguishing(c === true)}
                />
                <span className="text-sm">Гал унтраах автомат систем</span>
              </Label>
              <Label className="flex items-center gap-2 font-normal">
                <Checkbox
                  checked={voice}
                  disabled={ro}
                  onCheckedChange={(c) => setVoice(c === true)}
                />
                <span className="text-sm">Яриат зарлан мэдээлэх</span>
              </Label>
            </div>
            <F label="Тэмдэглэл (ажиллагаагүй төхөөрөмж, тодруулах зүйл)" wide>
              <Textarea
                value={notes}
                disabled={ro}
                rows={2}
                onChange={(e) => setNotes(e.target.value)}
              />
            </F>
          </div>

          <div className="space-y-3 rounded-lg border p-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-semibold">Бүрэлдэхүүн (загвар тус бүрийн тоо)</p>
              <p className="text-xs tabular-nums text-muted-foreground">нийт {n(totalQty)}</p>
            </div>
            {FAS_CATEGORIES.map((c) => {
              const list = models.filter((m) => m.category === c.code);
              if (!list.length) return null;
              return (
                <div key={c.code}>
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">{c.label}</p>
                  <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                    {list.map((m) => {
                      const v = qty[m.code] ?? "";
                      const bad = v.trim() !== "" && intOf(v) === null;
                      return (
                        <label key={m.code} className="flex items-center gap-2 text-sm">
                          <span className="min-w-0 flex-1 truncate" title={m.device_type}>
                            {m.model}
                          </span>
                          <Input
                            value={v}
                            disabled={ro}
                            inputMode="numeric"
                            aria-label={`${m.model} тоо`}
                            className={`h-8 w-20 text-right tabular-nums ${bad ? "border-destructive" : ""}`}
                            onChange={(e) => setQty((p) => ({ ...p, [m.code]: e.target.value }))}
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <DialogActions
            isNew={isNew}
            ro={ro}
            saving={saving}
            ready={ready}
            canDelete={canDelete}
            onDelete={() => onDelete(row as FasObject)}
            onClose={onClose}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ModelDialog({
  row,
  all,
  canEdit,
  canDelete,
  onDelete,
  onClose,
  onSaved,
}: {
  row: Partial<FasModel>;
  all: FasModel[];
  canEdit: boolean;
  canDelete: boolean;
  onDelete: (m: FasModel) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !row.created_at;
  const ro = !canEdit;
  const [code, setCode] = useState(row.code ?? "");
  const [model, setModel] = useState(row.model ?? "");
  const [deviceType, setDeviceType] = useState(row.device_type ?? "");
  const [vendor, setVendor] = useState(row.vendor ?? "");
  const [category, setCategory] = useState<FasCategory>(row.category ?? "CTL");
  const [perUnit, setPerUnit] = useState(row.per_unit ?? true);
  const [quantity, setQuantity] = useState(String(row.quantity ?? 0));
  const [oldPct, setOldPct] = useState(row.old_share_pct != null ? String(row.old_share_pct) : "");
  const [spec, setSpec] = useState(row.spec ?? "");
  const [notes, setNotes] = useState(row.notes ?? "");
  const [saving, setSaving] = useState(false);

  const codeOk = /^[A-Z0-9]{2,6}$/.test(code);
  const taken = isNew && all.some((m) => m.code === code);
  const qty = intOf(quantity);
  const pct = oldPct.trim() === "" ? null : intOf(oldPct);
  const pctOk = oldPct.trim() === "" || (pct !== null && pct <= 100);
  const ready = codeOk && !taken && !!model.trim() && !!deviceType.trim() && qty !== null && pctOk;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || ro) return;
    setSaving(true);
    const payload = {
      model: model.trim(),
      device_type: deviceType.trim(),
      vendor: vendor.trim() || null,
      category,
      per_unit: perUnit,
      quantity: qty ?? 0,
      old_share_pct: pct,
      spec: spec.trim() || null,
      notes: notes.trim() || null,
    };
    const { error } = isNew
      ? await supabase.from("fas_models").insert({ code, sort: row.sort ?? 100, ...payload })
      : await supabase.from("fas_models").update(payload).eq("code", row.code!);
    setSaving(false);
    if (error) {
      toast.error(saveError(error.code, error.message));
      return;
    }
    toast.success(isNew ? "Загвар нэмэгдлээ." : "Хадгалагдлаа.");
    onSaved();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isNew ? "Шинэ загвар" : `${row.code} — ${row.model}`}</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Төхөөрөмжийн код (Tag-д орно)">
              <Input
                value={code}
                disabled={ro || !isNew}
                placeholder="C2KM"
                className={`font-mono ${code && (!codeOk || taken) ? "border-destructive" : ""}`}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ""))}
              />
            </F>
            <F label="Загвар /марка/">
              <Input
                value={model}
                disabled={ro}
                placeholder="С2000 М"
                onChange={(e) => setModel(e.target.value)}
              />
            </F>
            <F label="Төхөөрөмжийн төрөл" wide>
              <Input
                value={deviceType}
                disabled={ro}
                onChange={(e) => setDeviceType(e.target.value)}
              />
            </F>
            <F label="Үйлдвэрлэгч / систем">
              <Input
                value={vendor}
                disabled={ro}
                placeholder="шинэ системийг ялгахад"
                onChange={(e) => setVendor(e.target.value)}
              />
            </F>
            <F label="Ангилал">
              <Pick
                value={category}
                onChange={(v) => setCategory(v as FasCategory)}
                disabled={ro}
                options={FAS_CATEGORIES.map((c) => [c.code, c.label])}
              />
            </F>
            <F label="Тоо ширхэг (нэгдсэн бүртгэл)">
              <Input
                value={quantity}
                disabled={ro}
                inputMode="numeric"
                className={`text-right tabular-nums ${qty === null ? "border-destructive" : ""}`}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </F>
            <F label="15-аас дээш жилтэй, % (доод хязгаар)">
              <Input
                value={oldPct}
                disabled={ro}
                inputMode="numeric"
                placeholder="мэдээгүй бол хоосон"
                className={`text-right tabular-nums ${pctOk ? "" : "border-destructive"}`}
                onChange={(e) => setOldPct(e.target.value)}
              />
            </F>
            <Label className="flex items-center gap-2 self-end pb-2 font-normal">
              <Checkbox
                checked={perUnit}
                disabled={ro}
                onCheckedChange={(c) => setPerUnit(c === true)}
              />
              <span className="text-sm">Дэд бүртгэлд нэг бүрчлэн (сериалтай)</span>
            </Label>
            <F label="Техникийн үзүүлэлт" wide>
              <Textarea
                value={spec}
                disabled={ro}
                rows={3}
                onChange={(e) => setSpec(e.target.value)}
              />
            </F>
            <F label="Тайлбар" wide>
              <Textarea
                value={notes}
                disabled={ro}
                rows={2}
                onChange={(e) => setNotes(e.target.value)}
              />
            </F>
          </div>
          {code && !codeOk && (
            <p className="text-xs text-destructive">
              Код нь 2–6 латин том үсэг, тоо байна: C2KM, S20P, RIP.
            </p>
          )}
          {taken && <p className="text-xs text-destructive">Ийм кодтой загвар бүртгэлтэй байна.</p>}
          <DialogActions
            isNew={isNew}
            ro={ro}
            saving={saving}
            ready={ready}
            canDelete={canDelete}
            onDelete={() => onDelete(row as FasModel)}
            onClose={onClose}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
