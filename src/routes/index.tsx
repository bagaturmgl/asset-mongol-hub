import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  RadioTower,
  Cctv,
  Atom,
  Cpu,
  Factory,
  LayoutDashboard,
  List,
  Loader2,
  LogIn,
  LogOut,
  MonitorSmartphone,
  Users,
  Truck,
  Flame,
  Server,
} from "lucide-react";

import { DeviceGroupPanel } from "@/components/DeviceGroupPanel";
import { OfflineBanner } from "@/components/OfflineBanner";
import { RegistryCard, type RegistryCardState } from "@/components/RegistryCard";
import { Button, buttonVariants } from "@/components/ui/button";
import { signOut, useAuth } from "@/hooks/useAuth";
import { useDashboardStats } from "@/hooks/useEquipment";
import {
  useCamItems,
  useControllers,
  useFas,
  useSrvItems,
  useGtr,
  useRcgItems,
  useRslItems,
} from "@/hooks/useRegistries";
import { summarizeGroups } from "@/lib/dashboard";
import { sectionLabel } from "@/lib/equipment";
import { useInstallPrompt, useOnlineStatus } from "@/lib/pwa";
import {
  summarizeCam,
  summarizeControllers,
  summarizeEquipment,
  summarizeFas,
  summarizeSrv,
  summarizeGtr,
  summarizeRcg,
  summarizeRsl,
  type RegistrySummary,
} from "@/lib/registry-summary";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Хянах самбар | ХМТАЦ-ийн ҮТ-н тоног төхөөрөмжийн бүртгэл" },
      {
        name: "description",
        content:
          "ХХХА, DCS/PLC, RSEL, CAM, RCG, GTR, FAS, SRV бүртгэлийн товч мэдээлэл; мэдрэгч, гүйцэтгэх механизм, цацрагийн тоног төхөөрөмж, анализаторын тоо, төрөл, насжилт.",
      },
      { property: "og:title", content: "Хянах самбар | ХМТАЦ-ийн ҮТ-н тоног төхөөрөмжийн бүртгэл" },
      {
        property: "og:description",
        content: "Тоног төхөөрөмжийн тоо, төрөл, насжилтын нэгдсэн статистик.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardPage,
});

type RegistryQuery<D> = {
  data: D | undefined;
  isError: boolean;
  fetchStatus: "fetching" | "paused" | "idle";
};

