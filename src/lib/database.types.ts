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
    PostgrestVersion: "17.2"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      announcement_comments: {
        Row: {
          announcement_id: string
          author_id: string
          content: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          author_id?: string
          content: string
          created_at?: string
          id?: string
        }
        Update: {
          announcement_id?: string
          author_id?: string
          content?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_comments_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          author_id: string
          category: string
          content: string
          created_at: string
          event_date: string | null
          event_time: string | null
          group_id: string
          id: string
          is_pinned: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          category?: string
          content?: string
          created_at?: string
          event_date?: string | null
          event_time?: string | null
          group_id?: string
          id?: string
          is_pinned?: boolean
          title: string
        }
        Update: {
          author_id?: string
          category?: string
          content?: string
          created_at?: string
          event_date?: string | null
          event_time?: string | null
          group_id?: string
          id?: string
          is_pinned?: boolean
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "study_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      class_sessions: {
        Row: {
          created_by: string
          group_id: string
          id: string
          published_at: string | null
          raw_notes: string
          session_date: string
          session_number: number
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_by?: string
          group_id?: string
          id?: string
          published_at?: string | null
          raw_notes?: string
          session_date: string
          session_number: number
          status?: string
          title: string
        }
        Update: {
          created_by?: string
          group_id?: string
          id?: string
          published_at?: string | null
          raw_notes?: string
          session_date?: string
          session_number?: number
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_sessions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sessions_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "study_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      feedbacks: {
        Row: {
          ai_draft: string
          created_at: string
          final_content: string | null
          id: string
          metrics_snapshot: NonNullable<Json>
          period_end: string
          period_start: string
          professor_id: string
          sent_at: string | null
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          ai_draft?: string
          created_at?: string
          final_content?: string | null
          id?: string
          metrics_snapshot?: NonNullable<Json>
          period_end: string
          period_start: string
          professor_id?: string
          sent_at?: string | null
          status?: string
          student_id: string
        }
        Update: {
          ai_draft?: string
          created_at?: string
          final_content?: string | null
          id?: string
          metrics_snapshot?: NonNullable<Json>
          period_end?: string
          period_start?: string
          professor_id?: string
          sent_at?: string | null
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedbacks_professor_id_fkey"
            columns: ["professor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedbacks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          group_id: string
          is_content_admin: boolean
          is_leader: boolean
          joined_at: string
          member_role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          is_content_admin?: boolean
          is_leader?: boolean
          joined_at?: string
          member_role?: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          group_id?: string
          is_content_admin?: boolean
          is_leader?: boolean
          joined_at?: string
          member_role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "study_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invite_codes: {
        Row: {
          assigned_role: Database["public"]["Enums"]["user_role"]
          code: string
          created_at: string
          created_by: string | null
          group_id: string | null
          is_content_admin: boolean
          label: string
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_role: Database["public"]["Enums"]["user_role"]
          code: string
          created_at?: string
          created_by?: string | null
          group_id?: string | null
          is_content_admin?: boolean
          label: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          assigned_role?: Database["public"]["Enums"]["user_role"]
          code?: string
          created_at?: string
          created_by?: string | null
          group_id?: string | null
          is_content_admin?: boolean
          label?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invite_codes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invite_codes_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "study_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      nudges: {
        Row: {
          created_at: string
          id: string
          kind: string
          kst_date: string
          message: string
          receiver_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          kst_date?: string
          message: string
          receiver_id: string
          sender_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          kst_date?: string
          message?: string
          receiver_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nudges_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nudges_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      perspectives: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          kst_date: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          content: string
          created_at?: string
          id?: string
          kst_date: string
          owner_id: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          kst_date?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perspectives_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perspectives_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_tasks: {
        Row: {
          actual_minutes: number | null
          actual_seconds: number | null
          completed_at: string | null
          id: string
          is_completed: boolean
          note: string | null
          plan_id: string
          scheduled_date: string
          target_minutes: number | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_minutes?: number | null
          actual_seconds?: number | null
          completed_at?: string | null
          id?: string
          is_completed?: boolean
          note?: string | null
          plan_id: string
          scheduled_date: string
          target_minutes?: number | null
          title: string
          user_id?: string
        }
        Update: {
          actual_minutes?: number | null
          actual_seconds?: number | null
          completed_at?: string | null
          id?: string
          is_completed?: boolean
          note?: string | null
          plan_id?: string
          scheduled_date?: string
          target_minutes?: number | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_tasks_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_tasks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_color: string
          created_at: string
          display_name: string
          email: string
          id: string
          quiet_end_hour: number
          quiet_start_hour: number
        }
        ComputedFields: never
        Insert: {
          avatar_color?: string
          created_at?: string
          display_name: string
          email: string
          id: string
          quiet_end_hour?: number
          quiet_start_hour?: number
        }
        Update: {
          avatar_color?: string
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          quiet_end_hour?: number
          quiet_start_hour?: number
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reflections: {
        Row: {
          content: string
          kst_date: string
          updated_at: string
          user_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          content: string
          kst_date: string
          updated_at?: string
          user_id?: string
          visibility?: string
        }
        Update: {
          content?: string
          kst_date?: string
          updated_at?: string
          user_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "reflections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      session_attendance: {
        Row: {
          attended: boolean
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attended: boolean
          session_id: string
          user_id?: string
        }
        Update: {
          attended?: boolean
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_attendance_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      study_groups: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_groups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      study_materials: {
        Row: {
          anki_storage_path: string | null
          audio_manifest: NonNullable<Json>
          created_at: string
          id: string
          pdf_storage_path: string | null
          session_id: string
          structured_json: NonNullable<Json>
          tts_voice: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anki_storage_path?: string | null
          audio_manifest?: NonNullable<Json>
          created_at?: string
          id?: string
          pdf_storage_path?: string | null
          session_id: string
          structured_json: NonNullable<Json>
          tts_voice?: string
          updated_at?: string
        }
        Update: {
          anki_storage_path?: string | null
          audio_manifest?: NonNullable<Json>
          created_at?: string
          id?: string
          pdf_storage_path?: string | null
          session_id?: string
          structured_json?: NonNullable<Json>
          tts_voice?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_materials_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      study_plans: {
        Row: {
          color: string
          created_at: string
          description: string | null
          end_date: string
          id: string
          start_date: string
          title: string
          track: string | null
          user_id: string
          visibility: Database["public"]["Enums"]["plan_visibility"]
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          description?: string | null
          end_date: string
          id?: string
          start_date: string
          title: string
          track?: string | null
          user_id?: string
          visibility?: Database["public"]["Enums"]["plan_visibility"]
        }
        Update: {
          color?: string
          created_at?: string
          description?: string | null
          end_date?: string
          id?: string
          start_date?: string
          title?: string
          track?: string | null
          user_id?: string
          visibility?: Database["public"]["Enums"]["plan_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "study_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      task_sessions: {
        Row: {
          ended_at: string | null
          id: string
          started_at: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ended_at?: string | null
          id?: string
          started_at?: string
          task_id: string
          user_id?: string
        }
        Update: {
          ended_at?: string | null
          id?: string
          started_at?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_sessions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "plan_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_announce: { Args: Record<PropertyKey, never>; Returns: boolean }
      group_board: {
        Args: { p_date: string }
        Returns: {
          active_dates: string[]
          avatar_color: string
          completed: number
          display_name: string
          has_plans: boolean
          member_role: Database["public"]["Enums"]["user_role"]
          numbers_visible: boolean
          tasks: Json
          total: number
          user_id: string
        }[]
      }
      is_leader: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_professor: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_feedbacks: {
        Args: Record<PropertyKey, never>
        Returns: {
          final_content: string
          id: string
          period_end: string
          period_start: string
          professor_name: string
          sent_at: string
        }[]
      }
      my_group_id: { Args: Record<PropertyKey, never>; Returns: string }
      redeem_invite: {
        Args: {
          p_code: string
          p_display_name: string
          p_email: string
          p_group_name: string
          p_user_id: string
        }
        Returns: string
      }
      same_group: { Args: { other: string }; Returns: boolean }
      transfer_leadership: {
        Args: { p_new_leader: string }
        Returns: undefined
      }
    }
    Enums: {
      plan_visibility: "public" | "progress_only" | "professor_only" | "private"
      user_role: "student" | "professor"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      plan_visibility: ["public", "progress_only", "professor_only", "private"],
      user_role: ["student", "professor"],
    },
  },
} as const
