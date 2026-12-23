import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { SECTIONS } from "@/lib/equipment";

/**
 * Системээс гарах. Анхдагч (global) нь бүх төхөөрөмжөөс гаргадаг ч сүлжээгүй үед
 * алдаа буцаагаад нэвтэрсэн хэвээр үлдээдэг — тэр үед зөвхөн энэ төхөөрөмжөөс гаргана.
 * Аль ч тохиолдолд SIGNED_OUT үүсч, офлайн хуулбар устна (__root.tsx).
 */
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) await supabase.auth.signOut({ scope: "local" });
}

export type Access = {
  user: User | null;
  isAdmin: boolean;
  /** Бүх бүртгэлийг засах эрх (устгах, хэрэглэгч удирдах эрхгүй). */
  isEditor: boolean;
  /** DCS/PLC бүртгэл нэмэх/засах эрх (админ, ASU инженер, бүх бүртгэл засагч). */
  canEditControllers: boolean;
  /** DCS/PLC-ийн зөвхөн Fieldbus холболтын тоо засах эрх: SRV админ (бүрэн засах эрхтэй бол энэ хамаагүй). */
  canEditFieldbus: boolean;
  /** RSL (РШШЛХ) бүртгэл нэмэх/засах эрх (админ эсвэл RSL инженер). */
  canEditRsl: boolean;
  /** CAM (камер, бичигч) бүртгэл нэмэх/засах эрх (админ, CAM инженер, бүх бүртгэл засагч). */
  canEditCam: boolean;
  /** RCG (радио холбоо) бүртгэл нэмэх/засах эрх (админ, RCG инженер, бүх бүртгэл засагч). */
  canEditRcg: boolean;
  /** GTR (УТАТАХ — Питрамын тоноглол) бүртгэл нэмэх/засах эрх (админ, GTR инженер, бүх бүртгэл засагч). */
  canEditGtr: boolean;
  /** FAS (галын дохиоллын автомат систем) бүртгэл нэмэх/засах эрх (админ, FAS инженер, бүх бүртгэл засагч). */
  canEditFas: boolean;
  /** Физик, виртуаль сервер засах эрх: SRV админ, админ, бүх бүртгэл засагч. */
  canEditSrv: boolean;
  /** Ажлын станц, HMI засах эрх: ASU инженер, админ, бүх бүртгэл засагч. */
  canEditStations: boolean;
  /** Хэрэглэгчид оноосон бүх хэсгийн код (админд хоосон). */
  sections: string[];
  /**
   * Харуулахад зориулсан: нэг хэсэгтэй бол түүний код, олон бол "KSI, IFO", байхгүй бол null.
   * Эрхийг үүгээр биш, canEdit()-ээр шалгана.
   */
  section: string | null;
  loading: boolean;
};

const EMPTY: Omit<Access, "loading"> = {
  user: null,
  isAdmin: false,
  isEditor: false,
  canEditControllers: false,
  canEditFieldbus: false,
  canEditRsl: false,
  canEditCam: false,
  canEditRcg: false,
  canEditGtr: false,
  canEditFas: false,
  canEditSrv: false,
  canEditStations: false,
  sections: [],
  section: null,
};

export function useAuth(): Access & { canEdit: (section: string) => boolean } {
  const [state, setState] = useState<Access>({ ...EMPTY, loading: true });

  useEffect(() => {
    let active = true;
    async function load(user: User | null) {
      if (!user) {
        if (active) setState({ ...EMPTY, loading: false });
        return;
      }
      const { data } = await supabase
        .from("user_roles")
        .select("role, section")
        .eq("user_id", user.id);
      if (!active) return;
      const rows = data ?? [];
      const isEditor = rows.some((r) => r.role === "editor");
      // Бүх бүртгэл засагч бүх хэсгийг засна
      const sections = isEditor
        ? SECTIONS.map((s) => s.code)
        : [
            ...new Set(
              rows
                .filter((r) => r.role === "section_user" && r.section)
                .map((r) => r.section as string),
            ),
          ].sort();
      setState({
        user,
        isAdmin: rows.some((r) => r.role === "admin"),
        isEditor,
        canEditControllers: rows.some((r) =>
          ["admin", "controller_editor", "editor"].includes(r.role),
        ),
        canEditFieldbus: rows.some((r) => r.role === "srv_editor"),
        canEditRsl: rows.some(
          (r) => r.role === "admin" || r.role === "rsl_editor" || r.role === "editor",
        ),
        canEditCam: rows.some(
          (r) => r.role === "admin" || r.role === "cam_editor" || r.role === "editor",
        ),
        canEditRcg: rows.some(
          (r) => r.role === "admin" || r.role === "rcg_editor" || r.role === "editor",
        ),
        canEditGtr: rows.some(
          (r) => r.role === "admin" || r.role === "gtr_editor" || r.role === "editor",
        ),
        canEditFas: rows.some(
          (r) => r.role === "admin" || r.role === "fas_editor" || r.role === "editor",
        ),
        canEditSrv: rows.some((r) => ["admin", "srv_editor", "editor"].includes(r.role)),
        canEditStations: rows.some((r) =>
          ["admin", "controller_editor", "editor"].includes(r.role),
        ),
        sections,
        section: sections.length ? sections.join(", ") : null,
        loading: false,
      });
    }
    supabase.auth.getSession().then(({ data }) => load(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setTimeout(() => load(session?.user ?? null), 0);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return {
    ...state,
    canEdit: (section: string) => state.isAdmin || state.sections.includes(section),
  };
}