function DashboardPage() {
  const auth = useAuth();
  const online = useOnlineStatus();
  const { canInstall, install } = useInstallPrompt();
  const { data: items = [], isLoading, isError, failureCount, dataUpdatedAt } = useDashboardStats();
  const groups = useMemo(() => summarizeGroups(items), [items]);

  // Эрхлэгчдийн бүртгэл RLS-ээр хамгаалагдсан — зөвхөн нэвтэрсэн үед татна.
  const signedIn = !!auth.user;
  const controllers = useControllers(signedIn);
  const rsl = useRslItems(signedIn);
  const cam = useCamItems(signedIn);
  const rcg = useRcgItems(signedIn);
  const gtr = useGtr(signedIn);
  const fas = useFas(signedIn);
  const srv = useSrvItems(signedIn);

  const hasData = dataUpdatedAt > 0;
  const serverUnreachable = online && hasData && (isError || failureCount > 0);

  function card<D>(
    q: RegistryQuery<D>,
    summarize: (data: D) => RegistrySummary,
  ): { state: RegistryCardState; summary: RegistrySummary | null } {
    if (auth.loading) return { state: "loading", summary: null };
    if (!signedIn) return { state: "locked", summary: null };
    if (q.data) return { state: "ready", summary: summarize(q.data) };
    if (q.isError || q.fetchStatus === "paused") return { state: "error", summary: null };
    return { state: "loading", summary: null };
  }

  const equipmentCard: { state: RegistryCardState; summary: RegistrySummary | null } =
    isLoading && !items.length
      ? { state: "loading", summary: null }
      : isError && !hasData
        ? { state: "error", summary: null }
        : { state: "ready", summary: summarizeEquipment(items) };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-4">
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
              <span className={buttonVariants({ size: "sm" })} aria-current="page">
                <LayoutDashboard className="size-4" /> Хянах самбар
              </span>
              {/* preload="render": офлайн үед ч нээгдэхээр хуудасны кодыг урьдчилан татаж кэшлүүлнэ */}
              <Button size="sm" variant="ghost" asChild>
                <Link to="/equipment" preload="render">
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
              <Button size="sm" variant="ghost" asChild>
                <Link to="/srv">
                  <Server className="size-4" /> SRV
                </Link>
              </Button>
            </nav>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canInstall && (
              <Button variant="outline" onClick={() => void install()}>
                <MonitorSmartphone className="size-4" /> Апп суулгах
              </Button>
            )}
            {auth.isAdmin && (
              <Button variant="outline" asChild>
                <Link to="/users">
                  <Users className="size-4" /> Хэрэглэгчид
                </Link>
              </Button>
            )}
            {auth.user ? (
              <Button variant="ghost" onClick={() => void signOut()}>
                <LogOut className="size-4" />
                {auth.isAdmin
                  ? "Админ"
                  : auth.isEditor
                    ? "Бүх бүртгэл засагч"
                    : auth.section
                      ? sectionLabel(auth.section)
                      : auth.user.email}
              </Button>
            ) : (
              <Button variant="ghost" asChild>
                <Link to="/auth">
                  <LogIn className="size-4" /> Нэвтрэх
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <OfflineBanner
        offline={!online}
        serverUnreachable={serverUnreachable}
        savedAt={dataUpdatedAt}
        hasData={hasData}
      />

      <main className="mx-auto max-w-[1600px] space-y-8 px-4 py-8 sm:px-6">
        <section aria-labelledby="registries" className="space-y-4">
          <div>
            <h2 id="registries" className="text-xl font-semibold tracking-tight">
              Хянах самбар
            </h2>
            <p className="text-sm text-muted-foreground">
              Эрхлэгч тус бүрийн тоног төхөөрөмжийн товч мэдээлэл. Картыг дарж бүртгэл рүү орно.
              {!auth.loading &&
                !signedIn &&
                " DCS/PLC, RSEL, CAM, RCG, GTR, FAS, SRV нэвтэрсний дараа харагдана."}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <RegistryCard
              to="/equipment"
              code="ХХХА-н ТТ"
              title="Мэдрэгч, гүйцэтгэх механизм, цацраг, анализатор"
              icon={List}
              {...equipmentCard}
            />
            <RegistryCard
              to="/controllers"
              code="DCS/PLC"
              title="Контроллер, оролт гаралт"
              icon={Cpu}
              {...card(controllers, summarizeControllers)}
            />
            <RegistryCard
              to="/rsl"
              code="RSEL"
              title="Рентген шуурхай шинжилгээний лаборатори"
              icon={Atom}
              {...card(rsl, summarizeRsl)}
            />
            <RegistryCard
              to="/cam"
              code="CAM"
              title="Камер, бичигч"
              icon={Cctv}
              {...card(cam, summarizeCam)}
            />
            <RegistryCard
              to="/rcg"
              code="RCG"
              title="Радио холбоо"
              icon={RadioTower}
              {...card(rcg, summarizeRcg)}
            />
            <RegistryCard
              to="/gtr"
              code="GTR"
              title="Уул тээврийн автоматжуулалт (Питрам, Wialon)"
              icon={Truck}
              {...card(gtr, summarizeGtr)}
            />
            <RegistryCard
              to="/fas"
              code="FAS"
              title="Галын дохиоллын автомат систем"
              icon={Flame}
              {...card(fas, summarizeFas)}
            />
            <RegistryCard
              to="/srv"
              code="SRV"
              title="ҮТ сервер, ажлын станц, HMI"
              icon={Server}
              {...card(srv, summarizeSrv)}
            />
          </div>
        </section>

        <section aria-labelledby="xxxa-groups" className="space-y-4">
          <div>
            <h2 id="xxxa-groups" className="text-lg font-semibold tracking-tight">
              ХХХА-н ТТ — бүлэг, төрөл, насжилт
            </h2>
            <p className="text-sm text-muted-foreground">
              Нийт {items.length.toLocaleString("mn-MN")} тоног төхөөрөмж, бүлэг тус бүрээр төрөл ба
              насжилт.
            </p>
          </div>

          {isLoading && !items.length ? (
            <div className="flex justify-center py-20 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" aria-label="Ачаалж байна" />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-4">
              {groups.map((group) => (
                <DeviceGroupPanel key={group.code} group={group} grandTotal={items.length} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
