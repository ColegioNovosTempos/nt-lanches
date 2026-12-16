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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_sessions: {
        Row: {
          created_at: string
          expires_at: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          token_hash?: string
        }
        Relationships: []
      }
      atualizar: {
        Row: {
          created_at: string
          id: number
          numero: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          numero?: number | null
        }
        Update: {
          created_at?: string
          id?: number
          numero?: number | null
        }
        Relationships: []
      }
      employees: {
        Row: {
          allowed_periods: string[]
          can_withdraw: boolean
          created_at: string
          department: string
          id: string
          max_withdrawals_per_day: number | null
          name: string
          qr_code: string
          registration: string
          special_schedule_end: string | null
          special_schedule_start: string | null
          unit: string
        }
        ComputedFields: never
        Insert: {
          allowed_periods?: string[]
          can_withdraw?: boolean
          created_at?: string
          department?: string
          id?: string
          max_withdrawals_per_day?: number | null
          name: string
          qr_code: string
          registration: string
          special_schedule_end?: string | null
          special_schedule_start?: string | null
          unit?: string
        }
        Update: {
          allowed_periods?: string[]
          can_withdraw?: boolean
          created_at?: string
          department?: string
          id?: string
          max_withdrawals_per_day?: number | null
          name?: string
          qr_code?: string
          registration?: string
          special_schedule_end?: string | null
          special_schedule_start?: string | null
          unit?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          admin_pin: string
          afternoon_end: string
          afternoon_start: string
          block_after_withdrawal: boolean
          id: string
          max_withdrawals_per_day: number
          morning_end: string
          morning_start: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_pin: string
          afternoon_end?: string
          afternoon_start?: string
          block_after_withdrawal?: boolean
          id?: string
          max_withdrawals_per_day?: number
          morning_end?: string
          morning_start?: string
          updated_at?: string
        }
        Update: {
          admin_pin?: string
          afternoon_end?: string
          afternoon_start?: string
          block_after_withdrawal?: boolean
          id?: string
          max_withdrawals_per_day?: number
          morning_end?: string
          morning_start?: string
          updated_at?: string
        }
        Relationships: []
      }
      withdrawals: {
        Row: {
          date: string
          employee_id: string
          employee_name: string
          employee_registration: string
          id: string
          is_facial: boolean
          is_manual: boolean
          meal_type: string
          period: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          date?: string
          employee_id: string
          employee_name: string
          employee_registration: string
          id?: string
          is_facial?: boolean
          is_manual?: boolean
          meal_type: string
          period: string
          unit?: string
        }
        Update: {
          date?: string
          employee_id?: string
          employee_name?: string
          employee_registration?: string
          id?: string
          is_facial?: boolean
          is_manual?: boolean
          meal_type?: string
          period?: string
          unit?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_change_pin: { Args: { new_pin: string }; Returns: undefined }
      admin_login: { Args: { pin: string }; Returns: Json }
      admin_logout: { Args: Record<PropertyKey, never>; Returns: undefined }
      face_check_invite: { Args: { invite_token: string }; Returns: boolean }
      face_create_terminal: { Args: Record<PropertyKey, never>; Returns: Json }
      face_manage_enrollment: {
        Args: { operation: string; target_employee: string }
        Returns: Json
      }
      face_match_terminal: {
        Args: { probe: number[]; terminal_token: string }
        Returns: string
      }
      face_revoke_terminal: {
        Args: { terminal_token: string }
        Returns: undefined
      }
      face_submit_enrollment: {
        Args: {
          front_sample: number[]
          invite_token: string
          left_sample: number[]
          right_sample: number[]
        }
        Returns: undefined
      }
      face_submit_enrollment_samples: {
        Args: { invite_token: string; samples: Json }
        Returns: undefined
      }
      has_admin_session: { Args: Record<PropertyKey, never>; Returns: boolean }
      withdrawal_date: { Args: { ts: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
