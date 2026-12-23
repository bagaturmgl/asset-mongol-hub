export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      cam_equipment: {
        Row: {
          cameras: number | null
          channels: number | null
          created_at: string
          id: string
          ip: string | null
          kind: string
          location: string | null
          maintenance_history: string | null
          manufacturer: string | null
          model: string | null
          network: string | null
          notes: string | null
          owner_code: string
          port: number | null
          serial: string | null
          status: string
          tag: string
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          cameras?: number | null
          channels?: number | null
          created_at?: string
          id?: string
          ip?: string | null
          kind: string
          location?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          model?: string | null
          network?: string | null
          notes?: string | null
          owner_code: string
          port?: number | null
          serial?: string | null
          status?: string
          tag: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          cameras?: number | null
          channels?: number | null
          created_at?: string
          id?: string
          ip?: string | null
          kind?: string
          location?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          model?: string | null
          network?: string | null
          notes?: string | null
          owner_code?: string
          port?: number | null
          serial?: string | null
          status?: string
          tag?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      controllers: {
        Row: {
          ch_ai: number | null
          ch_ao: number | null
          ch_di: number | null
          ch_do: number | null
          ch_pi: number | null
          commissioned: string | null
          created_at: string
          ctype: string
          eth_capacity: number | null
          eth_devices: number | null
          eth_signals: number | null
          id: string
          io_ai: number | null
          io_ao: number | null
          io_di: number | null
          io_do: number | null
          io_pi: number | null
          ip: string | null
          main_equipment: string | null
          main_equipment_name: string | null
          manufacturer: string | null
          mb_capacity: number | null
          mb_devices: number | null
          mb_signals: number | null
          mod_ai: number | null
          mod_ao: number | null
          mod_di: number | null
          mod_do: number | null
          mod_pi: number | null
          model: string | null
          notes: string | null
          pb_capacity: number | null
          pb_devices: number | null
          pb_signals: number | null
          section: string
          status: string
          sub_section: string | null
          tag: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ch_ai?: number | null
          ch_ao?: number | null
          ch_di?: number | null
          ch_do?: number | null
          ch_pi?: number | null
          commissioned?: string | null
          created_at?: string
          ctype: string
          eth_capacity?: number | null
          eth_devices?: number | null
          eth_signals?: number | null
          id?: string
          io_ai?: number | null
          io_ao?: number | null
          io_di?: number | null
          io_do?: number | null
          io_pi?: number | null
          ip?: string | null
          main_equipment?: string | null
          main_equipment_name?: string | null
          manufacturer?: string | null
          mb_capacity?: number | null
          mb_devices?: number | null
          mb_signals?: number | null
          mod_ai?: number | null
          mod_ao?: number | null
          mod_di?: number | null
          mod_do?: number | null
          mod_pi?: number | null
          model?: string | null
          notes?: string | null
          pb_capacity?: number | null
          pb_devices?: number | null
          pb_signals?: number | null
          section: string
          status?: string
          sub_section?: string | null
          tag: string
          unit: string
          updated_at?: string
        }
        Update: {
          ch_ai?: number | null
          ch_ao?: number | null
          ch_di?: number | null
          ch_do?: number | null
          ch_pi?: number | null
          commissioned?: string | null
          created_at?: string
          ctype?: string
          eth_capacity?: number | null
          eth_devices?: number | null
          eth_signals?: number | null
          id?: string
          io_ai?: number | null
          io_ao?: number | null
          io_di?: number | null
          io_do?: number | null
          io_pi?: number | null
          ip?: string | null
          main_equipment?: string | null
          main_equipment_name?: string | null
          manufacturer?: string | null
          mb_capacity?: number | null
          mb_devices?: number | null
          mb_signals?: number | null
          mod_ai?: number | null
          mod_ao?: number | null
          mod_di?: number | null
          mod_do?: number | null
          mod_pi?: number | null
          model?: string | null
          notes?: string | null
          pb_capacity?: number | null
          pb_devices?: number | null
          pb_signals?: number | null
          section?: string
          status?: string
          sub_section?: string | null
          tag?: string
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      equipment: {
        Row: {
          asset_serial: string | null
          category: string
          created_at: string
          factory_serial: string | null
          function_code: string | null
          id: string
          isotope: string | null
          main_equipment: string
          main_equipment_name: string | null
          maintenance_history: string | null
          manufacturer: string | null
          model: string | null
          notes: string | null
          parameter: string | null
          section: string
          sequence: string
          source_code: string | null
          source_serial: string | null
          status: string
          sub_section: string
          subtype: string
          tag_name: string
          unit: string
          updated_at: string
          year: string
        }
        ComputedFields: never
        Insert: {
          asset_serial?: string | null
          category: string
          created_at?: string
          factory_serial?: string | null
          function_code?: string | null
          id?: string
          isotope?: string | null
          main_equipment: string
          main_equipment_name?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          model?: string | null
          notes?: string | null
          parameter?: string | null
          section: string
          sequence: string
          source_code?: string | null
          source_serial?: string | null
          status?: string
          sub_section: string
          subtype: string
          tag_name: string
          unit: string
          updated_at?: string
          year: string
        }
        Update: {
          asset_serial?: string | null
          category?: string
          created_at?: string
          factory_serial?: string | null
          function_code?: string | null
          id?: string
          isotope?: string | null
          main_equipment?: string
          main_equipment_name?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          model?: string | null
          notes?: string | null
          parameter?: string | null
          section?: string
          sequence?: string
          source_code?: string | null
          source_serial?: string | null
          status?: string
          sub_section?: string
          subtype?: string
          tag_name?: string
          unit?: string
          updated_at?: string
          year?: string
        }
        Relationships: []
      }
      fas_models: {
        Row: {
          category: string
          code: string
          created_at: string
          device_type: string
          model: string
          notes: string | null
          old_share_pct: number | null
          per_unit: boolean
          quantity: number
          sort: number
          spec: string | null
          updated_at: string
          vendor: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          code: string
          created_at?: string
          device_type: string
          model: string
          notes?: string | null
          old_share_pct?: number | null
          per_unit?: boolean
          quantity?: number
          sort?: number
          spec?: string | null
          updated_at?: string
          vendor?: string | null
        }
        Update: {
          category?: string
          code?: string
          created_at?: string
          device_type?: string
          model?: string
          notes?: string | null
          old_share_pct?: number | null
          per_unit?: boolean
          quantity?: number
          sort?: number
          spec?: string | null
          updated_at?: string
          vendor?: string | null
        }
        Relationships: []
      }
      fas_object_items: {
        Row: {
          model_code: string
          object_code: string
          quantity: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          model_code: string
          object_code: string
          quantity: number
          updated_at?: string
        }
        Update: {
          model_code?: string
          object_code?: string
          quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fas_object_items_model_code_fkey"
            columns: ["model_code"]
            isOneToOne: false
            referencedRelation: "fas_models"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "fas_object_items_object_code_fkey"
            columns: ["object_code"]
            isOneToOne: false
            referencedRelation: "fas_objects"
            referencedColumns: ["code"]
          },
        ]
      }
      fas_objects: {
        Row: {
          code: string
          connection: string | null
          created_at: string
          egida_no: string | null
          extinguishing: boolean
          installed_year: number | null
          location: string | null
          name: string
          notes: string | null
          owner_code: string
          status: string
          tag: string
          updated_at: string
          upgraded_year: number | null
          voice: boolean
          zones: number | null
        }
        ComputedFields: never
        Insert: {
          code: string
          connection?: string | null
          created_at?: string
          egida_no?: string | null
          extinguishing?: boolean
          installed_year?: number | null
          location?: string | null
          name: string
          notes?: string | null
          owner_code: string
          status?: string
          tag: string
          updated_at?: string
          upgraded_year?: number | null
          voice?: boolean
          zones?: number | null
        }
        Update: {
          code?: string
          connection?: string | null
          created_at?: string
          egida_no?: string | null
          extinguishing?: boolean
          installed_year?: number | null
          location?: string | null
          name?: string
          notes?: string | null
          owner_code?: string
          status?: string
          tag?: string
          updated_at?: string
          upgraded_year?: number | null
          voice?: boolean
          zones?: number | null
        }
        Relationships: []
      }
      gtr_equipment: {
        Row: {
          created_at: string
          device: string
          id: string
          machine_code: string | null
          maintenance_history: string | null
          manufacturer: string | null
          model: string | null
          notes: string | null
          serial: string | null
          status: string
          tag: string
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device: string
          id?: string
          machine_code?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          model?: string | null
          notes?: string | null
          serial?: string | null
          status?: string
          tag: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          created_at?: string
          device?: string
          id?: string
          machine_code?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          model?: string | null
          notes?: string | null
          serial?: string | null
          status?: string
          tag?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "gtr_equipment_machine_code_fkey"
            columns: ["machine_code"]
            isOneToOne: false
            referencedRelation: "gtr_machines"
            referencedColumns: ["code"]
          },
        ]
      }
      gtr_machines: {
        Row: {
          capacity: string | null
          code: string
          created_at: string
          kind: string
          model: string | null
          name: string
          notes: string | null
          owner_code: string
          pitram: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: string | null
          code: string
          created_at?: string
          kind: string
          model?: string | null
          name: string
          notes?: string | null
          owner_code?: string
          pitram?: boolean
          updated_at?: string
        }
        Update: {
          capacity?: string | null
          code?: string
          created_at?: string
          kind?: string
          model?: string | null
          name?: string
          notes?: string | null
          owner_code?: string
          pitram?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      gtr_wialon: {
        Row: {
          connected: number
          fuel_planned: number | null
          notes: string | null
          owner_code: string
          planned: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connected?: number
          fuel_planned?: number | null
          notes?: string | null
          owner_code: string
          planned?: number | null
          updated_at?: string
        }
        Update: {
          connected?: number
          fuel_planned?: number | null
          notes?: string | null
          owner_code?: string
          planned?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      ot_computers: {
        Row: {
          cluster: string | null
          controllers: string | null
          cores: number | null
          cpu: string | null
          created_at: string
          disk_tb: number | null
          grp: string
          host: string | null
          id: string
          ip: string | null
          kind: string
          location: string | null
          main_equipment: string | null
          maintenance_history: string | null
          manufacturer: string | null
          model: string | null
          name: string | null
          notes: string | null
          os: string | null
          owner_system: string | null
          powered_on: boolean | null
          rack: string | null
          ram_gb: number | null
          responsible: string | null
          role: string | null
          screens: number | null
          section: string | null
          serial: string | null
          serves: string | null
          software: string | null
          status: string
          sub_section: string | null
          tag: string
          threads: number | null
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          cluster?: string | null
          controllers?: string | null
          cores?: number | null
          cpu?: string | null
          created_at?: string
          disk_tb?: number | null
          grp: string
          host?: string | null
          id?: string
          ip?: string | null
          kind: string
          location?: string | null
          main_equipment?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          model?: string | null
          name?: string | null
          notes?: string | null
          os?: string | null
          owner_system?: string | null
          powered_on?: boolean | null
          rack?: string | null
          ram_gb?: number | null
          responsible?: string | null
          role?: string | null
          screens?: number | null
          section?: string | null
          serial?: string | null
          serves?: string | null
          software?: string | null
          status?: string
          sub_section?: string | null
          tag: string
          threads?: number | null
          updated_at?: string
          year?: number | null
        }
        Update: {
          cluster?: string | null
          controllers?: string | null
          cores?: number | null
          cpu?: string | null
          created_at?: string
          disk_tb?: number | null
          grp?: string
          host?: string | null
          id?: string
          ip?: string | null
          kind?: string
          location?: string | null
          main_equipment?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          model?: string | null
          name?: string | null
          notes?: string | null
          os?: string | null
          owner_system?: string | null
          powered_on?: boolean | null
          rack?: string | null
          ram_gb?: number | null
          responsible?: string | null
          role?: string | null
          screens?: number | null
          section?: string | null
          serial?: string | null
          serves?: string | null
          software?: string | null
          status?: string
          sub_section?: string | null
          tag?: string
          threads?: number | null
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      rcg_config: {
        Row: {
          color_code: string | null
          dmo: string | null
          equipment_id: string
          frequency: string | null
          issi: string | null
          radio_id: string | null
          talkgroup_id: string | null
          talkgroups: string | null
          tei: string | null
          tone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color_code?: string | null
          dmo?: string | null
          equipment_id: string
          frequency?: string | null
          issi?: string | null
          radio_id?: string | null
          talkgroup_id?: string | null
          talkgroups?: string | null
          tei?: string | null
          tone?: string | null
          updated_at?: string
        }
        Update: {
          color_code?: string | null
          dmo?: string | null
          equipment_id?: string
          frequency?: string | null
          issi?: string | null
          radio_id?: string | null
          talkgroup_id?: string | null
          talkgroups?: string | null
          tei?: string | null
          tone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rcg_config_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: true
            referencedRelation: "rcg_equipment"
            referencedColumns: ["id"]
          },
        ]
      }
      rcg_equipment: {
        Row: {
          created_at: string
          holder: string | null
          id: string
          kind: string
          location: string | null
          maintenance_history: string | null
          manufacturer: string | null
          mode: string | null
          model: string | null
          notes: string | null
          owner_code: string
          serial: string | null
          status: string
          sub_unit: string | null
          system: string | null
          tag: string
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          holder?: string | null
          id?: string
          kind: string
          location?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          mode?: string | null
          model?: string | null
          notes?: string | null
          owner_code: string
          serial?: string | null
          status?: string
          sub_unit?: string | null
          system?: string | null
          tag: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          created_at?: string
          holder?: string | null
          id?: string
          kind?: string
          location?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          mode?: string | null
          model?: string | null
          notes?: string | null
          owner_code?: string
          serial?: string | null
          status?: string
          sub_unit?: string | null
          system?: string | null
          tag?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      rsl_equipment: {
        Row: {
          activity_date: string | null
          activity_mbq: number | null
          analyzer_code: string | null
          category: string
          code: string | null
          commissioned: string | null
          created_at: string
          id: string
          isotope: string | null
          kind: string | null
          line: string | null
          maintenance_history: string | null
          manufacturer: string | null
          model: string | null
          notes: string | null
          permit_no: string | null
          points: string | null
          sample_name: string | null
          section: string | null
          serial: string | null
          source_code: string | null
          status: string
          sub_section: string | null
          tag: string
          trace: string | null
          updated_at: string
          utilization: number | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          activity_date?: string | null
          activity_mbq?: number | null
          analyzer_code?: string | null
          category: string
          code?: string | null
          commissioned?: string | null
          created_at?: string
          id?: string
          isotope?: string | null
          kind?: string | null
          line?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          model?: string | null
          notes?: string | null
          permit_no?: string | null
          points?: string | null
          sample_name?: string | null
          section?: string | null
          serial?: string | null
          source_code?: string | null
          status?: string
          sub_section?: string | null
          tag: string
          trace?: string | null
          updated_at?: string
          utilization?: number | null
          year?: number | null
        }
        Update: {
          activity_date?: string | null
          activity_mbq?: number | null
          analyzer_code?: string | null
          category?: string
          code?: string | null
          commissioned?: string | null
          created_at?: string
          id?: string
          isotope?: string | null
          kind?: string | null
          line?: string | null
          maintenance_history?: string | null
          manufacturer?: string | null
          model?: string | null
          notes?: string | null
          permit_no?: string | null
          points?: string | null
          sample_name?: string | null
          section?: string | null
          serial?: string | null
          source_code?: string | null
          status?: string
          sub_section?: string | null
          tag?: string
          trace?: string | null
          updated_at?: string
          utilization?: number | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rsl_equipment_trace_fkey"
            columns: ["trace"]
            isOneToOne: false
            referencedRelation: "rsl_traces"
            referencedColumns: ["code"]
          },
        ]
      }
      rsl_traces: {
        Row: {
          analyzer_code: string | null
          ap_group: string | null
          code: string
          created_at: string
          length_m: number | null
          notes: string | null
          sample_name: string | null
          section: string | null
          signal_m: number | null
          sub_section: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          analyzer_code?: string | null
          ap_group?: string | null
          code: string
          created_at?: string
          length_m?: number | null
          notes?: string | null
          sample_name?: string | null
          section?: string | null
          signal_m?: number | null
          sub_section?: string | null
          updated_at?: string
        }
        Update: {
          analyzer_code?: string | null
          ap_group?: string | null
          code?: string
          created_at?: string
          length_m?: number | null
          notes?: string | null
          sample_name?: string | null
          section?: string | null
          signal_m?: number | null
          sub_section?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          section: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          section?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          section?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_edit_cam: { Args: { _user_id: string }; Returns: boolean }
      can_edit_controllers: { Args: { _user_id: string }; Returns: boolean }
      can_edit_ot_computers: { Args: { _user_id: string; _grp: string }; Returns: boolean }
      can_edit_fas: { Args: { _user_id: string }; Returns: boolean }
      can_edit_gtr: { Args: { _user_id: string }; Returns: boolean }
      can_edit_rcg: { Args: { _user_id: string }; Returns: boolean }
      can_edit_rsl: { Args: { _user_id: string }; Returns: boolean }
      can_edit_section: {
        Args: { _section: string; _user_id: string }
        Returns: boolean
      }
      dashboard_equipment_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          function_code: string
          manufacturer: string
          parameter: string
          subtype: string
          unit: string
          year: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "section_user"
        | "controller_editor"
        | "rsl_editor"
        | "editor"
        | "cam_editor"
        | "rcg_editor"
        | "gtr_editor"
        | "fas_editor"
        | "srv_editor"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "section_user",
        "controller_editor",
        "rsl_editor",
        "editor",
        "cam_editor",
        "rcg_editor",
        "gtr_editor",
        "fas_editor",
        "srv_editor",
      ],
    },
  },
} as const
