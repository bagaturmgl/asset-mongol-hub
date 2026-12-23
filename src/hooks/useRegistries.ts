import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { CamItem } from "@/lib/cam";
import type { Controller } from "@/lib/controllers";
import type { FasModel, FasObject, FasObjectItem } from "@/lib/fas";
import type { GtrItem, GtrMachine, GtrWialon } from "@/lib/gtr";
import type { RcgItem } from "@/lib/rcg";
import type { RslItem } from "@/lib/rsl";
import type { SrvItem } from "@/lib/srv";

/**
 * Эрхлэгчдийн бүртгэлүүд (DCS/PLC, RSEL, CAM, RCG, GTR, FAS, SRV) — хянах самбарын товч мэдээлэлд.
 * Query key, select нь тухайн бүртгэлийн хуудастайгаа ижил тул кэшээ хуваалцана.
 * RLS: зөвхөн эрхтэй (user_roles-д бичлэгтэй) нэвтэрсэн хэрэглэгч уншина.
 */
function useRegistry<T>(
  key: string,
  table: "controllers" | "rsl_equipment" | "cam_equipment" | "rcg_equipment" | "ot_computers",
  enabled: boolean,
) {
  return useQuery({
    queryKey: [key],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from(table).select("*").order("tag");
      if (error) throw error;
      return (data ?? []) as unknown as T[];
    },
  });
}

export const useControllers = (enabled: boolean) =>
  useRegistry<Controller>("controllers", "controllers", enabled);
export const useRslItems = (enabled: boolean) =>
  useRegistry<RslItem>("rsl-items", "rsl_equipment", enabled);
export const useCamItems = (enabled: boolean) =>
  useRegistry<CamItem>("cam-items", "cam_equipment", enabled);
export const useRcgItems = (enabled: boolean) =>
  useRegistry<RcgItem>("rcg-items", "rcg_equipment", enabled);
export const useSrvItems = (enabled: boolean) =>
  useRegistry<SrvItem>("srv-items", "ot_computers", enabled);

async function selectAll<T>(
  table:
    | "gtr_equipment"
    | "gtr_machines"
    | "gtr_wialon"
    | "fas_models"
    | "fas_objects"
    | "fas_object_items",
  order: string,
) {
  const { data, error } = await supabase.from(table).select("*").order(order);
  if (error) throw error;
  return (data ?? []) as unknown as T[];
}

/** GTR: тоноглол, техник, Wialon — гурвууланг нь ачаалсны дараа data бэлэн болно. */
export function useGtr(enabled: boolean) {
  const items = useQuery({
    queryKey: ["gtr-items"],
    enabled,
    queryFn: () => selectAll<GtrItem>("gtr_equipment", "tag"),
  });
  const machines = useQuery({
    queryKey: ["gtr-machines"],
    enabled,
    queryFn: () => selectAll<GtrMachine>("gtr_machines", "code"),
  });
  const wialon = useQuery({
    queryKey: ["gtr-wialon"],
    enabled,
    queryFn: () => selectAll<GtrWialon>("gtr_wialon", "owner_code"),
  });
  return combine({ items, machines, wialon });
}

type Q<T> = { data: T | undefined; isError: boolean; fetchStatus: "fetching" | "paused" | "idle" };
/** Хэд хэдэн query-г нэг болгоно: бүгд ачаалсны дараа data бэлэн. */
function combine<R extends Record<string, Q<unknown>>>(
  qs: R,
): {
  data: { [K in keyof R]: NonNullable<R[K]["data"]> } | undefined;
  isError: boolean;
  fetchStatus: "fetching" | "paused" | "idle";
} {
  const all = Object.values(qs);
  const ready = all.every((q) => q.data !== undefined);
  return {
    data: ready
      ? (Object.fromEntries(Object.entries(qs).map(([k, q]) => [k, q.data])) as {
          [K in keyof R]: NonNullable<R[K]["data"]>;
        })
      : undefined,
    isError: all.some((q) => q.isError),
    fetchStatus: all.some((q) => q.fetchStatus === "paused")
      ? "paused"
      : all.some((q) => q.fetchStatus === "fetching")
        ? "fetching"
        : "idle",
  };
}

/** FAS: нэгдсэн бүртгэл (загвар), объект (багц), бүрэлдэхүүн. */
export function useFas(enabled: boolean) {
  const models = useQuery({
    queryKey: ["fas-models"],
    enabled,
    queryFn: () => selectAll<FasModel>("fas_models", "sort"),
  });
  const objects = useQuery({
    queryKey: ["fas-objects"],
    enabled,
    queryFn: () => selectAll<FasObject>("fas_objects", "code"),
  });
  const items = useQuery({
    queryKey: ["fas-object-items"],
    enabled,
    queryFn: () => selectAll<FasObjectItem>("fas_object_items", "object_code"),
  });
  return combine({ models, objects, items });
}
