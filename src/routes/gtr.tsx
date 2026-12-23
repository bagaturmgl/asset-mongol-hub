import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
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
import { canonicalVendor } from "@/lib/equipment";
import {
  ANT_MODELS,
  DEVICES,
  GTR_STATUSES,
  MACHINE_KINDS,
  MC_MODELS,
  STOCK,
  buildGtrTag,
  byDevice,
  byMachineCode,
  deviceLabel,
  gtrPrefix,
  machineKindLabel,
  type GtrDevice,
  type GtrItem,
  type GtrMachine,
  type GtrMachineKind,
  type GtrWialon,
  gtrToCsv,
  gtrWialonToCsv,
} from "@/lib/gtr";
import { downloadCsv } from "@/lib/csv";
import { OWNER_UNITS, ownerName } from "@/lib/owners";

export const Route = createFileRoute("/gtr")({
  head: () => ({
    meta: [
      { title: "GTR — Уул тээврийн автоматжуулалт | ХМТАЦ ҮТ" },
      {
        name: "description",
        content: "Питрам системийн тоноглол, Wialon-д холбогдсон техникийн бүртгэл (GTR эрхлэгч).",
      },
    ],
  }),
  component: GtrPage,
});

const statusLabel = (s: string) => GTR_STATUSES.find((x) => x.code === s)?.label ?? s;
const n = (v: number) => v.toLocaleString("mn-MN");

type Deleting =
  | { kind: "item"; row: GtrItem }
  | { kind: "machine"; row: GtrMachine }
  | { kind: "wialon"; row: GtrWialon };

