import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { CamItem } from "@/lib/cam";
import type { Controller } from "@/lib/controllers";
import type { GtrItem, GtrMachine, GtrWialon } from "@/lib/gtr";
import type { RcgItem } from "@/lib/rcg";
import type { RslItem } from "@/lib/rsl";

/**
 * Эрхлэгчдийн бүртгэлүүд (DCS/PLC, RSEL, CAM, RCG, GTR) — хянах самбарын товч мэдээлэлд.
 * Query key, select нь тухайн бүртгэлийн хуудастайгаа ижил тул кэшээ хуваалцана.
 * RLS: зөвхөн эрхтэй (user_roles-д бичлэгтэй) нэвтэрсэн хэрэглэгч уншина.
 */
function useRegistry<T>(
  key: string,
  table: "controllers" | "rsl_equipment" | "cam_equipment" | "rcg_equipment",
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

async function selectAll<T>(table: "gtr_equipment" | "gtr_machines" | "gtr_wialon", order: string) {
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
  const all = [items, machines, wialon];
  return {
    data:
      items.data && machines.data && wialon.data
        ? { items: items.data, machines: machines.data, wialon: wialon.data }
        : undefined,
    isError: all.some((q) => q.isError),
    fetchStatus: all.some((q) => q.fetchStatus === "paused")
      ? ("paused" as const)
      : all.some((q) => q.fetchStatus === "fetching")
        ? ("fetching" as const)
        : ("idle" as const),
  };
}
