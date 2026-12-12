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
    PostgrestVersion: "17.1"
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
      announcement_dismissals: {
        Row: {
          announcement_id: number
          dismissed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: number
          dismissed_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: number
          dismissed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_dismissals_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_dismissals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_recipients: {
        Row: {
          announcement_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: number
          user_id: string
        }
        Update: {
          announcement_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_recipients_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_recipients_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          audience_label: string
          body: string
          created_at: string
          created_by: string | null
          for_everyone: boolean
          id: number
          tag: string
          title: string
        }
        ComputedFields: never
        Insert: {
          audience_label?: string
          body?: string
          created_at?: string
          created_by?: string | null
          for_everyone?: boolean
          id?: never
          tag?: string
          title: string
        }
        Update: {
          audience_label?: string
          body?: string
          created_at?: string
          created_by?: string | null
          for_everyone?: boolean
          id?: never
          tag?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_override_notes: {
        Row: {
          note: string
          override_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          note: string
          override_id: string
          user_id: string
        }
        Update: {
          note?: string
          override_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_override_notes_override_id_fkey"
            columns: ["override_id"]
            isOneToOne: true
            referencedRelation: "availability_overrides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "availability_override_notes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_overrides: {
        Row: {
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["override_kind"]
          override_date: string
          ranges: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["override_kind"]
          override_date: string
          ranges?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["override_kind"]
          override_date?: string
          ranges?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_overrides_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_ranges: {
        Row: {
          created_at: string
          end_time: string
          id: string
          start_time: string
          user_id: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_time: string
          id?: string
          start_time: string
          user_id: string
          weekday: number
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: string
          start_time?: string
          user_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "availability_ranges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_entries: {
        Row: {
          color: string
          created_at: string
          entry_date: string
          id: string
          repeat_count: number | null
          repeat_ends: string | null
          repeat_freq: string | null
          repeat_until: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          entry_date: string
          id?: string
          repeat_count?: number | null
          repeat_ends?: string | null
          repeat_freq?: string | null
          repeat_until?: string | null
          title: string
          user_id?: string
        }
        Update: {
          color?: string
          created_at?: string
          entry_date?: string
          id?: string
          repeat_count?: number | null
          repeat_ends?: string | null
          repeat_freq?: string | null
          repeat_until?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_members: {
        Row: {
          conversation_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_settings: {
        Row: {
          conversation_id: string
          is_muted: boolean
          is_pinned: boolean
          last_read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          is_muted?: boolean
          is_pinned?: boolean
          last_read_at?: string | null
          user_id: string
        }
        Update: {
          conversation_id?: string
          is_muted?: boolean
          is_pinned?: boolean
          last_read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_settings_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["conversation_kind"]
          title_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["conversation_kind"]
          title_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["conversation_kind"]
          title_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: true
            referencedRelation: "titles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_contacts: {
        Row: {
          email: string
          event_id: string
          id: string
          name: string
          phone: string
          position: number
          role: string
        }
        ComputedFields: never
        Insert: {
          email?: string
          event_id: string
          id?: string
          name: string
          phone?: string
          position?: number
          role?: string
        }
        Update: {
          email?: string
          event_id?: string
          id?: string
          name?: string
          phone?: string
          position?: number
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_contacts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "portal_events"
            referencedColumns: ["id"]
          },
        ]
      }
      form_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          id: string
          template: NonNullable<Json>
          template_id: string | null
          user_id: string
          variable_values: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          template: NonNullable<Json>
          template_id?: string | null
          user_id: string
          variable_values?: NonNullable<Json>
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          template?: NonNullable<Json>
          template_id?: string | null
          user_id?: string
          variable_values?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "form_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_assignments_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      form_templates: {
        Row: {
          created_by: string | null
          fields: NonNullable<Json>
          heading: string
          id: string
          message: string
          name: string
          signature_note: string
          statements: NonNullable<Json>
          subheading: string
          updated_at: string
          variables: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_by?: string | null
          fields?: NonNullable<Json>
          heading?: string
          id?: string
          message?: string
          name: string
          signature_note?: string
          statements?: NonNullable<Json>
          subheading?: string
          updated_at?: string
          variables?: NonNullable<Json>
        }
        Update: {
          created_by?: string | null
          fields?: NonNullable<Json>
          heading?: string
          id?: string
          message?: string
          name?: string
          signature_note?: string
          statements?: NonNullable<Json>
          subheading?: string
          updated_at?: string
          variables?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "form_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_invitations: {
        Row: {
          created_at: string
          from_id: string
          id: string
          message: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["invitation_status"]
          to_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_id: string
          id?: string
          message?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["invitation_status"]
          to_id: string
        }
        Update: {
          created_at?: string
          from_id?: string
          id?: string
          message?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["invitation_status"]
          to_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friend_invitations_from_id_fkey"
            columns: ["from_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_invitations_to_id_fkey"
            columns: ["to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      intern_requirements: {
        Row: {
          end_date: string | null
          internship_hours: number
          start_date: string | null
          updated_at: string
          updated_by: string | null
          user_id: string
          weekly_hours: number
        }
        ComputedFields: never
        Insert: {
          end_date?: string | null
          internship_hours?: number
          start_date?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id: string
          weekly_hours?: number
        }
        Update: {
          end_date?: string | null
          internship_hours?: number
          start_date?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id?: string
          weekly_hours?: number
        }
        Relationships: [
          {
            foreignKeyName: "intern_requirements_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intern_requirements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_invitees: {
        Row: {
          meeting_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          meeting_id: string
          user_id: string
        }
        Update: {
          meeting_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_invitees_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_invitees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetings: {
        Row: {
          audience: Database["public"]["Enums"]["meeting_audience"]
          audience_title_id: string | null
          created_at: string
          created_by: string
          description: string | null
          end_time: string
          id: string
          location: string | null
          meeting_date: string
          start_time: string
          title: string
          meeting_audience_ids: string[] | null
          meeting_when: string | null
        }
        ComputedFields: "meeting_audience_ids" | "meeting_when"
        Insert: {
          audience: Database["public"]["Enums"]["meeting_audience"]
          audience_title_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          end_time: string
          id?: string
          location?: string | null
          meeting_date: string
          start_time: string
          title: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["meeting_audience"]
          audience_title_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          end_time?: string
          id?: string
          location?: string | null
          meeting_date?: string
          start_time?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetings_audience_title_id_fkey"
            columns: ["audience_title_id"]
            isOneToOne: false
            referencedRelation: "titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_attachments: {
        Row: {
          created_at: string
          duration_sec: number | null
          id: string
          kind: Database["public"]["Enums"]["attachment_kind"]
          message_id: string
          name: string
          size_bytes: number | null
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_sec?: number | null
          id?: string
          kind: Database["public"]["Enums"]["attachment_kind"]
          message_id: string
          name: string
          size_bytes?: number | null
          storage_path: string
        }
        Update: {
          created_at?: string
          duration_sec?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["attachment_kind"]
          message_id?: string
          name?: string
          size_bytes?: number | null
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          reply_to_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          reply_to_id?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          reply_to_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_settings: {
        Row: {
          settings: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          settings?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          settings?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          dismissed_at: string | null
          id: number
          kind: string
          link_label: string | null
          link_to: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          dismissed_at?: string | null
          id?: never
          kind: string
          link_label?: string | null
          link_to?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          dismissed_at?: string | null
          id?: never
          kind?: string
          link_label?: string | null
          link_to?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_access_log: {
        Row: {
          id: number
          user_id: string | null
          viewed_at: string
          viewer_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: never
          user_id?: string | null
          viewed_at?: string
          viewer_id?: string | null
        }
        Update: {
          id?: never
          user_id?: string | null
          viewed_at?: string
          viewer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_access_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_access_log_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_details: {
        Row: {
          account_holder: string | null
          account_last4: string | null
          account_secret_id: string | null
          account_type: Database["public"]["Enums"]["bank_account_type"] | null
          bank_name: string | null
          method: Database["public"]["Enums"]["payment_method"]
          routing_number: string | null
          updated_at: string
          user_id: string
          zelle_phone: string | null
          zelle_tag: string | null
        }
        ComputedFields: never
        Insert: {
          account_holder?: string | null
          account_last4?: string | null
          account_secret_id?: string | null
          account_type?: Database["public"]["Enums"]["bank_account_type"] | null
          bank_name?: string | null
          method: Database["public"]["Enums"]["payment_method"]
          routing_number?: string | null
          updated_at?: string
          user_id: string
          zelle_phone?: string | null
          zelle_tag?: string | null
        }
        Update: {
          account_holder?: string | null
          account_last4?: string | null
          account_secret_id?: string | null
          account_type?: Database["public"]["Enums"]["bank_account_type"] | null
          bank_name?: string | null
          method?: Database["public"]["Enums"]["payment_method"]
          routing_number?: string | null
          updated_at?: string
          user_id?: string
          zelle_phone?: string | null
          zelle_tag?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_details_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_events: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          ended_at: string | null
          id: string
          status: Database["public"]["Enums"]["portal_event_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          ended_at?: string | null
          id?: string
          status?: Database["public"]["Enums"]["portal_event_status"]
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          ended_at?: string | null
          id?: string
          status?: Database["public"]["Enums"]["portal_event_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "portal_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_tasks: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          created_at: string
          created_by: string | null
          description: string | null
          form_assignment_id: string | null
          id: string
          link_kind: string | null
          link_target: string | null
          status: Database["public"]["Enums"]["priority_status"]
          title: string
          updated_at: string
          user_can_close: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          form_assignment_id?: string | null
          id?: string
          link_kind?: string | null
          link_target?: string | null
          status?: Database["public"]["Enums"]["priority_status"]
          title: string
          updated_at?: string
          user_can_close?: boolean
          user_id: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          form_assignment_id?: string | null
          id?: string
          link_kind?: string | null
          link_target?: string | null
          status?: Database["public"]["Enums"]["priority_status"]
          title?: string
          updated_at?: string
          user_can_close?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "priority_tasks_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_tasks_form_assignment_id_fkey"
            columns: ["form_assignment_id"]
            isOneToOne: false
            referencedRelation: "form_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_tasks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_details: {
        Row: {
          certificates: NonNullable<Json>
          education: NonNullable<Json>
          id: string
          jobs: NonNullable<Json>
          languages: string[]
          phone: string
          skills: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          certificates?: NonNullable<Json>
          education?: NonNullable<Json>
          id: string
          jobs?: NonNullable<Json>
          languages?: string[]
          phone?: string
          skills?: string[]
          updated_at?: string
        }
        Update: {
          certificates?: NonNullable<Json>
          education?: NonNullable<Json>
          id?: string
          jobs?: NonNullable<Json>
          languages?: string[]
          phone?: string
          skills?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_details_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          can_post_announcements: boolean
          can_schedule_events: boolean
          created_at: string
          department: string
          email: string
          full_name: string | null
          id: string
          must_change_password: boolean
          preferred_name: string
          profile_completed_at: string | null
          role: Database["public"]["Enums"]["user_role"] | null
          title_id: string | null
          tour_completed_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          can_post_announcements?: boolean
          can_schedule_events?: boolean
          created_at?: string
          department?: string
          email: string
          full_name?: string | null
          id: string
          must_change_password?: boolean
          preferred_name?: string
          profile_completed_at?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          title_id?: string | null
          tour_completed_at?: string | null
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          can_post_announcements?: boolean
          can_schedule_events?: boolean
          created_at?: string
          department?: string
          email?: string
          full_name?: string | null
          id?: string
          must_change_password?: boolean
          preferred_name?: string
          profile_completed_at?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          title_id?: string | null
          tour_completed_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "titles"
            referencedColumns: ["id"]
          },
        ]
      }
      quick_docs: {
        Row: {
          doc_type: string
          id: string
          position: number
          title: string
          updated_at: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          doc_type?: string
          id?: string
          position?: number
          title: string
          updated_at?: string
          url: string
          user_id?: string
        }
        Update: {
          doc_type?: string
          id?: string
          position?: number
          title?: string
          updated_at?: string
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quick_docs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quick_links: {
        Row: {
          created_at: string
          id: string
          label: string
          position: number
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          position?: number
          url: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          position?: number
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quick_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      requests: {
        Row: {
          admin_note: string | null
          assignment_id: string | null
          description: string | null
          form_snapshot: Json | null
          hours: number | null
          id: string
          new_account_secret_id: string | null
          new_profile: Json | null
          old_profile: Json | null
          project: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["request_status"]
          submitted_at: string
          type: Database["public"]["Enums"]["request_type"]
          user_id: string
          work_date: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          assignment_id?: string | null
          description?: string | null
          form_snapshot?: Json | null
          hours?: number | null
          id?: string
          new_account_secret_id?: string | null
          new_profile?: Json | null
          old_profile?: Json | null
          project?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          submitted_at?: string
          type: Database["public"]["Enums"]["request_type"]
          user_id: string
          work_date?: string | null
        }
        Update: {
          admin_note?: string | null
          assignment_id?: string | null
          description?: string | null
          form_snapshot?: Json | null
          hours?: number | null
          id?: string
          new_account_secret_id?: string | null
          new_profile?: Json | null
          old_profile?: Json | null
          project?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          submitted_at?: string
          type?: Database["public"]["Enums"]["request_type"]
          user_id?: string
          work_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "requests_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "form_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reserve_uses: {
        Row: {
          hours: number
          id: string
          used_at: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          hours: number
          id?: string
          used_at?: string
          user_id: string
          week_start: string
        }
        Update: {
          hours?: number
          id?: string
          used_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "reserve_uses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          assignee_id: string | null
          author_id: string
          category: string
          created_at: string
          description: string
          id: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          title: string
          urgency: Database["public"]["Enums"]["ticket_urgency"]
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          assignee_id?: string | null
          author_id: string
          category: string
          created_at?: string
          description: string
          id?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          title: string
          urgency?: Database["public"]["Enums"]["ticket_urgency"]
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          assignee_id?: string | null
          author_id?: string
          category?: string
          created_at?: string
          description?: string
          id?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          title?: string
          urgency?: Database["public"]["Enums"]["ticket_urgency"]
        }
        Relationships: [
          {
            foreignKeyName: "tickets_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      titles: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      todos: {
        Row: {
          assignee_id: string
          author_id: string
          created_at: string
          done: boolean
          done_at: string | null
          id: number
          priority: Database["public"]["Enums"]["todo_priority"]
          text: string
        }
        ComputedFields: never
        Insert: {
          assignee_id: string
          author_id?: string
          created_at?: string
          done?: boolean
          done_at?: string | null
          id?: never
          priority?: Database["public"]["Enums"]["todo_priority"]
          text: string
        }
        Update: {
          assignee_id?: string
          author_id?: string
          created_at?: string
          done?: boolean
          done_at?: string | null
          id?: never
          priority?: Database["public"]["Enums"]["todo_priority"]
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "todos_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "todos_author_id_fkey"
            columns: ["author_id"]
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
      admin_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      admin_update_account: {
        Args: {
          p_can_post_announcements: boolean
          p_can_schedule_events: boolean
          p_department: string
          p_role: Database["public"]["Enums"]["user_role"]
          p_title_id: string
          p_user: string
        }
        Returns: {
          avatar_path: string | null
          can_post_announcements: boolean
          can_schedule_events: boolean
          created_at: string
          department: string
          email: string
          full_name: string | null
          id: string
          must_change_password: boolean
          preferred_name: string
          profile_completed_at: string | null
          role: Database["public"]["Enums"]["user_role"] | null
          title_id: string | null
          tour_completed_at: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      apply_profile: { Args: { p: Json; p_user: string }; Returns: undefined }
      apply_reserve: {
        Args: { p_week_start: string }
        Returns: {
          hours: number
          id: string
          used_at: string
          user_id: string
          week_start: string
        }
        SetofOptions: {
          from: "*"
          to: "reserve_uses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assign_form: {
        Args: { p_template: string; p_user_ids: string[]; p_values: Json }
        Returns: {
          assigned_at: string
          assigned_by: string | null
          id: string
          template: NonNullable<Json>
          template_id: string | null
          user_id: string
          variable_values: NonNullable<Json>
        }[]
        SetofOptions: {
          from: "*"
          to: "form_assignments"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      assign_ticket: {
        Args: { p_assignee: string; p_id: string }
        Returns: {
          assigned_at: string | null
          assigned_by: string | null
          assignee_id: string | null
          author_id: string
          category: string
          created_at: string
          description: string
          id: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          title: string
          urgency: Database["public"]["Enums"]["ticket_urgency"]
        }
        SetofOptions: {
          from: "*"
          to: "tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      can_access_conversation: { Args: { cid: string }; Returns: boolean }
      can_access_conversation_folder: {
        Args: { folder: string }
        Returns: boolean
      }
      can_assign_tickets: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_post_announcements: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_schedule_meetings: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_see_meeting: { Args: { mid: string }; Returns: boolean }
      cancel_meeting: { Args: { p_id: string }; Returns: undefined }
      claim_ticket: {
        Args: { p_id: string }
        Returns: {
          assigned_at: string | null
          assigned_by: string | null
          assignee_id: string | null
          author_id: string
          category: string
          created_at: string
          description: string
          id: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          title: string
          urgency: Database["public"]["Enums"]["ticket_urgency"]
        }
        SetofOptions: {
          from: "*"
          to: "tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      clean_account_number: { Args: { p_value: string }; Returns: string }
      close_my_priority_task: {
        Args: { p_id: string }
        Returns: {
          closed_at: string | null
          closed_by: string | null
          created_at: string
          created_by: string | null
          description: string | null
          form_assignment_id: string | null
          id: string
          link_kind: string | null
          link_target: string | null
          status: Database["public"]["Enums"]["priority_status"]
          title: string
          updated_at: string
          user_can_close: boolean
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "priority_tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_onboarding: {
        Args: { p_full_name: string; p_phone: string; p_preferred_name: string }
        Returns: undefined
      }
      create_meeting: {
        Args: {
          p_audience: Database["public"]["Enums"]["meeting_audience"]
          p_date: string
          p_description: string
          p_end: string
          p_location: string
          p_start: string
          p_title: string
          p_title_id?: string
          p_user_ids?: string[]
        }
        Returns: {
          audience: Database["public"]["Enums"]["meeting_audience"]
          audience_title_id: string | null
          created_at: string
          created_by: string
          description: string | null
          end_time: string
          id: string
          location: string | null
          meeting_date: string
          start_time: string
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "meetings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_portal_event: {
        Args: { p_contacts: Json; p_description: string; p_title: string }
        Returns: {
          created_at: string
          created_by: string | null
          description: string
          ended_at: string | null
          id: string
          status: Database["public"]["Enums"]["portal_event_status"]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "portal_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      display_name: { Args: { p_user: string }; Returns: string }
      end_portal_event: {
        Args: { p_id: string }
        Returns: {
          created_at: string
          created_by: string | null
          description: string
          ended_at: string | null
          id: string
          status: Database["public"]["Enums"]["portal_event_status"]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "portal_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fill_placeholders: {
        Args: { p_name: string; p_text: string; p_values: Json }
        Returns: string
      }
      is_active: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_announcement_author: { Args: { aid: number }; Returns: boolean }
      is_intern: {
        Args: { r: Database["public"]["Enums"]["user_role"] }
        Returns: boolean
      }
      is_meeting_author: { Args: { mid: string }; Returns: boolean }
      is_message_sender: { Args: { mid: string }; Returns: boolean }
      log_hours: {
        Args: {
          p_date: string
          p_description: string
          p_hours: number
          p_project: string
        }
        Returns: {
          admin_note: string | null
          assignment_id: string | null
          description: string | null
          form_snapshot: Json | null
          hours: number | null
          id: string
          new_account_secret_id: string | null
          new_profile: Json | null
          old_profile: Json | null
          project: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["request_status"]
          submitted_at: string
          type: Database["public"]["Enums"]["request_type"]
          user_id: string
          work_date: string | null
        }
        SetofOptions: {
          from: "*"
          to: "requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      logs_hours: {
        Args: { r: Database["public"]["Enums"]["user_role"] }
        Returns: boolean
      }
      masked_payment: {
        Args: { p_last4: string; p_payment: Json }
        Returns: Json
      }
      meeting_audience_ids: {
        Args: {
          p_meeting: Omit<
            Database["public"]["Tables"]["meetings"]["Row"],
            Database["public"]["Tables"]["meetings"]["ComputedFields"]
          >
        }
        Returns: string[]
      }
      meeting_when: {
        Args: {
          p_meeting: Omit<
            Database["public"]["Tables"]["meetings"]["Row"],
            Database["public"]["Tables"]["meetings"]["ComputedFields"]
          >
        }
        Returns: string
      }
      message_conversation: { Args: { mid: string }; Returns: string }
      my_reserve: {
        Args: { p_user?: string }
        Returns: {
          balance: number
          earned: number
          used: number
        }[]
      }
      my_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["user_role"]
      }
      my_title_id: { Args: Record<PropertyKey, never>; Returns: string }
      notify_users: {
        Args: {
          p_body: string
          p_kind: string
          p_link_label?: string
          p_link_to?: string
          p_title: string
          p_user_ids: string[]
        }
        Returns: undefined
      }
      open_direct_conversation: { Args: { p_other: string }; Returns: string }
      post_announcement: {
        Args: {
          p_audience_label?: string
          p_body: string
          p_recipient_ids: string[]
          p_tag: string
          p_title: string
        }
        Returns: {
          audience_label: string
          body: string
          created_at: string
          created_by: string | null
          for_everyone: boolean
          id: number
          tag: string
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "announcements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      profile_json: { Args: { p_user: string }; Returns: Json }
      replace_quick_docs: { Args: { p_docs: Json }; Returns: undefined }
      replace_quick_links: { Args: { p_links: Json }; Returns: undefined }
      reserve_summary: {
        Args: { p_user: string }
        Returns: {
          balance: number
          earned: number
          used: number
        }[]
      }
      resolve_ticket: {
        Args: { p_id: string; p_note: string }
        Returns: {
          assigned_at: string | null
          assigned_by: string | null
          assignee_id: string | null
          author_id: string
          category: string
          created_at: string
          description: string
          id: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          title: string
          urgency: Database["public"]["Enums"]["ticket_urgency"]
        }
        SetofOptions: {
          from: "*"
          to: "tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reveal_account_number: { Args: { p_user: string }; Returns: string }
      review_request: {
        Args: {
          p_decision: Database["public"]["Enums"]["request_status"]
          p_id: string
          p_note?: string
        }
        Returns: {
          admin_note: string | null
          assignment_id: string | null
          description: string | null
          form_snapshot: Json | null
          hours: number | null
          id: string
          new_account_secret_id: string | null
          new_profile: Json | null
          old_profile: Json | null
          project: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["request_status"]
          submitted_at: string
          type: Database["public"]["Enums"]["request_type"]
          user_id: string
          work_date: string | null
        }
        SetofOptions: {
          from: "*"
          to: "requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_event_contacts: {
        Args: { p_contacts: Json; p_event: string }
        Returns: undefined
      }
      save_my_profile: { Args: { p: Json }; Returns: string }
      save_weekly_availability: { Args: { p_ranges: Json }; Returns: undefined }
      submit_form: {
        Args: {
          p_accepted: Json
          p_assignment: string
          p_signature: string
          p_values: Json
        }
        Returns: {
          admin_note: string | null
          assignment_id: string | null
          description: string | null
          form_snapshot: Json | null
          hours: number | null
          id: string
          new_account_secret_id: string | null
          new_profile: Json | null
          old_profile: Json | null
          project: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["request_status"]
          submitted_at: string
          type: Database["public"]["Enums"]["request_type"]
          user_id: string
          work_date: string | null
        }
        SetofOptions: {
          from: "*"
          to: "requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      unclaim_ticket: {
        Args: { p_id: string }
        Returns: {
          assigned_at: string | null
          assigned_by: string | null
          assignee_id: string | null
          author_id: string
          category: string
          created_at: string
          description: string
          id: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          title: string
          urgency: Database["public"]["Enums"]["ticket_urgency"]
        }
        SetofOptions: {
          from: "*"
          to: "tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_portal_event: {
        Args: {
          p_contacts: Json
          p_description: string
          p_id: string
          p_title: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          description: string
          ended_at: string | null
          id: string
          status: Database["public"]["Enums"]["portal_event_status"]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "portal_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      attachment_kind: "image" | "audio" | "file"
      bank_account_type: "checking" | "savings"
      conversation_kind: "direct" | "title_group"
      invitation_status: "pending" | "accepted" | "declined"
      meeting_audience: "everyone" | "title" | "people"
      override_kind: "off" | "custom"
      payment_method: "zelle" | "bank"
      portal_event_status: "in_progress" | "ended"
      priority_status: "in_progress" | "closed" | "dismissed"
      request_status: "pending" | "approved" | "rejected"
      request_type: "profile" | "hours" | "form"
      ticket_status: "open" | "resolved"
      ticket_urgency: "low" | "medium" | "high"
      todo_priority: "low" | "medium" | "high"
      user_role: "admin" | "intern" | "intern_leader" | "northstar"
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
      attachment_kind: ["image", "audio", "file"],
      bank_account_type: ["checking", "savings"],
      conversation_kind: ["direct", "title_group"],
      invitation_status: ["pending", "accepted", "declined"],
      meeting_audience: ["everyone", "title", "people"],
      override_kind: ["off", "custom"],
      payment_method: ["zelle", "bank"],
      portal_event_status: ["in_progress", "ended"],
      priority_status: ["in_progress", "closed", "dismissed"],
      request_status: ["pending", "approved", "rejected"],
      request_type: ["profile", "hours", "form"],
      ticket_status: ["open", "resolved"],
      ticket_urgency: ["low", "medium", "high"],
      todo_priority: ["low", "medium", "high"],
      user_role: ["admin", "intern", "intern_leader", "northstar"],
    },
  },
} as const