function Pill({
  tone,
  children,
}: {
  tone: "ok" | "warn" | "muted" | "info";
  children: React.ReactNode;
}) {
  const cls = {
    ok: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    warn: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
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

function StatusPill({ status }: { status: string }) {
  return status === "active" ? (
    <Pill tone="ok">ажиллаж байна</Pill>
  ) : (
    <Pill tone="muted">{statusLabel(status)}</Pill>
  );
}

function GtrPage() {
  const auth = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"machines" | "list" | "wialon">("machines");
  const [search, setSearch] = useState("");
  const [device, setDevice] = useState<string>("all");
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Partial<GtrItem> | null>(null);
  const [editingMachine, setEditingMachine] = useState<Partial<GtrMachine> | null>(null);
  const [editingWialon, setEditingWialon] = useState<Partial<GtrWialon> | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);

  const itemsQ = useQuery({
    queryKey: ["gtr-items"],
    enabled: !!auth.user,
    queryFn: async () => {
      const { data, error } = await supabase.from("gtr_equipment").select("*").order("tag");
      if (error) throw error;
      return (data ?? []) as GtrItem[];
    },
  });
  const machinesQ = useQuery({
    queryKey: ["gtr-machines"],
    enabled: !!auth.user,
    queryFn: async () => {
      const { data, error } = await supabase.from("gtr_machines").select("*").order("code");
      if (error) throw error;
      return (data ?? []) as GtrMachine[];
    },
  });
  const wialonQ = useQuery({
    queryKey: ["gtr-wialon"],
    enabled: !!auth.user,
    queryFn: async () => {
      const { data, error } = await supabase.from("gtr_wialon").select("*").order("owner_code");
      if (error) throw error;
      return (data ?? []) as GtrWialon[];
    },
  });
  const items = useMemo(() => itemsQ.data ?? [], [itemsQ.data]);
  // Төрлөөр (экскаватор → бульдозер), дотроо техникийн дугаараар — сонголтын жагсаалтад ч ийм дараалал
  const machines = useMemo(() => {
    const kindIndex = (k: string) => MACHINE_KINDS.findIndex((x) => x.code === k);
    return [...(machinesQ.data ?? [])].sort(
      (a, b) => kindIndex(a.kind) - kindIndex(b.kind) || byMachineCode(a.code, b.code),
    );
  }, [machinesQ.data]);
  const wialon = useMemo(() => wialonQ.data ?? [], [wialonQ.data]);
  const refresh = () => {
    for (const key of ["gtr-items", "gtr-machines", "gtr-wialon"])
      void qc.invalidateQueries({ queryKey: [key] });
  };

  const byMachine = useMemo(() => {
    const m = new Map<string, GtrItem[]>();
    for (const i of items) {
      const k = i.machine_code ?? STOCK;
      m.set(k, [...(m.get(k) ?? []), i]);
    }
    for (const list of m.values()) list.sort(byDevice);
    return m;
  }, [items]);
  const machineOf = (code: string | null) => machines.find((m) => m.code === code);

  const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
  const itemText = (i: GtrItem) =>
    [
      i.tag,
      i.device,
      deviceLabel(i.device),
      i.manufacturer,
      i.model,
      i.serial,
      i.notes,
      i.maintenance_history,
      i.machine_code,
      machineOf(i.machine_code)?.name,
    ]
      .join(" ")
      .toLowerCase();
  const machineText = (m: GtrMachine) =>
    [m.code, m.name, m.model, m.capacity, m.notes, machineKindLabel(m.kind)]
      .join(" ")
      .toLowerCase();
  const itemMatch = (i: GtrItem) => terms.every((t) => itemText(i).includes(t));
  const machineMatch = (m: GtrMachine) =>
    !terms.length ||
    terms.every((t) => machineText(m).includes(t)) ||
    (byMachine.get(m.code) ?? []).some(itemMatch);

  const installed = items.filter((i) => i.machine_code);
  const stock = byMachine.get(STOCK) ?? [];
  const mc = items.filter((i) => i.device === "MC");
  const ant = items.filter((i) => i.device === "ANT");
  const bare = machines.filter((m) => !(byMachine.get(m.code) ?? []).length);
  const antModels = ANT_MODELS.map((m) => `${m} ${ant.filter((i) => i.model === m).length}`)
    .filter((s) => !s.endsWith(" 0"))
    .join(" · ");

  const listed = items
    .filter((i) => (device === "all" || i.device === device) && itemMatch(i))
    .sort((a, b) => byMachineCode(a.machine_code ?? "", b.machine_code ?? "") || byDevice(a, b));

  // CSV: "Тоноглол" табд төрлийн шүүлтүүрийг баримтална; "Техник" табд бүх төрөл + тоноглолгүй техник.
  const csvItems = tab === "list" ? listed : items.filter(itemMatch);
  const csvBare =
    tab === "list" && device !== "all"
      ? []
      : bare.filter((m) => !terms.length || terms.every((t) => machineText(m).includes(t)));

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
            <span className={buttonVariants({ size: "sm" })} aria-current="page">
              <Truck className="size-4" /> GTR
            </span>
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
            <Truck className="mx-auto size-8 text-primary" aria-hidden />
            <h2 className="mt-3 text-lg font-semibold">Уул тээврийн автоматжуулалтын бүртгэл</h2>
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
                  GTR — уул тээврийн ажлын технологийн автоматжуулалт
                </h2>
                <p className="text-sm text-muted-foreground">
                  УТАТАХ. Питрам системийн тоноглолыг техник тус бүрээр, Wialon-д холбогдсон
                  техникийг эзэмшигч нэгжээр бүртгэнэ.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {tab === "wialon" ? (
                  <Button
                    variant="outline"
                    disabled={!wialon.length}
                    title="Wialon — эзэмшигч нэгжээр"
                    onClick={() => downloadCsv("gtr-wialon", gtrWialonToCsv(wialon))}
                  >
                    <Download className="size-4" /> CSV
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    disabled={!csvItems.length && !csvBare.length}
                    title={`Хайлтад тохирсон ${csvItems.length} тоноглол${csvBare.length ? `, тоноглолгүй ${csvBare.length} техник` : ""}`}
                    onClick={() => downloadCsv("gtr", gtrToCsv(csvItems, machines, csvBare))}
                  >
                    <Download className="size-4" /> CSV
                  </Button>
                )}
                {auth.canEditGtr && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() =>
                        setEditingMachine({ kind: "DMP", owner_code: "ROR", pitram: true })
                      }
                    >
                      <Plus className="size-4" /> Шинэ техник
                    </Button>
                    <Button onClick={() => setEditing({ device: "MC", status: "active" })}>
                      <Plus className="size-4" /> Шинэ тоноглол
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric
                label="Суурилагдсан тоноглол"
                value={n(installed.length)}
                note={`${machines.length - bare.length} техник дээр${stock.length ? ` · склад ${stock.length}` : ""}`}
              />
              <Metric
                label="Мобайл компьютер"
                value={n(mc.length)}
                note={`MC-8 / MC-10 загвар бөглөөгүй ${mc.filter((i) => !i.model).length}`}
                tone={mc.some((i) => !i.model) ? "warn" : undefined}
              />
              <Metric label="GNSS антен" value={n(ant.length)} note={antModels || "—"} />
              <Metric
                label="Тоноглолгүй техник"
                value={n(bare.length)}
                note={`Питрамд бүртгэлтэй ${machines.filter((m) => m.pitram).length} техникээс`}
                tone={bare.length ? "warn" : undefined}
              />
            </div>

            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="BEL74, Белаз, Vx7, мобайл, сериал…"
                className="pl-9"
              />
            </div>

            <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
              <TabsList className="flex-wrap">
                <TabsTrigger value="machines">Техникээр</TabsTrigger>
                <TabsTrigger value="list">Тоноглолын жагсаалт</TabsTrigger>
                <TabsTrigger value="wialon">Wialon</TabsTrigger>
              </TabsList>

              <TabsContent value="machines" className="mt-4 space-y-3">
                {MACHINE_KINDS.map((k) => {
                  const list = machines.filter((m) => m.kind === k.code && machineMatch(m));
                  if (!list.length) return null;
                  const open = !closed.has(k.code);
                  const count = list.reduce((s, m) => s + (byMachine.get(m.code)?.length ?? 0), 0);
                  return (
                    <section key={k.code} className="rounded-xl border bg-card">
                      <button
                        type="button"
                        onClick={() => toggle(k.code)}
                        aria-expanded={open}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                      >
                        <span className="text-sm font-semibold">
                          {k.label}{" "}
                          <span className="font-mono text-xs font-normal text-muted-foreground">
                            {k.prefix}
                          </span>
                        </span>
                        <span className="flex items-center gap-2 text-xs text-muted-foreground">
                          {list.length} техник · {count} тоноглол
                          <ChevronDown
                            className={`size-4 transition-transform ${open ? "" : "-rotate-90"}`}
                          />
                        </span>
                      </button>
                      {open && (
                        <div className="grid gap-3 border-t p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                          {list.map((m) => (
                            <MachineCard
                              key={m.code}
                              machine={m}
                              items={byMachine.get(m.code) ?? []}
                              highlight={terms.length ? itemMatch : null}
                              canEdit={auth.canEditGtr}
                              onMachine={() => setEditingMachine(m)}
                              onItem={setEditing}
                              onAdd={() =>
                                setEditing({ machine_code: m.code, device: "MC", status: "active" })
                              }
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })}
                {stock.some(itemMatch) && (
                  <section className="rounded-xl border bg-card p-4">
                    <p className="text-sm font-semibold">
                      Склад, техникт суурилуулаагүй{" "}
                      <span className="font-mono text-xs font-normal text-muted-foreground">
                        {STOCK}
                      </span>
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {stock.filter(itemMatch).map((i) => (
                        <DeviceChip key={i.id} item={i} onClick={() => setEditing(i)} />
                      ))}
                    </div>
                  </section>
                )}
                {!machines.some(machineMatch) && !stock.some(itemMatch) && <Empty />}
              </TabsContent>

              <TabsContent value="list" className="mt-4 space-y-3">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Тоноглолын төрөл">
                  {[
                    ["all", "Бүгд", items.length] as const,
                    ...DEVICES.map(
                      (d) =>
                        [d.code, d.label, items.filter((i) => i.device === d.code).length] as const,
                    ),
                  ]
                    .filter(([, , c]) => c > 0)
                    .map(([code, label, c]) => (
                      <Button
                        key={code}
                        type="button"
                        size="sm"
                        variant={device === code ? "default" : "outline"}
                        aria-pressed={device === code}
                        onClick={() => setDevice(code)}
                      >
                        {label} <span className="tabular-nums opacity-70">{c}</span>
                      </Button>
                    ))}
                </div>
                {listed.length ? (
                  <ItemTable items={listed} machineOf={machineOf} onOpen={setEditing} />
                ) : (
                  <Empty />
                )}
              </TabsContent>

              <TabsContent value="wialon" className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-muted-foreground">
                    Эзэмшигч нэгжээр Wialon-д холбогдсон техникийн тоо; төлөвлөгөө нь судалгааны
                    (2026.07) дараа жилийн тоо. Төхөөрөмж тус бүрийг (IMEI, машин, сим) Wialon-оос
                    экспортлож бүртгэнэ.
                  </p>
                  {auth.canEditGtr && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingWialon({ connected: 0 })}
                    >
                      <Plus className="size-4" /> Нэгж нэмэх
                    </Button>
                  )}
                </div>
                <WialonTable rows={wialon} onOpen={setEditingWialon} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </main>

      {editing && (
        <ItemDialog
          row={editing}
          all={items}
          machines={machines}
          canEdit={auth.canEditGtr}
          canDelete={auth.isAdmin}
          onDelete={(row) => {
            setEditing(null);
            setDeleting({ kind: "item", row });
          }}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
      {editingMachine && (
        <MachineDialog
          row={editingMachine}
          all={machines}
          deviceCount={byMachine.get(editingMachine.code ?? "")?.length ?? 0}
          canEdit={auth.canEditGtr}
          canDelete={auth.isAdmin}
          onDelete={(row) => {
            setEditingMachine(null);
            setDeleting({ kind: "machine", row });
          }}
          onClose={() => setEditingMachine(null)}
          onSaved={() => {
            setEditingMachine(null);
            refresh();
          }}
        />
      )}
      {editingWialon && (
        <WialonDialog
          row={editingWialon}
          all={wialon}
          canEdit={auth.canEditGtr}
          canDelete={auth.isAdmin}
          onDelete={(row) => {
            setEditingWialon(null);
            setDeleting({ kind: "wialon", row });
          }}
          onClose={() => setEditingWialon(null)}
          onSaved={() => {
            setEditingWialon(null);
            refresh();
          }}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Бүртгэлийг устгах уу?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-mono font-medium text-foreground">
                {deleting?.kind === "item"
                  ? deleting.row.tag
                  : deleting?.kind === "machine"
                    ? `${deleting.row.code} — ${deleting.row.name}`
                    : deleting
                      ? `Wialon: ${deleting.row.owner_code}`
                      : ""}
              </span>{" "}
              устана. Энэ үйлдлийг буцаах боломжгүй.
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
                  deleting.kind === "item"
                    ? await supabase.from("gtr_equipment").delete().eq("id", deleting.row.id)
                    : deleting.kind === "machine"
                      ? await supabase.from("gtr_machines").delete().eq("code", deleting.row.code)
                      : await supabase
                          .from("gtr_wialon")
                          .delete()
                          .eq("owner_code", deleting.row.owner_code);
                if (error) {
                  toast.error(
                    error.code === "23503"
                      ? "Энэ техник дээр тоноглол бүртгэлтэй байна. Эхлээд тоноглолыг шилжүүлнэ үү."
                      : error.message,
                  );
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

/** Тоноглолын товч: "ANT01 · Vx7" — төрлийн нэр title-д */
function DeviceChip({ item, dim, onClick }: { item: GtrItem; dim?: boolean; onClick: () => void }) {
  const code = item.tag.split("-").at(-2) ?? item.device;
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${deviceLabel(item.device)} — ${item.tag}`}
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] transition-colors hover:border-primary/60 hover:bg-primary/5 ${
        item.status === "active" ? "" : "border-dashed text-muted-foreground"
      } ${dim ? "opacity-40" : ""}`}
    >
      {code}
      {item.model && <span className="font-sans text-muted-foreground">· {item.model}</span>}
    </button>
  );
}

function MachineCard({
  machine: m,
  items,
  highlight,
  canEdit,
  onMachine,
  onItem,
  onAdd,
}: {
  machine: GtrMachine;
  items: GtrItem[];
  highlight: ((i: GtrItem) => boolean) | null;
  canEdit: boolean;
  onMachine: () => void;
  onItem: (i: GtrItem) => void;
  onAdd: () => void;
}) {
  return (
    <div className="flex flex-col rounded-lg border bg-background p-3">
      <button type="button" onClick={onMachine} className="text-left">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate font-medium">{m.name}</p>
          <span className="font-mono text-[11px] text-muted-foreground">{m.code}</span>
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {[m.model, m.capacity].filter(Boolean).join(" · ") || "загвар —"}
          {!m.pitram && " · Питрамгүй"}
        </p>
      </button>
      <div className="mt-2 flex flex-wrap gap-1">
        {items.length ? (
          items.map((i) => (
            <DeviceChip
              key={i.id}
              item={i}
              dim={!!highlight && !highlight(i)}
              onClick={() => onItem(i)}
            />
          ))
        ) : (
          <span className="text-xs text-muted-foreground">Тоноглолгүй</span>
        )}
        {canEdit && (
          <button
            type="button"
            onClick={onAdd}
            aria-label={`${m.name}-д тоноглол нэмэх`}
            className="inline-flex items-center rounded-md border border-dashed px-1.5 py-0.5 text-muted-foreground hover:border-primary/60 hover:text-primary"
          >
            <Plus className="size-3" />
          </button>
        )}
      </div>
      {m.notes && (
        <p className="mt-2 flex gap-1 text-[11px] leading-snug text-amber-700 dark:text-amber-400">
          <AlertTriangle className="mt-px size-3 shrink-0" aria-hidden />
          <span>{m.notes}</span>
        </p>
      )}
    </div>
  );
}

function ItemTable({
  items,
  machineOf,
  onOpen,
}: {
  items: GtrItem[];
  machineOf: (code: string | null) => GtrMachine | undefined;
  onOpen: (i: GtrItem) => void;
}) {
  const th = "px-3 py-1.5 text-left font-medium";
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            <th className={th}>Tag</th>
            <th className={th}>Техник</th>
            <th className={th}>Тоноглол</th>
            <th className={th}>Загвар</th>
            <th className={th}>Сериал</th>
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
              <td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs">{i.tag}</td>
              <td className="whitespace-nowrap px-3 py-1.5 text-xs">
                {i.machine_code ? (machineOf(i.machine_code)?.name ?? i.machine_code) : "Склад"}
              </td>
              <td className="px-3 py-1.5 text-xs">{deviceLabel(i.device)}</td>
              <td className="px-3 py-1.5 text-xs">
                {[i.manufacturer, i.model].filter(Boolean).join(" ") || (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
              <td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs">
                {i.serial ?? <span className="text-muted-foreground">—</span>}
              </td>
              <td className="px-3 py-1.5 text-xs">{i.year ?? "—"}</td>
              <td className="px-3 py-1.5">
                <StatusPill status={i.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WialonTable({ rows, onOpen }: { rows: GtrWialon[]; onOpen: (r: GtrWialon) => void }) {
  const order = (c: string) => {
    const i = OWNER_UNITS.findIndex((o) => o.code === c);
    return i < 0 ? 999 : i;
  };
  const sorted = [...rows].sort(
    (a, b) => b.connected - a.connected || order(a.owner_code) - order(b.owner_code),
  );
  const sum = (k: "connected" | "planned" | "fuel_planned") =>
    rows.reduce((s, r) => s + (r[k] ?? 0), 0);
  const th = "px-3 py-1.5 font-medium";
  const num = "px-3 py-1.5 text-right tabular-nums";
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            <th className={`${th} text-left`}>Эзэмшигч нэгж</th>
            <th className={`${th} text-right`}>Холбогдсон техник</th>
            <th className={`${th} text-right`}>Холбох (төлөвлөгөө)</th>
            <th className={`${th} text-right`}>Түлшний мэдрэгч (төлөвлөгөө)</th>
            <th className={`${th} text-left`}>Тэмдэглэл</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr
              key={r.owner_code}
              className="cursor-pointer border-t hover:bg-muted/40"
              onClick={() => onOpen(r)}
            >
              <td className="px-3 py-1.5 text-xs">
                <span className="font-mono">{r.owner_code}</span> · {ownerName(r.owner_code)}
              </td>
              <td className={num}>{r.connected}</td>
              <td className={num}>{r.planned ?? "—"}</td>
              <td className={num}>{r.fuel_planned ?? "—"}</td>
              <td className="px-3 py-1.5 text-xs text-muted-foreground">{r.notes ?? ""}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t bg-muted/30 font-medium">
          <tr>
            <td className="px-3 py-1.5 text-xs">Нийт · {rows.length} нэгж</td>
            <td className={num}>{n(sum("connected"))}</td>
            <td className={num}>{n(sum("planned"))}</td>
            <td className={num}>{n(sum("fuel_planned"))}</td>
            <td />
          </tr>
        </tfoot>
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

function DialogActions({
  isNew,
  ro,
  saving,
  ready,
  canDelete,
  deleteHint,
  onDelete,
  onClose,
}: {
  isNew: boolean;
  ro: boolean;
  saving: boolean;
  ready: boolean;
  canDelete: boolean;
  deleteHint?: string | undefined;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div>
        {!isNew && canDelete && (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive"
            disabled={!!deleteHint}
            title={deleteHint}
            onClick={onDelete}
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
  );
}

const saveError = (code: string | undefined, message: string) =>
  code === "23505"
    ? "Ийм Tag, код эсвэл сериал аль хэдийн бүртгэгдсэн байна."
    : code === "42501" || /row-level security/i.test(message)
      ? "GTR бүртгэл засах эрх танд байхгүй байна."
      : "Хадгалахад алдаа гарлаа: " + message;

const STR = ["manufacturer", "model", "serial", "notes", "maintenance_history"] as const;
type StrKey = (typeof STR)[number];

function ItemDialog({
  row,
  all,
  machines,
  canEdit,
  canDelete,
  onDelete,
  onClose,
  onSaved,
}: {
  row: Partial<GtrItem>;
  all: GtrItem[];
  machines: GtrMachine[];
  canEdit: boolean;
  canDelete: boolean;
  onDelete: (i: GtrItem) => void;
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
  const [machine, setMachine] = useState(row.machine_code ?? STOCK);
  const [device, setDevice] = useState<GtrDevice>((row.device as GtrDevice) ?? "MC");
  const [status, setStatus] = useState(row.status ?? "active");
  const [year, setYear] = useState(row.year ? String(row.year) : "");
  const [saving, setSaving] = useState(false);
  const set = (k: StrKey, val: string) => setV((p) => ({ ...p, [k]: val }));

  const yr = /^\d{4}$/.test(year) ? Number(year) : null;
  const machineCode = machine === STOCK ? null : machine;
  const draft = { machine_code: machineCode, device };
  const prefix = gtrPrefix(draft);
  const keep =
    !isNew && !!row.tag?.startsWith(prefix) && /^\d{2}-/.test(row.tag.slice(prefix.length));
  const tag = keep
    ? `${row.tag!.slice(0, row.tag!.lastIndexOf("-"))}-${yr ?? "0000"}`
    : buildGtrTag(
        { ...draft, year: yr },
        all.filter((i) => i.id !== row.id).map((i) => i.tag),
      );
  const ready = !year || !!yr;
  const models = device === "ANT" ? ANT_MODELS : device === "MC" ? MC_MODELS : [];

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || ro) return;
    setSaving(true);
    const s = (k: StrKey) => v[k].trim() || null;
    const payload = {
      tag,
      machine_code: machineCode,
      device,
      manufacturer: canonicalVendor(v.manufacturer),
      model: s("model"),
      serial: s("serial"),
      year: yr,
      status,
      notes: s("notes"),
      maintenance_history: s("maintenance_history"),
    };
    const { error } = isNew
      ? await supabase.from("gtr_equipment").insert(payload)
      : await supabase.from("gtr_equipment").update(payload).eq("id", row.id!);
    setSaving(false);
    if (error) {
      toast.error(saveError(error.code, error.message));
      return;
    }
    toast.success(isNew ? "Бүртгэл нэмэгдлээ." : "Хадгалагдлаа.");
    onSaved();
  };

  const In = (k: StrKey, ph = "", list?: string) => (
    <Input
      value={v[k]}
      disabled={ro}
      placeholder={ph}
      list={list}
      onChange={(e) => set(k, e.target.value)}
    />
  );

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-mono">{isNew ? "Шинэ тоноглол" : row.tag}</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Техник">
              <Pick
                value={machine}
                onChange={setMachine}
                disabled={ro}
                options={[
                  [STOCK, "— Склад, техникт суурилуулаагүй"],
                  ...machines.map((m) => [m.code, `${m.code} — ${m.name}`] as [string, string]),
                ]}
              />
            </F>
            <F label="Тоноглол">
              <Pick
                value={device}
                onChange={(x) => setDevice(x as GtrDevice)}
                disabled={ro}
                options={DEVICES.map((d) => [d.code, `${d.code} — ${d.label}`])}
              />
            </F>
            <F label="Tag" wide>
              <div className="flex h-9 items-center rounded-md border bg-muted/50 px-3 font-mono text-sm">
                {tag}
              </div>
            </F>
            <F label="Үйлдвэрлэгч">{In("manufacturer")}</F>
            <F label="Загвар">
              {In("model", models.join(", "), models.length ? "gtr-models" : undefined)}
              {models.length > 0 && (
                <datalist id="gtr-models">
                  {models.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              )}
            </F>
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
                options={GTR_STATUSES.map((s) => [s.code, s.label])}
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
            <F label="Засвар үйлчилгээ, шилжилтийн түүх" wide>
              <Textarea
                value={v.maintenance_history}
                disabled={ro}
                rows={2}
                placeholder="YYYY-MM-DD — хийсэн ажил, аль техникээс шилжүүлсэн"
                onChange={(e) => set("maintenance_history", e.target.value)}
              />
            </F>
          </div>
          <DialogActions
            isNew={isNew}
            ro={ro}
            saving={saving}
            ready={ready}
            canDelete={canDelete}
            onDelete={() => onDelete(row as GtrItem)}
            onClose={onClose}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MachineDialog({
  row,
  all,
  deviceCount,
  canEdit,
  canDelete,
  onDelete,
  onClose,
  onSaved,
}: {
  row: Partial<GtrMachine>;
  all: GtrMachine[];
  deviceCount: number;
  canEdit: boolean;
  canDelete: boolean;
  onDelete: (m: GtrMachine) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !row.code;
  const ro = !canEdit;
  const [code, setCode] = useState(row.code ?? "");
  const [name, setName] = useState(row.name ?? "");
  const [kind, setKind] = useState<GtrMachineKind>(row.kind ?? "DMP");
  const [model, setModel] = useState(row.model ?? "");
  const [capacity, setCapacity] = useState(row.capacity ?? "");
  const [owner, setOwner] = useState(row.owner_code ?? "ROR");
  const [pitram, setPitram] = useState(row.pitram ?? true);
  const [notes, setNotes] = useState(row.notes ?? "");
  const [saving, setSaving] = useState(false);

  const codeOk = /^[A-Z]{2,5}\d{1,5}$/.test(code);
  const taken = isNew && all.some((m) => m.code === code);
  const ready = codeOk && !taken && !!name.trim();

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || ro) return;
    setSaving(true);
    const payload = {
      name: name.trim(),
      kind,
      model: model.trim() || null,
      capacity: capacity.trim() || null,
      owner_code: owner,
      pitram,
      notes: notes.trim() || null,
    };
    const { error } = isNew
      ? await supabase.from("gtr_machines").insert({ code, ...payload })
      : await supabase.from("gtr_machines").update(payload).eq("code", row.code!);
    setSaving(false);
    if (error) {
      toast.error(saveError(error.code, error.message));
      return;
    }
    toast.success(isNew ? "Техник нэмэгдлээ." : "Хадгалагдлаа.");
    onSaved();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isNew ? "Шинэ техник" : `${row.name} · ${row.code}`}</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Техникийн код (Tag-д орно)">
              <Input
                value={code}
                disabled={ro || !isNew}
                placeholder="BEL163"
                className={`font-mono ${code && (!codeOk || taken) ? "border-destructive" : ""}`}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ""))}
              />
            </F>
            <F label="Нэр">
              <Input
                value={name}
                disabled={ro}
                placeholder="Белаз-163"
                onChange={(e) => setName(e.target.value)}
              />
            </F>
            <F label="Төрөл">
              <Pick
                value={kind}
                onChange={(x) => setKind(x as GtrMachineKind)}
                disabled={ro}
                options={MACHINE_KINDS.map((k) => [k.code, k.label])}
              />
            </F>
            <F label="Эзэмшигч нэгж">
              <Pick
                value={owner}
                onChange={setOwner}
                disabled={ro}
                options={OWNER_UNITS.map((o) => [o.code, `${o.code} — ${o.name}`])}
              />
            </F>
            <F label="Загвар">
              <Input
                value={model}
                disabled={ro}
                placeholder="Белаз 75131"
                onChange={(e) => setModel(e.target.value)}
              />
            </F>
            <F label="Даац">
              <Input
                value={capacity}
                disabled={ro}
                placeholder="130 т"
                onChange={(e) => setCapacity(e.target.value)}
              />
            </F>
            <Label className="flex items-center gap-2 font-normal sm:col-span-2">
              <Checkbox
                checked={pitram}
                disabled={ro}
                onCheckedChange={(c) => setPitram(c === true)}
              />
              <span className="text-sm">Питрам системд холбогдсон</span>
            </Label>
            <F label="Тэмдэглэл (дутуу, гэмтэлтэй тоноглол, тодруулах зүйл)" wide>
              <Textarea
                value={notes}
                disabled={ro}
                rows={3}
                onChange={(e) => setNotes(e.target.value)}
              />
            </F>
          </div>
          {code && !codeOk && (
            <p className="text-xs text-destructive">
              Код нь 2–5 латин том үсэг, дараа нь дугаар байна: BEL74, KOM1001, SBSH21.
            </p>
          )}
          {taken && <p className="text-xs text-destructive">Ийм кодтой техник бүртгэлтэй байна.</p>}
          <DialogActions
            isNew={isNew}
            ro={ro}
            saving={saving}
            ready={ready}
            canDelete={canDelete}
            deleteHint={
              deviceCount
                ? `Энэ техник дээр ${deviceCount} тоноглол бүртгэлтэй — эхлээд шилжүүлнэ`
                : undefined
            }
            onDelete={() => onDelete(row as GtrMachine)}
            onClose={onClose}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}

function WialonDialog({
  row,
  all,
  canEdit,
  canDelete,
  onDelete,
  onClose,
  onSaved,
}: {
  row: Partial<GtrWialon>;
  all: GtrWialon[];
  canEdit: boolean;
  canDelete: boolean;
  onDelete: (r: GtrWialon) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !row.owner_code;
  const ro = !canEdit;
  const free = OWNER_UNITS.filter((o) => !all.some((r) => r.owner_code === o.code));
  const [owner, setOwner] = useState(row.owner_code ?? free[0]?.code ?? "");
  const [connected, setConnected] = useState(String(row.connected ?? 0));
  const [planned, setPlanned] = useState(row.planned != null ? String(row.planned) : "");
  const [fuel, setFuel] = useState(row.fuel_planned != null ? String(row.fuel_planned) : "");
  const [notes, setNotes] = useState(row.notes ?? "");
  const [saving, setSaving] = useState(false);

  const int = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : null);
  const ok = (s: string, required = false) => (s.trim() === "" ? !required : int(s) !== null);
  const ready = !!owner && ok(connected, true) && ok(planned) && ok(fuel);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || ro) return;
    setSaving(true);
    const payload = {
      connected: int(connected) ?? 0,
      planned: int(planned),
      fuel_planned: int(fuel),
      notes: notes.trim() || null,
    };
    const { error } = isNew
      ? await supabase.from("gtr_wialon").insert({ owner_code: owner, ...payload })
      : await supabase.from("gtr_wialon").update(payload).eq("owner_code", row.owner_code!);
    setSaving(false);
    if (error) {
      toast.error(saveError(error.code, error.message));
      return;
    }
    toast.success("Хадгалагдлаа.");
    onSaved();
  };

  const NumIn = (value: string, setValue: (s: string) => void, required = false) => (
    <Input
      value={value}
      disabled={ro}
      inputMode="numeric"
      className={`text-right tabular-nums ${ok(value, required) ? "" : "border-destructive"}`}
      onChange={(e) => setValue(e.target.value)}
    />
  );

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Wialon · {isNew ? "шинэ нэгж" : `${row.owner_code} — ${ownerName(row.owner_code)}`}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {isNew && (
              <div className="sm:col-span-3">
                <F label="Эзэмшигч нэгж">
                  <Pick
                    value={owner}
                    onChange={setOwner}
                    disabled={ro}
                    options={free.map((o) => [o.code, `${o.code} — ${o.name}`])}
                  />
                </F>
              </div>
            )}
            <F label="Холбогдсон техник">{NumIn(connected, setConnected, true)}</F>
            <F label="Холбох (төлөвлөгөө)">{NumIn(planned, setPlanned)}</F>
            <F label="Түлшний мэдрэгч (төлөвлөгөө)">{NumIn(fuel, setFuel)}</F>
            <div className="sm:col-span-3">
              <F label="Тэмдэглэл">
                <Textarea
                  value={notes}
                  disabled={ro}
                  rows={2}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </F>
            </div>
          </div>
          <DialogActions
            isNew={isNew}
            ro={ro}
            saving={saving}
            ready={ready}
            canDelete={canDelete}
            onDelete={() => onDelete(row as GtrWialon)}
            onClose={onClose}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
