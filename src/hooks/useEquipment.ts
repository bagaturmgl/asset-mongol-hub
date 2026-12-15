import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Equipment } from "@/lib/equipment";

/** ХХХА-н бүртгэлийн жагсаалт; офлайн хуулбар (offline-cache) ч энэ түлхүүрээр хадгалагдана. */
export const EQUIPMENT_QUERY_KEY = ["equipment"] as const;

async function fetchAllEquipment(): Promise<Equipment[]> {
  const PAGE = 1000;
  const all: Equipment[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("equipment")
      .select("*")
      .order("created_at", { ascending: false })
      .order("tag_name", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...((data ?? []) as Equipment[]));
    if (!data || data.length < PAGE) break;
  }
  return all;
}

export function useEquipment() {
  return useQuery({ queryKey: EQUIPMENT_QUERY_KEY, queryFn: fetchAllEquipment });
}

/** Хянах самбарын статистик: нэвтрээгүй хүнд ч нээлттэй, зөвхөн ангиллын талбарууд. */
async function fetchDashboardStats(): Promise<Equipment[]> {
  const PAGE = 1000;
  const all: Equipment[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .rpc("dashboard_equipment_stats")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...((data ?? []) as unknown as Equipment[]));
    if (!data || data.length < PAGE) break;
  }
  return all;
}

export function useDashboardStats() {
  return useQuery({ queryKey: ["dashboard-stats"], queryFn: fetchDashboardStats });
}
