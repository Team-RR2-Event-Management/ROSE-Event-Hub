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
    PostgrestVersion: "14.18"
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
      action_tokens: {
        Row: {
          booking_id: string
          created_at: string
          expires_at: string
          id: string
          purpose: string
          token_hash: string
          used_at: string | null
        }
        Insert: {
          booking_id: string
          created_at?: string
          expires_at: string
          id?: string
          purpose: string
          token_hash: string
          used_at?: string | null
        }
        Update: {
          booking_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          purpose?: string
          token_hash?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "action_tokens_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          booked_by: string
          consent_at: string
          created_at: string
          email: string | null
          event_id: string
          first_name: string | null
          id: string
          is_18_plus: boolean
          leader_id: string | null
          locale: string
          offer_email_claimed_at: string | null
          offer_expires_at: string | null
          offered_at: string | null
          reference: string | null
          reminder_1d_sent_at: string | null
          reminder_3d_sent_at: string | null
          slot_id: string
          status: string
          updated_at: string
          waitlist_position: number | null
        }
        Insert: {
          booked_by?: string
          consent_at: string
          created_at?: string
          email?: string | null
          event_id: string
          first_name?: string | null
          id?: string
          is_18_plus: boolean
          leader_id?: string | null
          locale?: string
          offer_email_claimed_at?: string | null
          offer_expires_at?: string | null
          offered_at?: string | null
          reference?: string | null
          reminder_1d_sent_at?: string | null
          reminder_3d_sent_at?: string | null
          slot_id: string
          status: string
          updated_at?: string
          waitlist_position?: number | null
        }
        Update: {
          booked_by?: string
          consent_at?: string
          created_at?: string
          email?: string | null
          event_id?: string
          first_name?: string | null
          id?: string
          is_18_plus?: boolean
          leader_id?: string | null
          locale?: string
          offer_email_claimed_at?: string | null
          offer_expires_at?: string | null
          offered_at?: string | null
          reference?: string | null
          reminder_1d_sent_at?: string | null
          reminder_3d_sent_at?: string | null
          slot_id?: string
          status?: string
          updated_at?: string
          waitlist_position?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "time_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      event_leaders: {
        Row: {
          created_at: string
          event_id: string
          id: string
          leader_id: string
          ref_code: string
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          leader_id: string
          ref_code?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          leader_id?: string
          ref_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_leaders_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_leaders_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          auto_offer: boolean
          cancelled_at: string | null
          cancelled_from: string | null
          capacity: number
          created_at: string
          created_by: string | null
          description: string
          event_date: string
          id: string
          location: string
          notified_status: string | null
          postcode: string | null
          promotion_status: string
          purged_at: string | null
          status: string
          title: string
          town: string | null
          updated_at: string
          waitlist_enabled: boolean
        }
        Insert: {
          auto_offer?: boolean
          cancelled_at?: string | null
          cancelled_from?: string | null
          capacity: number
          created_at?: string
          created_by?: string | null
          description?: string
          event_date: string
          id?: string
          location: string
          notified_status?: string | null
          postcode?: string | null
          promotion_status?: string
          purged_at?: string | null
          status?: string
          title: string
          town?: string | null
          updated_at?: string
          waitlist_enabled?: boolean
        }
        Update: {
          auto_offer?: boolean
          cancelled_at?: string | null
          cancelled_from?: string | null
          capacity?: number
          created_at?: string
          created_by?: string | null
          description?: string
          event_date?: string
          id?: string
          location?: string
          notified_status?: string | null
          postcode?: string | null
          promotion_status?: string
          purged_at?: string | null
          status?: string
          title?: string
          town?: string | null
          updated_at?: string
          waitlist_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          booking_id: string | null
          channel: string
          created_at: string
          event_id: string | null
          id: string
          locale: string
          profile_id: string | null
          provider_message_id: string | null
          sent_at: string | null
          status: string
          template: string
        }
        Insert: {
          booking_id?: string | null
          channel?: string
          created_at?: string
          event_id?: string | null
          id?: string
          locale?: string
          profile_id?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
          template: string
        }
        Update: {
          booking_id?: string | null
          channel?: string
          created_at?: string
          event_id?: string | null
          id?: string
          locale?: string
          profile_id?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
          template?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          event_id: string
          id: string
          read_at: string | null
          type: string
        }
        Insert: {
          body?: string
          created_at?: string
          event_id: string
          id?: string
          read_at?: string | null
          type: string
        }
        Update: {
          body?: string
          created_at?: string
          event_id?: string
          id?: string
          read_at?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          email: string | null
          id: string
          phone: string | null
          role: string
        }
        Insert: {
          created_at?: string
          display_name?: string
          email?: string | null
          id: string
          phone?: string | null
          role?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          email?: string | null
          id?: string
          phone?: string | null
          role?: string
        }
        Relationships: []
      }
      time_slots: {
        Row: {
          capacity: number
          closed_by_staff: boolean
          ends_at: string
          event_id: string
          id: string
          is_open: boolean
          starts_at: string
        }
        Insert: {
          capacity: number
          closed_by_staff?: boolean
          ends_at: string
          event_id: string
          id?: string
          is_open?: boolean
          starts_at: string
        }
        Update: {
          capacity?: number
          closed_by_staff?: boolean
          ends_at?: string
          event_id?: string
          id?: string
          is_open?: boolean
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_slots_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      auto_offer_event: { Args: { p_event_id: string }; Returns: number }
      book_slot: {
        Args: {
          p_email: string
          p_first_name: string
          p_is_18_plus: boolean
          p_leader_id?: string
          p_locale?: string
          p_ref_code?: string
          p_slot_id: string
        }
        Returns: {
          booking_id: string
          reference: string
          status: string
          waitlist_position: number
        }[]
      }
      cancel_booking: { Args: { p_booking_id: string }; Returns: string }
      cancel_event: { Args: { p_event_id: string }; Returns: string[] }
      claim_offer_email: { Args: { p_booking_id: string }; Returns: boolean }
      copy_event: {
        Args: { p_created_by: string; p_event_id: string; p_new_date: string }
        Returns: string
      }
      edit_event: {
        Args: {
          p_capacity: number
          p_description: string
          p_event_date: string
          p_event_id: string
          p_location: string
          p_postcode: string
          p_slots: Json
          p_title: string
          p_town: string
          p_waitlist_enabled: boolean
        }
        Returns: string[]
      }
      expire_offers: { Args: never; Returns: number }
      lookup_booking: {
        Args: { p_email: string; p_reference: string }
        Returns: {
          booking_id: string
          ends_at: string
          event_title: string
          first_name: string
          location: string
          starts_at: string
          status: string
        }[]
      }
      lookup_booking_limited: {
        Args: { p_email: string; p_reference: string }
        Returns: {
          booking_id: string
          ends_at: string
          event_title: string
          first_name: string
          location: string
          starts_at: string
          status: string
        }[]
      }
      offer_waitlist_place: {
        Args: { p_booking_id: string; p_slot_id?: string }
        Returns: string
      }
      owed_offer_bookings: { Args: { p_event_id?: string }; Returns: string[] }
      purge_old_bookings: { Args: never; Returns: number }
      sync_promotion_status: {
        Args: { p_event_id: string }
        Returns: {
          current_status: string
          previous_status: string
        }[]
      }
      use_action_token: { Args: { p_token_hash: string }; Returns: string }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
