import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { CamItem } from "@/lib/cam";
import type { Controller } from "@/lib/controllers";
import type { RcgItem } from "@/lib/rcg";
import type { RslItem } from "@/lib/rsl";

/**
 * Эрхлэгчдийн бүртгэлүүд (DCS/PLC, RSEL, CAM, RCG) — хянах самбарын товч мэдээлэлд.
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
