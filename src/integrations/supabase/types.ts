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
  public: {
    Tables: {
      restaurant_coupons: {
        Row: {
          id: string
          restaurant_id: string
          code: string
          discount_type: string
          discount_value: number
          minimum_total: number
          max_uses: number | null
          used_count: number
          starts_at: string | null
          ends_at: string | null
          is_active: boolean
          max_uses_per_customer: number | null
          allowed_delivery_methods: string[]
          eligible_menu_item_ids: string[]
          eligible_category_ids: string[]
          valid_weekdays: number[]
          daily_start_time: string | null
          daily_end_time: string | null
          time_zone: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          restaurant_id: string
          code: string
          discount_type: string
          discount_value: number
          minimum_total?: number
          max_uses?: number | null
          used_count?: number
          starts_at?: string | null
          ends_at?: string | null
          is_active?: boolean
          max_uses_per_customer?: number | null
          allowed_delivery_methods?: string[]
          eligible_menu_item_ids?: string[]
          eligible_category_ids?: string[]
          valid_weekdays?: number[]
          daily_start_time?: string | null
          daily_end_time?: string | null
          time_zone?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          code?: string
          discount_type?: string
          discount_value?: number
          minimum_total?: number
          max_uses?: number | null
          starts_at?: string | null
          ends_at?: string | null
          is_active?: boolean
          max_uses_per_customer?: number | null
          allowed_delivery_methods?: string[]
          eligible_menu_item_ids?: string[]
          eligible_category_ids?: string[]
          valid_weekdays?: number[]
          daily_start_time?: string | null
          daily_end_time?: string | null
          time_zone?: string
          updated_at?: string
        }
        Relationships: []
      }
      coupon_redemptions: {
        Row: { order_id: string; coupon_id: string; restaurant_id: string; client_id: string; customer_phone: string; discount_amount: number; created_at: string }
        Insert: { order_id: string; coupon_id: string; restaurant_id: string; client_id: string; customer_phone: string; discount_amount: number; created_at?: string }
        Update: Record<string, never>
        Relationships: []
      }
      admins: {
        Row: {
          created_at: string
          id: string
          is_super_admin: boolean
        }
        Insert: {
          created_at?: string
          id: string
          is_super_admin?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          is_super_admin?: boolean
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string | null
          display_order: number | null
          id: string
          is_active: boolean | null
          name: string
          restaurant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          restaurant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          restaurant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "categories_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_theme_catalog: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          display_order: number
          label: string
          preview_alt: string | null
          preview_storage_path: string | null
          status: string
          theme_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          display_order?: number
          label: string
          preview_alt?: string | null
          preview_storage_path?: string | null
          status?: string
          theme_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          display_order?: number
          label?: string
          preview_alt?: string | null
          preview_storage_path?: string | null
          status?: string
          theme_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      delivery_settings: {
        Row: {
          created_at: string | null
          delivery_enabled: boolean
          delivery_fee: number
          dine_in_enabled: boolean
          dine_in_verification_mode: string
          estimated_delivery_time: number
          estimated_pickup_time: number
          id: string
          min_order_amount: number
          pickup_enabled: boolean
          restaurant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          delivery_enabled?: boolean
          delivery_fee?: number
          dine_in_enabled?: boolean
          dine_in_verification_mode?: string
          estimated_delivery_time?: number
          estimated_pickup_time?: number
          id?: string
          min_order_amount?: number
          pickup_enabled?: boolean
          restaurant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          delivery_enabled?: boolean
          delivery_fee?: number
          dine_in_enabled?: boolean
          dine_in_verification_mode?: string
          estimated_delivery_time?: number
          estimated_pickup_time?: number
          id?: string
          min_order_amount?: number
          pickup_enabled?: boolean
          restaurant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_settings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      dine_in_geofences: {
        Row: {
          area: unknown
          points: Json
          restaurant_id: string
          updated_at: string
          updated_by: string
        }
        Insert: {
          area: unknown
          points: Json
          restaurant_id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          area?: unknown
          points?: Json
          restaurant_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "dine_in_geofences_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      dine_in_location_authorizations: {
        Row: {
          client_id: string
          expires_at: string
          restaurant_id: string
          table_session_id: string
          verified_at: string
        }
        Insert: {
          client_id: string
          expires_at: string
          restaurant_id: string
          table_session_id: string
          verified_at?: string
        }
        Update: {
          client_id?: string
          expires_at?: string
          restaurant_id?: string
          table_session_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dine_in_location_authorizations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dine_in_location_authorizations_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_session_bills"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "dine_in_location_authorizations_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      dine_in_qr_tokens: {
        Row: {
          expires_at: string
          issued_at: string
          issued_by: string
          restaurant_id: string
          token_hash: string
        }
        Insert: {
          expires_at: string
          issued_at?: string
          issued_by: string
          restaurant_id: string
          token_hash: string
        }
        Update: {
          expires_at?: string
          issued_at?: string
          issued_by?: string
          restaurant_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "dine_in_qr_tokens_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      dine_in_session_authorizations: {
        Row: {
          authorized_at: string
          client_id: string
          expires_at: string
          id: string
          restaurant_id: string
          table_session_id: string
        }
        Insert: {
          authorized_at?: string
          client_id: string
          expires_at: string
          id?: string
          restaurant_id: string
          table_session_id: string
        }
        Update: {
          authorized_at?: string
          client_id?: string
          expires_at?: string
          id?: string
          restaurant_id?: string
          table_session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dine_in_session_authorizations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dine_in_session_authorizations_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_session_bills"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "dine_in_session_authorizations_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_item_recommendations: {
        Row: {
          created_at: string
          display_order: number
          id: string
          menu_item_id: string
          recommended_menu_item_id: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          menu_item_id: string
          recommended_menu_item_id: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          menu_item_id?: string
          recommended_menu_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_recommendations_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_item_recommendations_recommended_menu_item_id_fkey"
            columns: ["recommended_menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_item_variant_groups: {
        Row: {
          allows_customer_selection: boolean
          category: string
          created_at: string
          display_order: number
          id: string
          max_selections: number
          menu_item_id: string
          min_selections: number
          option_type: string
          updated_at: string
        }
        Insert: {
          allows_customer_selection?: boolean
          category: string
          created_at?: string
          display_order?: number
          id?: string
          max_selections?: number
          menu_item_id: string
          min_selections?: number
          option_type?: string
          updated_at?: string
        }
        Update: {
          allows_customer_selection?: boolean
          category?: string
          created_at?: string
          display_order?: number
          id?: string
          max_selections?: number
          menu_item_id?: string
          min_selections?: number
          option_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_variant_groups_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_item_variants: {
        Row: {
          created_at: string | null
          display_order: number | null
          id: string
          is_default_selected: boolean
          is_required: boolean | null
          menu_item_id: string | null
          variant_id: string | null
        }
        Insert: {
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_default_selected?: boolean
          is_required?: boolean | null
          menu_item_id?: string | null
          variant_id?: string | null
        }
        Update: {
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_default_selected?: boolean
          is_required?: boolean | null
          menu_item_id?: string | null
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_variants_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_item_variants_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          category_id: string | null
          created_at: string | null
          description: string | null
          display_order: number | null
          id: string
          image_url: string | null
          is_available: boolean | null
          is_signature: boolean | null
          name: string
          price: number
          restaurant_id: string
          updated_at: string | null
        }
        Insert: {
          category_id?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          is_signature?: boolean | null
          name: string
          price?: number
          restaurant_id: string
          updated_at?: string | null
        }
        Update: {
          category_id?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          is_signature?: boolean | null
          name?: string
          price?: number
          restaurant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string | null
          id: string
          menu_item_id: string | null
          menu_item_name: string
          order_id: string | null
          price: number
          quantity: number
          selected_variants: Json | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          menu_item_id?: string | null
          menu_item_name: string
          order_id?: string | null
          price?: number
          quantity?: number
          selected_variants?: Json | null
        }
        Update: {
          created_at?: string | null
          id?: string
          menu_item_id?: string | null
          menu_item_name?: string
          order_id?: string | null
          price?: number
          quantity?: number
          selected_variants?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          subtotal: number | null
          discount_amount: number
          coupon_id: string | null
          coupon_code: string | null
          address: string | null
          client_id: string | null
          created_at: string | null
          customer_name: string
          customer_phone: string
          delivery_method: string
          dine_in_approval_status: string | null
          dine_in_decided_at: string | null
          dine_in_decided_by: string | null
          id: string
          notes: string | null
          restaurant_id: string
          status: string
          table_number: string | null
          table_session_id: string | null
          total: number
          updated_at: string
        }
        Insert: {
          subtotal?: number | null
          discount_amount?: number
          coupon_id?: string | null
          coupon_code?: string | null
          address?: string | null
          client_id?: string | null
          created_at?: string | null
          customer_name: string
          customer_phone: string
          delivery_method?: string
          dine_in_approval_status?: string | null
          dine_in_decided_at?: string | null
          dine_in_decided_by?: string | null
          id?: string
          notes?: string | null
          restaurant_id: string
          status?: string
          table_number?: string | null
          table_session_id?: string | null
          total?: number
          updated_at?: string
        }
        Update: {
          subtotal?: number | null
          discount_amount?: number
          coupon_id?: string | null
          coupon_code?: string | null
          address?: string | null
          client_id?: string | null
          created_at?: string | null
          customer_name?: string
          customer_phone?: string
          delivery_method?: string
          dine_in_approval_status?: string | null
          dine_in_decided_at?: string | null
          dine_in_decided_by?: string | null
          id?: string
          notes?: string | null
          restaurant_id?: string
          status?: string
          table_number?: string | null
          table_session_id?: string | null
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_session_bills"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "orders_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      request_rate_limits: {
        Row: {
          attempts: number
          identifier: string
          updated_at: string
          window_start: string
        }
        Insert: {
          attempts?: number
          identifier: string
          updated_at?: string
          window_start?: string
        }
        Update: {
          attempts?: number
          identifier?: string
          updated_at?: string
          window_start?: string
        }
        Relationships: []
      }
      restaurant_members: {
        Row: {
          created_at: string
          id: string
          restaurant_id: string
          role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          restaurant_id: string
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          restaurant_id?: string
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_members_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_page_drafts: {
        Row: {
          config: Json
          created_at: string
          restaurant_id: string
          revision: number
          template_id: string
          template_version: number
          updated_at: string
        }
        Insert: {
          config?: Json
          created_at?: string
          restaurant_id: string
          revision?: number
          template_id?: string
          template_version?: number
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          restaurant_id?: string
          revision?: number
          template_id?: string
          template_version?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_page_drafts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_page_publications: {
        Row: {
          config: Json
          published_at: string
          restaurant_id: string
          source_revision: number
          template_id: string
          template_version: number
        }
        Insert: {
          config: Json
          published_at?: string
          restaurant_id: string
          source_revision: number
          template_id: string
          template_version: number
        }
        Update: {
          config?: Json
          published_at?: string
          restaurant_id?: string
          source_revision?: number
          template_id?: string
          template_version?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_page_publications_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          address: string | null
          client_theme_id: string
          client_theme_settings: Json
          contact_email: string | null
          cover_image_url: string | null
          created_at: string
          currency: string | null
          custom_domain: string | null
          description: string | null
          facebook_url: string | null
          google_maps_url: string | null
          id: string
          instagram_url: string | null
          is_published: boolean | null
          logo_url: string | null
          name: string
          opening_hours: Json
          phone: string | null
          phone_regex: string | null
          slug: string
          theme_background_color: string | null
          theme_button_style: string | null
          theme_card_radius: string | null
          theme_font_body: string | null
          theme_font_heading: string | null
          theme_primary_color: string | null
          theme_secondary_color: string | null
          theme_text_color: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          client_theme_id?: string
          client_theme_settings?: Json
          contact_email?: string | null
          cover_image_url?: string | null
          created_at?: string
          currency?: string | null
          custom_domain?: string | null
          description?: string | null
          facebook_url?: string | null
          google_maps_url?: string | null
          id?: string
          instagram_url?: string | null
          is_published?: boolean | null
          logo_url?: string | null
          name: string
          opening_hours?: Json
          phone?: string | null
          phone_regex?: string | null
          slug: string
          theme_background_color?: string | null
          theme_button_style?: string | null
          theme_card_radius?: string | null
          theme_font_body?: string | null
          theme_font_heading?: string | null
          theme_primary_color?: string | null
          theme_secondary_color?: string | null
          theme_text_color?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          client_theme_id?: string
          client_theme_settings?: Json
          contact_email?: string | null
          cover_image_url?: string | null
          created_at?: string
          currency?: string | null
          custom_domain?: string | null
          description?: string | null
          facebook_url?: string | null
          google_maps_url?: string | null
          id?: string
          instagram_url?: string | null
          is_published?: boolean | null
          logo_url?: string | null
          name?: string
          opening_hours?: Json
          phone?: string | null
          phone_regex?: string | null
          slug?: string
          theme_background_color?: string | null
          theme_button_style?: string | null
          theme_card_radius?: string | null
          theme_font_body?: string | null
          theme_font_heading?: string | null
          theme_primary_color?: string | null
          theme_secondary_color?: string | null
          theme_text_color?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      security_audit_log: {
        Row: {
          created_at: string
          event_data: Json | null
          event_type: string
          id: string
          restaurant_id: string | null
          severity: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          event_data?: Json | null
          event_type: string
          id?: string
          restaurant_id?: string | null
          severity?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_data?: Json | null
          event_type?: string
          id?: string
          restaurant_id?: string | null
          severity?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_audit_log_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      table_sessions: {
        Row: {
          expires_at: string
          id: string
          opened_at: string
          paid_at: string | null
          restaurant_id: string
          settled_total: number | null
          status: string
          table_id: string
        }
        Insert: {
          expires_at?: string
          id?: string
          opened_at?: string
          paid_at?: string | null
          restaurant_id: string
          settled_total?: number | null
          status?: string
          table_id: string
        }
        Update: {
          expires_at?: string
          id?: string
          opened_at?: string
          paid_at?: string | null
          restaurant_id?: string
          settled_total?: number | null
          status?: string
          table_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "table_sessions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
        ]
      }
      tables: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string | null
          number: string
          restaurant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string | null
          number: string
          restaurant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string | null
          number?: string
          restaurant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tables_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      variants: {
        Row: {
          category: string | null
          created_at: string | null
          id: string
          image_url: string | null
          name: string
          price: number | null
          restaurant_id: string
          updated_at: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          id?: string
          image_url?: string | null
          name: string
          price?: number | null
          restaurant_id: string
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          id?: string
          image_url?: string | null
          name?: string
          price?: number | null
          restaurant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "variants_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      table_session_bills: {
        Row: {
          expires_at: string | null
          opened_at: string | null
          order_count: number | null
          paid_at: string | null
          restaurant_id: string | null
          session_id: string | null
          status: string | null
          table_id: string | null
          total: number | null
        }
        Relationships: [
          {
            foreignKeyName: "table_sessions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      authorize_table_session: {
        Args: { p_table_id: string; p_token: string }
        Returns: Json
      }
      authorize_table_session_by_location: {
        Args: {
          p_accuracy_m: number
          p_latitude: number
          p_longitude: number
          p_measured_at: string
          p_table_id: string
        }
        Returns: Json
      }
      can_manage_restaurant: {
        Args: { target_restaurant_id: string }
        Returns: boolean
      }
      check_rate_limit: {
        Args: {
          identifier: string
          max_attempts?: number
          window_minutes?: number
        }
        Returns: boolean
      }
      create_order_atomic: {
        Args: {
          p_address?: string
          p_client_id: string
          p_customer_name: string
          p_customer_phone: string
          p_delivery_method?: string
          p_items?: Json
          p_notes?: string
          p_table_id?: string
        }
        Returns: {
          order_id: string
        }[]
      }
      create_order_with_coupon_atomic: {
        Args: {
          p_address?: string
          p_client_id: string
          p_customer_name: string
          p_customer_phone: string
          p_delivery_method?: string
          p_items?: Json
          p_notes?: string
          p_table_id?: string
          p_coupon_code?: string
          p_expected_total?: number
        }
        Returns: { order_id: string; total: number; discount_amount: number }[]
      }
      quote_order_coupon: {
        Args: { p_restaurant_id: string; p_code: string; p_subtotal: number; p_delivery_method: string; p_customer_phone: string; p_menu_item_ids: string[] }
        Returns: { discount_amount: number; final_total: number }[]
      }
      create_restaurant_for_current_user: {
        Args: { p_name: string; p_slug: string }
        Returns: {
          address: string | null
          client_theme_id: string
          client_theme_settings: Json
          contact_email: string | null
          cover_image_url: string | null
          created_at: string
          currency: string | null
          custom_domain: string | null
          description: string | null
          facebook_url: string | null
          google_maps_url: string | null
          id: string
          instagram_url: string | null
          is_published: boolean | null
          logo_url: string | null
          name: string
          opening_hours: Json
          phone: string | null
          phone_regex: string | null
          slug: string
          theme_background_color: string | null
          theme_button_style: string | null
          theme_card_radius: string | null
          theme_font_body: string | null
          theme_font_heading: string | null
          theme_primary_color: string | null
          theme_secondary_color: string | null
          theme_text_color: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "restaurants"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_dine_in_geofence: { Args: { p_restaurant_id: string }; Returns: Json }
      get_my_restaurant: { Args: never; Returns: Json }
      get_table_session_authorization: {
        Args: { p_table_id: string }
        Returns: Json
      }
      get_table_session_location_authorization: {
        Args: { p_table_id: string }
        Returns: Json
      }
      is_admin_user: { Args: never; Returns: boolean }
      is_legacy_super_admin: { Args: never; Returns: boolean }
      is_restaurant_member: {
        Args: { allowed_roles?: string[]; target_restaurant_id: string }
        Returns: boolean
      }
      is_restaurant_owner: {
        Args: { target_restaurant_id: string }
        Returns: boolean
      }
      issue_rotating_dine_in_token: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      log_security_event: {
        Args: {
          p_event_data?: Json
          p_event_type: string
          p_restaurant_id?: string
          p_severity?: string
        }
        Returns: undefined
      }
      publish_restaurant_page_config: {
        Args: { p_expected_revision: number; p_restaurant_id: string }
        Returns: {
          config: Json
          published_at: string
          restaurant_id: string
          source_revision: number
          template_id: string
          template_version: number
        }
        SetofOptions: {
          from: "*"
          to: "restaurant_page_publications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_dine_in_order: {
        Args: { p_accept: boolean; p_order_id: string }
        Returns: string
      }
      sanitize_input_enhanced: { Args: { input_text: string }; Returns: string }
      save_dine_in_geofence: {
        Args: { p_points: Json; p_restaurant_id: string }
        Returns: Json
      }
      save_restaurant_page_draft: {
        Args: {
          p_config: Json
          p_expected_revision: number
          p_restaurant_id: string
          p_template_id: string
          p_template_version: number
        }
        Returns: {
          config: Json
          created_at: string
          restaurant_id: string
          revision: number
          template_id: string
          template_version: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "restaurant_page_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      settle_table_session: {
        Args: { p_session_id: string }
        Returns: {
          expires_at: string
          id: string
          opened_at: string
          paid_at: string | null
          restaurant_id: string
          settled_total: number | null
          status: string
          table_id: string
        }
        SetofOptions: {
          from: "*"
          to: "table_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      close_empty_table_session: {
        Args: { p_session_id: string }
        Returns: {
          expires_at: string
          id: string
          opened_at: string
          paid_at: string | null
          restaurant_id: string
          settled_total: number | null
          status: string
          table_id: string
        }
        SetofOptions: {
          from: "*"
          to: "table_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      validate_congo_phone_strict: {
        Args: { phone_number: string }
        Returns: boolean
      }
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
