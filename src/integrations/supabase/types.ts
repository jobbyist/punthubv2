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
      account_warnings: {
        Row: {
          acknowledged_at: string | null
          admin_id: string | null
          created_at: string
          id: string
          message: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          admin_id?: string | null
          created_at?: string
          id?: string
          message: string
          reason: string
          user_id: string
        }
        Update: {
          acknowledged_at?: string | null
          admin_id?: string | null
          created_at?: string
          id?: string
          message?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_warnings_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_warnings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_actions: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          detail: NonNullable<Json>
          id: number
          target: string | null
          target_user: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          target?: string | null
          target_user?: string | null
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          target?: string | null
          target_user?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_actions_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_actions_target_user_fkey"
            columns: ["target_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: NonNullable<Json>
          id: number
          partner_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          partner_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          partner_id?: string | null
        }
        Relationships: []
      }
      admin_notifications: {
        Row: {
          body: string
          created_at: string
          dedupe_key: string
          done_at: string | null
          done_by: string | null
          id: string
          kind: string
          severity: string
          sms_body: string | null
          target_tab: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          dedupe_key: string
          done_at?: string | null
          done_by?: string | null
          id?: string
          kind: string
          severity?: string
          sms_body?: string | null
          target_tab?: string | null
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          dedupe_key?: string
          done_at?: string | null
          done_by?: string | null
          id?: string
          kind?: string
          severity?: string
          sms_body?: string | null
          target_tab?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_notifications_done_by_fkey"
            columns: ["done_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_ad_events: {
        Row: {
          campaign_id: string | null
          created_at: string
          creative_id: string | null
          event_key: string | null
          id: number
          kind: string
          partner_id: string
          placement: string
          visitor_day: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          created_at?: string
          creative_id?: string | null
          event_key?: string | null
          id?: never
          kind: string
          partner_id: string
          placement: string
          visitor_day?: string | null
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          creative_id?: string | null
          event_key?: string | null
          id?: never
          kind?: string
          partner_id?: string
          placement?: string
          visitor_day?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_ad_events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_ad_events_creative_id_fkey"
            columns: ["creative_id"]
            isOneToOne: false
            referencedRelation: "affiliate_creatives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_ad_events_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_creatives: {
        Row: {
          active: boolean
          approved_at: string | null
          body: string | null
          created_at: string
          cta_label: string
          ends_at: string | null
          format: string
          headline: string
          id: string
          image_url: string | null
          name: string
          partner_id: string
          placements: string[]
          starts_at: string | null
          terms_line: string | null
          tracking_link: string | null
          updated_at: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          approved_at?: string | null
          body?: string | null
          created_at?: string
          cta_label?: string
          ends_at?: string | null
          format?: string
          headline: string
          id?: string
          image_url?: string | null
          name: string
          partner_id: string
          placements?: string[]
          starts_at?: string | null
          terms_line?: string | null
          tracking_link?: string | null
          updated_at?: string
          weight?: number
        }
        Update: {
          active?: boolean
          approved_at?: string | null
          body?: string | null
          created_at?: string
          cta_label?: string
          ends_at?: string | null
          format?: string
          headline?: string
          id?: string
          image_url?: string | null
          name?: string
          partner_id?: string
          placements?: string[]
          starts_at?: string | null
          terms_line?: string | null
          tracking_link?: string | null
          updated_at?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_creatives_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_partner_events: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          partner_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          partner_id: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          partner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_partner_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_partner_events_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_partners: {
        Row: {
          applied_at: string | null
          approved_at: string | null
          category: string
          commission_summary: string | null
          contact_email: string | null
          contact_name: string | null
          created_at: string
          dashboard_url: string | null
          id: string
          licence_checked_at: string | null
          licence_notes: string | null
          min_payout_zar: number | null
          name: string
          network: string | null
          notes: string | null
          responded_at: string | null
          response_due_at: string | null
          slug: string
          status: string
          terms_accepted_at: string | null
          tracking_link: string | null
          updated_at: string
          updated_by: string | null
          website_url: string | null
          went_live_at: string | null
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          approved_at?: string | null
          category?: string
          commission_summary?: string | null
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          dashboard_url?: string | null
          id?: string
          licence_checked_at?: string | null
          licence_notes?: string | null
          min_payout_zar?: number | null
          name: string
          network?: string | null
          notes?: string | null
          responded_at?: string | null
          response_due_at?: string | null
          slug: string
          status?: string
          terms_accepted_at?: string | null
          tracking_link?: string | null
          updated_at?: string
          updated_by?: string | null
          website_url?: string | null
          went_live_at?: string | null
        }
        Update: {
          applied_at?: string | null
          approved_at?: string | null
          category?: string
          commission_summary?: string | null
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          dashboard_url?: string | null
          id?: string
          licence_checked_at?: string | null
          licence_notes?: string | null
          min_payout_zar?: number | null
          name?: string
          network?: string | null
          notes?: string | null
          responded_at?: string | null
          response_due_at?: string | null
          slug?: string
          status?: string
          terms_accepted_at?: string | null
          tracking_link?: string | null
          updated_at?: string
          updated_by?: string | null
          website_url?: string | null
          went_live_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_partners_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_community_activity: {
        Row: {
          activity_date: string
          activity_type: string
          created_at: string
          detail: Json | null
          duel_id: string | null
          id: string
          persona_key: string
          post_id: string | null
          target_post_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity_date: string
          activity_type: string
          created_at?: string
          detail?: Json | null
          duel_id?: string | null
          id?: string
          persona_key: string
          post_id?: string | null
          target_post_id?: string | null
        }
        Update: {
          activity_date?: string
          activity_type?: string
          created_at?: string
          detail?: Json | null
          duel_id?: string | null
          id?: string
          persona_key?: string
          post_id?: string | null
          target_post_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_community_activity_duel_id_fkey"
            columns: ["duel_id"]
            isOneToOne: false
            referencedRelation: "duels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_community_activity_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_community_activity_target_post_id_fkey"
            columns: ["target_post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_community_runs: {
        Row: {
          activity_date: string
          completed_at: string | null
          duels_created: number
          error: string | null
          posts_created: number
          replies_created: number
          started_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_date: string
          completed_at?: string | null
          duels_created?: number
          error?: string | null
          posts_created?: number
          replies_created?: number
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          activity_date?: string
          completed_at?: string | null
          duels_created?: number
          error?: string | null
          posts_created?: number
          replies_created?: number
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_duel_challenges: {
        Row: {
          created_at: string
          duel_id: string
          fixture_id: string
          persona_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duel_id: string
          fixture_id: string
          persona_key: string
        }
        Update: {
          created_at?: string
          duel_id?: string
          fixture_id?: string
          persona_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_duel_challenges_duel_id_fkey"
            columns: ["duel_id"]
            isOneToOne: true
            referencedRelation: "duels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_duel_challenges_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_feature_costs: {
        Row: {
          cost_usd: number
          feature: string
          note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cost_usd: number
          feature: string
          note?: string | null
          updated_at?: string
        }
        Update: {
          cost_usd?: number
          feature?: string
          note?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ai_sports_wallets: {
        Row: {
          allocated_points: number
          balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allocated_points?: number
          balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          allocated_points?: number
          balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_sports_wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ambassador_audit_log: {
        Row: {
          action: string
          actor: string | null
          ambassador_id: string | null
          created_at: string
          detail: NonNullable<Json>
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor?: string | null
          ambassador_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
        }
        Update: {
          action?: string
          actor?: string | null
          ambassador_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
        }
        Relationships: []
      }
      ambassador_clicks: {
        Row: {
          ambassador_id: string
          created_at: string
          id: string
          landing_path: string
          visitor: string | null
        }
        ComputedFields: never
        Insert: {
          ambassador_id: string
          created_at?: string
          id?: string
          landing_path?: string
          visitor?: string | null
        }
        Update: {
          ambassador_id?: string
          created_at?: string
          id?: string
          landing_path?: string
          visitor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ambassador_clicks_ambassador_id_fkey"
            columns: ["ambassador_id"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
        ]
      }
      ambassador_discount_redemptions: {
        Row: {
          ambassador_id: string
          code: string
          full_cents: number
          paid_cents: number
          redeemed_at: string | null
          reserved_at: string
          subscription_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ambassador_id: string
          code: string
          full_cents: number
          paid_cents: number
          redeemed_at?: string | null
          reserved_at?: string
          subscription_id: string
          user_id: string
        }
        Update: {
          ambassador_id?: string
          code?: string
          full_cents?: number
          paid_cents?: number
          redeemed_at?: string | null
          reserved_at?: string
          subscription_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ambassador_discount_redemptions_ambassador_id_fkey"
            columns: ["ambassador_id"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ambassador_discount_redemptions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "pro_subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ambassador_discount_redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ambassador_messages: {
        Row: {
          ambassador_id: string
          attempts: number
          claimed_at: string | null
          created_at: string
          data: NonNullable<Json>
          dedupe_key: string
          email_status: string
          event: string
          id: string
          last_error: string | null
          next_attempt_at: string
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          ambassador_id: string
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          data?: NonNullable<Json>
          dedupe_key: string
          email_status?: string
          event: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          sent_at?: string | null
        }
        Update: {
          ambassador_id?: string
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          data?: NonNullable<Json>
          dedupe_key?: string
          email_status?: string
          event?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ambassador_messages_ambassador_id_fkey"
            columns: ["ambassador_id"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
        ]
      }
      ambassador_payouts: {
        Row: {
          ambassador_id: string
          amount: number
          below_minimum: boolean
          commission_count: number
          created_at: string
          created_by: string | null
          id: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          ambassador_id: string
          amount: number
          below_minimum?: boolean
          commission_count: number
          created_at?: string
          created_by?: string | null
          id?: string
          reference: string
        }
        Update: {
          ambassador_id?: string
          amount?: number
          below_minimum?: boolean
          commission_count?: number
          created_at?: string
          created_by?: string | null
          id?: string
          reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "ambassador_payouts_ambassador_id_fkey"
            columns: ["ambassador_id"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
        ]
      }
      ambassador_referrals: {
        Row: {
          ambassador_id: string
          attributed_at: string
          click_id: string | null
          clicked_at: string | null
          referred_user_id: string
          registered_at: string
          source: string
        }
        ComputedFields: never
        Insert: {
          ambassador_id: string
          attributed_at?: string
          click_id?: string | null
          clicked_at?: string | null
          referred_user_id: string
          registered_at: string
          source: string
        }
        Update: {
          ambassador_id?: string
          attributed_at?: string
          click_id?: string | null
          clicked_at?: string | null
          referred_user_id?: string
          registered_at?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "ambassador_referrals_ambassador_id_fkey"
            columns: ["ambassador_id"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ambassador_referrals_click_id_fkey"
            columns: ["click_id"]
            isOneToOne: false
            referencedRelation: "ambassador_clicks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ambassador_referrals_referred_user_id_fkey"
            columns: ["referred_user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ambassador_vouchers: {
        Row: {
          ambassador_id: string
          code: string
          created_at: string
          id: string
          purpose: string
          released_at: string | null
          retailer: string
          value_zar: number
        }
        ComputedFields: never
        Insert: {
          ambassador_id: string
          code: string
          created_at?: string
          id?: string
          purpose?: string
          released_at?: string | null
          retailer?: string
          value_zar: number
        }
        Update: {
          ambassador_id?: string
          code?: string
          created_at?: string
          id?: string
          purpose?: string
          released_at?: string | null
          retailer?: string
          value_zar?: number
        }
        Relationships: [
          {
            foreignKeyName: "ambassador_vouchers_ambassador_id_fkey"
            columns: ["ambassador_id"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
        ]
      }
      annual_pass_claims: {
        Row: {
          amount_cents: number | null
          claimed_at: string
          hold_expires_at: string | null
          paid_at: string | null
          payment_reference: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          claimed_at?: string
          hold_expires_at?: string | null
          paid_at?: string | null
          payment_reference?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount_cents?: number | null
          claimed_at?: string
          hold_expires_at?: string | null
          paid_at?: string | null
          payment_reference?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      annual_pass_offline_payments: {
        Row: {
          amount_cents: number | null
          bank_reference: string | null
          created_at: string
          id: string
          linked_at: string | null
          note: string | null
          paid_on: string
          payer_label: string
          recorded_by: string | null
          user_id: string | null
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          bank_reference?: string | null
          created_at?: string
          id?: string
          linked_at?: string | null
          note?: string | null
          paid_on?: string
          payer_label: string
          recorded_by?: string | null
          user_id?: string | null
          voided_at?: string | null
        }
        Update: {
          amount_cents?: number | null
          bank_reference?: string | null
          created_at?: string
          id?: string
          linked_at?: string | null
          note?: string | null
          paid_on?: string
          payer_label?: string
          recorded_by?: string | null
          user_id?: string | null
          voided_at?: string | null
        }
        Relationships: []
      }
      api_budgets: {
        Row: {
          family: string
          monthly_usd: number
          note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          family: string
          monthly_usd: number
          note?: string | null
          updated_at?: string
        }
        Update: {
          family?: string
          monthly_usd?: number
          note?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      api_call_events: {
        Row: {
          attempt_id: string
          claimed_at: string
          competition: string | null
          completed_at: string | null
          consumer: string | null
          estimated_cost_usd: number | null
          feature: string
          id: number
          job_run_id: string | null
          metadata: NonNullable<Json>
          operation: string | null
          provider: string
          reason_code: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempt_id?: string
          claimed_at?: string
          competition?: string | null
          completed_at?: string | null
          consumer?: string | null
          estimated_cost_usd?: number | null
          feature?: string
          id?: never
          job_run_id?: string | null
          metadata?: NonNullable<Json>
          operation?: string | null
          provider: string
          reason_code?: string | null
          status?: string
        }
        Update: {
          attempt_id?: string
          claimed_at?: string
          competition?: string | null
          completed_at?: string | null
          consumer?: string | null
          estimated_cost_usd?: number | null
          feature?: string
          id?: never
          job_run_id?: string | null
          metadata?: NonNullable<Json>
          operation?: string | null
          provider?: string
          reason_code?: string | null
          status?: string
        }
        Relationships: []
      }
      api_provider_backoff: {
        Row: {
          blocked_until: string
          competition: string | null
          created_at: string
          feature: string | null
          job_run_id: string | null
          metadata: NonNullable<Json>
          reason_code: string
          scope: string
          scope_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_until: string
          competition?: string | null
          created_at?: string
          feature?: string | null
          job_run_id?: string | null
          metadata?: NonNullable<Json>
          reason_code: string
          scope: string
          scope_key: string
          updated_at?: string
        }
        Update: {
          blocked_until?: string
          competition?: string | null
          created_at?: string
          feature?: string | null
          job_run_id?: string | null
          metadata?: NonNullable<Json>
          reason_code?: string
          scope?: string
          scope_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      api_provider_backoff_archive: {
        Row: {
          archive_reason: string
          archived_at: string
          blocked_until: string
          competition: string | null
          created_at: string
          feature: string | null
          job_run_id: string | null
          metadata: NonNullable<Json>
          reason_code: string
          scope: string
          scope_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_reason: string
          archived_at?: string
          blocked_until: string
          competition?: string | null
          created_at: string
          feature?: string | null
          job_run_id?: string | null
          metadata: NonNullable<Json>
          reason_code: string
          scope: string
          scope_key: string
          updated_at: string
        }
        Update: {
          archive_reason?: string
          archived_at?: string
          blocked_until?: string
          competition?: string | null
          created_at?: string
          feature?: string | null
          job_run_id?: string | null
          metadata?: NonNullable<Json>
          reason_code?: string
          scope?: string
          scope_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      api_quota_limits: {
        Row: {
          daily_cap: number
          monthly_cap: number
          note: string | null
          provider: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          daily_cap: number
          monthly_cap: number
          note?: string | null
          provider: string
          updated_at?: string
        }
        Update: {
          daily_cap?: number
          monthly_cap?: number
          note?: string | null
          provider?: string
          updated_at?: string
        }
        Relationships: []
      }
      api_quota_reserves: {
        Row: {
          feature: string
          note: string | null
          provider: string
          reserve_provider: string
          reserved_daily: number
          reserved_monthly: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          feature: string
          note?: string | null
          provider: string
          reserve_provider: string
          reserved_daily: number
          reserved_monthly: number
          updated_at?: string
        }
        Update: {
          feature?: string
          note?: string | null
          provider?: string
          reserve_provider?: string
          reserved_daily?: number
          reserved_monthly?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_quota_reserves_provider_fkey"
            columns: ["provider"]
            isOneToOne: false
            referencedRelation: "api_quota_limits"
            referencedColumns: ["provider"]
          },
          {
            foreignKeyName: "api_quota_reserves_reserve_provider_fkey"
            columns: ["reserve_provider"]
            isOneToOne: true
            referencedRelation: "api_quota_limits"
            referencedColumns: ["provider"]
          },
        ]
      }
      api_spend_period_limits: {
        Row: {
          family: string
          limit_usd: number
          note: string | null
          period_end: string
          period_start: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          family: string
          limit_usd: number
          note?: string | null
          period_end: string
          period_start: string
          updated_at?: string
        }
        Update: {
          family?: string
          limit_usd?: number
          note?: string | null
          period_end?: string
          period_start?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_spend_period_limits_family_fkey"
            columns: ["family"]
            isOneToOne: true
            referencedRelation: "api_budgets"
            referencedColumns: ["family"]
          },
        ]
      }
      api_sports_fixture_observations: {
        Row: {
          away: string
          away_score: number | null
          competition_key: string
          fixture_id: string | null
          home: string
          home_score: number | null
          id: string
          kickoff_at: string
          metadata: NonNullable<Json>
          observed_at: string
          provider_ref: string
          season: number
          status: string
        }
        ComputedFields: never
        Insert: {
          away: string
          away_score?: number | null
          competition_key: string
          fixture_id?: string | null
          home: string
          home_score?: number | null
          id?: string
          kickoff_at: string
          metadata?: NonNullable<Json>
          observed_at?: string
          provider_ref: string
          season: number
          status: string
        }
        Update: {
          away?: string
          away_score?: number | null
          competition_key?: string
          fixture_id?: string | null
          home?: string
          home_score?: number | null
          id?: string
          kickoff_at?: string
          metadata?: NonNullable<Json>
          observed_at?: string
          provider_ref?: string
          season?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_sports_fixture_observations_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      api_sports_league_map: {
        Row: {
          competition_key: string
          country: string | null
          league_id: number
          league_name: string
          season: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          competition_key: string
          country?: string | null
          league_id: number
          league_name: string
          season: number
          updated_at?: string
        }
        Update: {
          competition_key?: string
          country?: string | null
          league_id?: number
          league_name?: string
          season?: number
          updated_at?: string
        }
        Relationships: []
      }
      api_sports_quota_state: {
        Row: {
          account_active: boolean
          last_error: string | null
          last_response_at: string | null
          last_status_at: string | null
          per_minute_limit: number
          plan: string | null
          provider: string
          provider_daily_limit: number
          provider_remaining: number
          quota_day: string
          reserve_daily: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_active?: boolean
          last_error?: string | null
          last_response_at?: string | null
          last_status_at?: string | null
          per_minute_limit?: number
          plan?: string | null
          provider: string
          provider_daily_limit?: number
          provider_remaining?: number
          quota_day: string
          reserve_daily?: number
          updated_at?: string
        }
        Update: {
          account_active?: boolean
          last_error?: string | null
          last_response_at?: string | null
          last_status_at?: string | null
          per_minute_limit?: number
          plan?: string | null
          provider?: string
          provider_daily_limit?: number
          provider_remaining?: number
          quota_day?: string
          reserve_daily?: number
          updated_at?: string
        }
        Relationships: []
      }
      api_sports_standings_observations: {
        Row: {
          competition: string
          competition_key: string
          drawn: number
          goal_diff: number
          goals_against: number
          goals_for: number
          group_name: string
          lost: number
          observed_at: string
          played: number
          points: number
          position: number
          season: string
          source_url: string
          team: string
          verification_meta: NonNullable<Json>
          verification_status: string
          won: number
        }
        ComputedFields: never
        Insert: {
          competition: string
          competition_key: string
          drawn: number
          goal_diff: number
          goals_against: number
          goals_for: number
          group_name?: string
          lost: number
          observed_at?: string
          played: number
          points: number
          position: number
          season: string
          source_url: string
          team: string
          verification_meta?: NonNullable<Json>
          verification_status?: string
          won: number
        }
        Update: {
          competition?: string
          competition_key?: string
          drawn?: number
          goal_diff?: number
          goals_against?: number
          goals_for?: number
          group_name?: string
          lost?: number
          observed_at?: string
          played?: number
          points?: number
          position?: number
          season?: string
          source_url?: string
          team?: string
          verification_meta?: NonNullable<Json>
          verification_status?: string
          won?: number
        }
        Relationships: []
      }
      api_unit_prices: {
        Row: {
          note: string | null
          provider: string
          updated_at: string
          usd_per_unit: number
        }
        ComputedFields: never
        Insert: {
          note?: string | null
          provider: string
          updated_at?: string
          usd_per_unit: number
        }
        Update: {
          note?: string | null
          provider?: string
          updated_at?: string
          usd_per_unit?: number
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      auto_topup_settings: {
        Row: {
          charge_locked_at: string | null
          consented_at: string | null
          created_at: string
          failures: number
          last_charge_at: string | null
          monthly_cap_cents: number
          pack: string
          pause_reason: string | null
          pf_token: string | null
          status: string
          threshold_credits: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          charge_locked_at?: string | null
          consented_at?: string | null
          created_at?: string
          failures?: number
          last_charge_at?: string | null
          monthly_cap_cents: number
          pack: string
          pause_reason?: string | null
          pf_token?: string | null
          status?: string
          threshold_credits: number
          updated_at?: string
          user_id: string
        }
        Update: {
          charge_locked_at?: string | null
          consented_at?: string | null
          created_at?: string
          failures?: number
          last_charge_at?: string | null
          monthly_cap_cents?: number
          pack?: string
          pause_reason?: string | null
          pf_token?: string | null
          status?: string
          threshold_credits?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "auto_topup_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bet_slip_legs: {
        Row: {
          away: string | null
          competition: string | null
          fixture_id: string | null
          home: string | null
          id: string
          market: string | null
          odds: number | null
          position: number
          prediction_id: string | null
          raw_market: string | null
          raw_selection: string | null
          selection: string | null
          slip_id: string
        }
        ComputedFields: never
        Insert: {
          away?: string | null
          competition?: string | null
          fixture_id?: string | null
          home?: string | null
          id?: string
          market?: string | null
          odds?: number | null
          position: number
          prediction_id?: string | null
          raw_market?: string | null
          raw_selection?: string | null
          selection?: string | null
          slip_id: string
        }
        Update: {
          away?: string | null
          competition?: string | null
          fixture_id?: string | null
          home?: string | null
          id?: string
          market?: string | null
          odds?: number | null
          position?: number
          prediction_id?: string | null
          raw_market?: string | null
          raw_selection?: string | null
          selection?: string | null
          slip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bet_slip_legs_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bet_slip_legs_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bet_slip_legs_slip_id_fkey"
            columns: ["slip_id"]
            isOneToOne: false
            referencedRelation: "bet_slips"
            referencedColumns: ["id"]
          },
        ]
      }
      bet_slips: {
        Row: {
          bet_type: string
          bookmaker: string | null
          created_at: string
          id: string
          image_expires_at: string | null
          image_path: string | null
          import_provider: string | null
          import_ref: string | null
          note: string | null
          potential_return: number | null
          published_at: string | null
          reading_id: string | null
          show_stake: boolean
          source: string
          stake: number | null
          status: string
          total_odds: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bet_type?: string
          bookmaker?: string | null
          created_at?: string
          id?: string
          image_expires_at?: string | null
          image_path?: string | null
          import_provider?: string | null
          import_ref?: string | null
          note?: string | null
          potential_return?: number | null
          published_at?: string | null
          reading_id?: string | null
          show_stake?: boolean
          source: string
          stake?: number | null
          status?: string
          total_odds?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bet_type?: string
          bookmaker?: string | null
          created_at?: string
          id?: string
          image_expires_at?: string | null
          image_path?: string | null
          import_provider?: string | null
          import_ref?: string | null
          note?: string | null
          potential_return?: number | null
          published_at?: string | null
          reading_id?: string | null
          show_stake?: boolean
          source?: string
          stake?: number | null
          status?: string
          total_odds?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bet_slips_reading_id_fkey"
            columns: ["reading_id"]
            isOneToOne: false
            referencedRelation: "slip_readings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bet_slips_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bookmaker_odds_permissions: {
        Row: {
          affiliate_partner_slug: string | null
          affiliate_priority: number
          affiliate_status: string
          attribution_approved: boolean
          automated_access_allowed: boolean
          bookmaker_name: string
          collection_approved: boolean
          created_at: string
          data_rights_status: string
          display_approved: boolean
          domain: string | null
          enabled: boolean
          id: string
          licence_evidence_url: string | null
          licence_reference_candidate: string | null
          licence_status: string
          licence_verified_at: string | null
          licence_verified_by: string | null
          notes: string | null
          redistribution_approved: boolean
          retention_approved: boolean
          rights_evidence_url: string | null
          rights_reviewed_at: string | null
          rights_reviewed_by: string | null
          storage_approved: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affiliate_partner_slug?: string | null
          affiliate_priority?: number
          affiliate_status?: string
          attribution_approved?: boolean
          automated_access_allowed?: boolean
          bookmaker_name: string
          collection_approved?: boolean
          created_at?: string
          data_rights_status?: string
          display_approved?: boolean
          domain?: string | null
          enabled?: boolean
          id?: string
          licence_evidence_url?: string | null
          licence_reference_candidate?: string | null
          licence_status?: string
          licence_verified_at?: string | null
          licence_verified_by?: string | null
          notes?: string | null
          redistribution_approved?: boolean
          retention_approved?: boolean
          rights_evidence_url?: string | null
          rights_reviewed_at?: string | null
          rights_reviewed_by?: string | null
          storage_approved?: boolean
          updated_at?: string
        }
        Update: {
          affiliate_partner_slug?: string | null
          affiliate_priority?: number
          affiliate_status?: string
          attribution_approved?: boolean
          automated_access_allowed?: boolean
          bookmaker_name?: string
          collection_approved?: boolean
          created_at?: string
          data_rights_status?: string
          display_approved?: boolean
          domain?: string | null
          enabled?: boolean
          id?: string
          licence_evidence_url?: string | null
          licence_reference_candidate?: string | null
          licence_status?: string
          licence_verified_at?: string | null
          licence_verified_by?: string | null
          notes?: string | null
          redistribution_approved?: boolean
          retention_approved?: boolean
          rights_evidence_url?: string | null
          rights_reviewed_at?: string | null
          rights_reviewed_by?: string | null
          storage_approved?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      bookmaker_reviews: {
        Row: {
          body: string | null
          bookmaker_slug: string
          created_at: string
          ease_of_use: number
          id: string
          overall: number
          payouts: number
          status: string
          support: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          bookmaker_slug: string
          created_at?: string
          ease_of_use: number
          id?: string
          overall: number
          payouts: number
          status?: string
          support: number
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string | null
          bookmaker_slug?: string
          created_at?: string
          ease_of_use?: number
          id?: string
          overall?: number
          payouts?: number
          status?: string
          support?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      brand_logos: {
        Row: {
          active: boolean
          code: string
          id: string
          image_url: string | null
          kind: string
          link_url: string | null
          name: string
          placements: string[]
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          id?: string
          image_url?: string | null
          kind: string
          link_url?: string | null
          name: string
          placements?: string[]
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          id?: string
          image_url?: string | null
          kind?: string
          link_url?: string | null
          name?: string
          placements?: string[]
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      breach_register: {
        Row: {
          contained_at: string | null
          created_at: string
          data_types: string | null
          description: string
          discovered_at: string
          id: string
          outcome: string | null
          regulator_notified_at: string | null
          subjects_affected: number | null
          subjects_notified_at: string | null
        }
        ComputedFields: never
        Insert: {
          contained_at?: string | null
          created_at?: string
          data_types?: string | null
          description: string
          discovered_at: string
          id?: string
          outcome?: string | null
          regulator_notified_at?: string | null
          subjects_affected?: number | null
          subjects_notified_at?: string | null
        }
        Update: {
          contained_at?: string | null
          created_at?: string
          data_types?: string | null
          description?: string
          discovered_at?: string
          id?: string
          outcome?: string | null
          regulator_notified_at?: string | null
          subjects_affected?: number | null
          subjects_notified_at?: string | null
        }
        Relationships: []
      }
      campaign_events: {
        Row: {
          created_at: string
          detail: string | null
          event: string
          event_category: string
          event_id: string
          id: number
          path: string | null
          properties: NonNullable<Json>
          session_id: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          visitor: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          event: string
          event_category?: string
          event_id?: string
          id?: never
          path?: string | null
          properties?: NonNullable<Json>
          session_id?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor: string
        }
        Update: {
          created_at?: string
          detail?: string | null
          event?: string
          event_category?: string
          event_id?: string
          id?: never
          path?: string | null
          properties?: NonNullable<Json>
          session_id?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor?: string
        }
        Relationships: []
      }
      chain_heads: {
        Row: {
          created_at: string
          day: string
          hash: string
          last_prediction_id: string
          pick_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          hash: string
          last_prediction_id: string
          pick_count: number
        }
        Update: {
          created_at?: string
          day?: string
          hash?: string
          last_prediction_id?: string
          pick_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "chain_heads_last_prediction_id_fkey"
            columns: ["last_prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
        ]
      }
      community_badges: {
        Row: {
          active: boolean
          created_at: string
          description: string
          icon: string
          key: string
          kind: string
          name: string
          sort: number
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description: string
          icon: string
          key: string
          kind: string
          name: string
          sort?: number
          tier: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string
          icon?: string
          key?: string
          kind?: string
          name?: string
          sort?: number
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      community_post_media: {
        Row: {
          alt_text: string | null
          author_id: string
          created_at: string
          external_url: string | null
          id: string
          media_type: string
          post_id: string
          storage_path: string | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          author_id: string
          created_at?: string
          external_url?: string | null
          id?: string
          media_type: string
          post_id: string
          storage_path?: string | null
        }
        Update: {
          alt_text?: string | null
          author_id?: string
          created_at?: string
          external_url?: string | null
          id?: string
          media_type?: string
          post_id?: string
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "community_post_media_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          author_id: string
          body: string
          category: string
          created_at: string
          id: string
          is_ai_generated: boolean
          parent_id: string | null
          status: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          category?: string
          created_at?: string
          id?: string
          is_ai_generated?: boolean
          parent_id?: string | null
          status?: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          category?: string
          created_at?: string
          id?: string
          is_ai_generated?: boolean
          parent_id?: string | null
          status?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_posts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      competition_news: {
        Row: {
          competition_key: string
          fetched_at: string
          id: string
          published_at: string | null
          source_domain: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          competition_key: string
          fetched_at?: string
          id?: string
          published_at?: string | null
          source_domain: string
          title: string
          url: string
        }
        Update: {
          competition_key?: string
          fetched_at?: string
          id?: string
          published_at?: string | null
          source_domain?: string
          title?: string
          url?: string
        }
        Relationships: []
      }
      competition_score_ledger: {
        Row: {
          competition: string
          created_at: string
          fixture_id: string
          id: number
          kickoff_at: string
          market: string
          points: number
          prediction_id: string
          result: string
          settlement_event_id: string
          settlement_seq: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          competition: string
          created_at?: string
          fixture_id: string
          id?: never
          kickoff_at: string
          market: string
          points: number
          prediction_id: string
          result: string
          settlement_event_id: string
          settlement_seq: number
          user_id: string
        }
        Update: {
          competition?: string
          created_at?: string
          fixture_id?: string
          id?: never
          kickoff_at?: string
          market?: string
          points?: number
          prediction_id?: string
          result?: string
          settlement_event_id?: string
          settlement_seq?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "competition_score_ledger_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_score_ledger_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_score_ledger_settlement_event_id_fkey"
            columns: ["settlement_event_id"]
            isOneToOne: true
            referencedRelation: "settlement_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_score_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_records: {
        Row: {
          anon_id: string | null
          created_at: string
          granted: boolean
          id: string
          notice_version: string
          purpose: string
          seq: number
          source: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          anon_id?: string | null
          created_at?: string
          granted: boolean
          id?: string
          notice_version: string
          purpose: string
          seq?: never
          source: string
          user_id?: string | null
        }
        Update: {
          anon_id?: string | null
          created_at?: string
          granted?: boolean
          id?: string
          notice_version?: string
          purpose?: string
          seq?: never
          source?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consent_records_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_api_usage: {
        Row: {
          calls: number
          day: string
          errors: number
          provider: string
          refused: number
        }
        ComputedFields: never
        Insert: {
          calls?: number
          day?: string
          errors?: number
          provider: string
          refused?: number
        }
        Update: {
          calls?: number
          day?: string
          errors?: number
          provider?: string
          refused?: number
        }
        Relationships: []
      }
      content_generation_jobs: {
        Row: {
          article_id: string | null
          attempt: number
          error: string | null
          finished_at: string | null
          id: string
          job_key: string
          kind: string
          model: string | null
          report: Json | null
          started_at: string
          status: string
          trigger: string
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          attempt?: number
          error?: string | null
          finished_at?: string | null
          id?: string
          job_key: string
          kind: string
          model?: string | null
          report?: Json | null
          started_at?: string
          status?: string
          trigger: string
        }
        Update: {
          article_id?: string | null
          attempt?: number
          error?: string | null
          finished_at?: string | null
          id?: string
          job_key?: string
          kind?: string
          model?: string | null
          report?: Json | null
          started_at?: string
          status?: string
          trigger?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_generation_jobs_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "newsroom_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_generation_logs: {
        Row: {
          at: string
          data: Json | null
          id: number
          job_id: string
          level: string
          message: string
          stage: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          data?: Json | null
          id?: never
          job_id: string
          level: string
          message: string
          stage: string
        }
        Update: {
          at?: string
          data?: Json | null
          id?: never
          job_id?: string
          level?: string
          message?: string
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_generation_logs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "content_generation_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      content_project_updates: {
        Row: {
          approved: boolean
          created_at: string
          created_by: string | null
          detail: string
          happened_on: string
          id: string
          title: string
          used_in_article: string | null
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          created_by?: string | null
          detail: string
          happened_on: string
          id?: string
          title: string
          used_in_article?: string | null
        }
        Update: {
          approved?: boolean
          created_at?: string
          created_by?: string | null
          detail?: string
          happened_on?: string
          id?: string
          title?: string
          used_in_article?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_project_updates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_project_updates_used_in_article_fkey"
            columns: ["used_in_article"]
            isOneToOne: false
            referencedRelation: "newsroom_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_settings: {
        Row: {
          auto_publish: boolean
          enabled: boolean
          id: boolean
          min_quality: number
          next_kind_override: string | null
          publish_on_schedule: boolean
          schedule_mode: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          auto_publish?: boolean
          enabled?: boolean
          id?: boolean
          min_quality?: number
          next_kind_override?: string | null
          publish_on_schedule?: boolean
          schedule_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          auto_publish?: boolean
          enabled?: boolean
          id?: boolean
          min_quality?: number
          next_kind_override?: string | null
          publish_on_schedule?: boolean
          schedule_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_sources: {
        Row: {
          article_id: string | null
          cited: boolean
          content_hash: string
          created_at: string
          domain: string
          id: string
          job_id: string
          ordinal: number
          source_published_at: string | null
          title: string
          url: string
          via: string
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          cited?: boolean
          content_hash: string
          created_at?: string
          domain: string
          id?: string
          job_id: string
          ordinal: number
          source_published_at?: string | null
          title: string
          url: string
          via: string
        }
        Update: {
          article_id?: string | null
          cited?: boolean
          content_hash?: string
          created_at?: string
          domain?: string
          id?: string
          job_id?: string
          ordinal?: number
          source_published_at?: string | null
          title?: string
          url?: string
          via?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_sources_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "newsroom_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_sources_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "content_generation_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_requests: {
        Row: {
          billing: string
          brief: string
          campaign_id: string | null
          created_at: string
          delivery_date: string | null
          files: string
          formats: string
          id: string
          partner_id: string
          quote_approved_on: string | null
          quote_zar: number | null
          status: string
          title: string
          updated_at: string
          usage_rights: string
        }
        ComputedFields: never
        Insert: {
          billing?: string
          brief?: string
          campaign_id?: string | null
          created_at?: string
          delivery_date?: string | null
          files?: string
          formats?: string
          id?: string
          partner_id: string
          quote_approved_on?: string | null
          quote_zar?: number | null
          status?: string
          title: string
          updated_at?: string
          usage_rights?: string
        }
        Update: {
          billing?: string
          brief?: string
          campaign_id?: string | null
          created_at?: string
          delivery_date?: string | null
          files?: string
          formats?: string
          id?: string
          partner_id?: string
          quote_approved_on?: string | null
          quote_zar?: number | null
          status?: string
          title?: string
          updated_at?: string
          usage_rights?: string
        }
        Relationships: [
          {
            foreignKeyName: "creative_requests_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creative_requests_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_ledger: {
        Row: {
          admin_id: string | null
          created_at: string
          credits: number
          feature: string | null
          free_credits: number | null
          id: string
          kind: string
          reason: string | null
          ref_id: string | null
          seq: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          created_at?: string
          credits: number
          feature?: string | null
          free_credits?: number | null
          id?: string
          kind: string
          reason?: string | null
          ref_id?: string | null
          seq?: never
          user_id: string
        }
        Update: {
          admin_id?: string | null
          created_at?: string
          credits?: number
          feature?: string | null
          free_credits?: number | null
          id?: string
          kind?: string
          reason?: string | null
          ref_id?: string | null
          seq?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_ledger_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_prices: {
        Row: {
          active: boolean
          credits: number
          feature: string
          founding_credits: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          credits: number
          feature: string
          founding_credits?: number | null
          title: string
        }
        Update: {
          active?: boolean
          credits?: number
          feature?: string
          founding_credits?: number | null
          title?: string
        }
        Relationships: []
      }
      data_authorizations: {
        Row: {
          agreement_document_id: string | null
          agreement_version: string
          allow_combine: boolean
          allow_commercial: boolean
          allow_derived: boolean
          allow_evaluation: boolean
          allow_ingest: boolean
          allow_normalise: boolean
          allow_redistribution: boolean
          allow_retention_after: boolean
          allow_training: boolean
          authorised_purposes: string
          created_at: string
          data_categories: string[]
          data_provider: string
          data_source: string
          effective_date: string | null
          expiry_date: string | null
          id: string
          partner_id: string
          permitted_fields: string[]
          redistribution_restrictions: string
          retention_days: number | null
          revocation_reason: string
          revoked_at: string | null
          rights_evidence: string
          status: string
          territory: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agreement_document_id?: string | null
          agreement_version?: string
          allow_combine?: boolean
          allow_commercial?: boolean
          allow_derived?: boolean
          allow_evaluation?: boolean
          allow_ingest?: boolean
          allow_normalise?: boolean
          allow_redistribution?: boolean
          allow_retention_after?: boolean
          allow_training?: boolean
          authorised_purposes?: string
          created_at?: string
          data_categories?: string[]
          data_provider: string
          data_source: string
          effective_date?: string | null
          expiry_date?: string | null
          id?: string
          partner_id: string
          permitted_fields?: string[]
          redistribution_restrictions?: string
          retention_days?: number | null
          revocation_reason?: string
          revoked_at?: string | null
          rights_evidence?: string
          status?: string
          territory?: string
          updated_at?: string
        }
        Update: {
          agreement_document_id?: string | null
          agreement_version?: string
          allow_combine?: boolean
          allow_commercial?: boolean
          allow_derived?: boolean
          allow_evaluation?: boolean
          allow_ingest?: boolean
          allow_normalise?: boolean
          allow_redistribution?: boolean
          allow_retention_after?: boolean
          allow_training?: boolean
          authorised_purposes?: string
          created_at?: string
          data_categories?: string[]
          data_provider?: string
          data_source?: string
          effective_date?: string | null
          expiry_date?: string | null
          id?: string
          partner_id?: string
          permitted_fields?: string[]
          redistribution_restrictions?: string
          retention_days?: number | null
          revocation_reason?: string
          revoked_at?: string | null
          rights_evidence?: string
          status?: string
          territory?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_authorizations_agreement_document_id_fkey"
            columns: ["agreement_document_id"]
            isOneToOne: false
            referencedRelation: "partnership_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_authorizations_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_readiness_state: {
        Row: {
          done: boolean
          task_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          done: boolean
          task_id: string
          updated_at?: string
        }
        Update: {
          done?: boolean
          task_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      dm_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_messages: {
        Row: {
          body: string
          created_at: string
          deleted_at: string | null
          id: string
          sender_id: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          sender_id: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          sender_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "dm_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_reports: {
        Row: {
          created_at: string
          id: string
          message_id: string | null
          note: string | null
          outcome: string | null
          reason: string
          reported_id: string | null
          reporter_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          snapshot: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_id?: string | null
          note?: string | null
          outcome?: string | null
          reason: string
          reported_id: string | null
          reporter_id: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          snapshot: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string | null
          note?: string | null
          outcome?: string | null
          reason?: string
          reported_id?: string | null
          reporter_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          snapshot?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_reports_reported_id_fkey"
            columns: ["reported_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_settings: {
        Row: {
          allow_league: boolean
          allow_pro_tipster: boolean
          paused_until: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allow_league?: boolean
          allow_pro_tipster?: boolean
          paused_until?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_league?: boolean
          allow_pro_tipster?: boolean
          paused_until?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_thread_state: {
        Row: {
          hidden_at: string | null
          last_read_at: string
          muted: boolean
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          hidden_at?: string | null
          last_read_at?: string
          muted?: boolean
          thread_id: string
          user_id: string
        }
        Update: {
          hidden_at?: string | null
          last_read_at?: string
          muted?: boolean
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_thread_state_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "dm_threads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_thread_state_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_threads: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
          user_a: string
          user_b: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
          user_a: string
          user_b: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
          user_a?: string
          user_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_threads_user_a_fkey"
            columns: ["user_a"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_threads_user_b_fkey"
            columns: ["user_b"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      duel_picks: {
        Row: {
          correct: boolean | null
          created_at: string
          duel_id: string
          market: string
          selection: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          correct?: boolean | null
          created_at?: string
          duel_id: string
          market: string
          selection: string
          user_id: string
        }
        Update: {
          correct?: boolean | null
          created_at?: string
          duel_id?: string
          market?: string
          selection?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duel_picks_duel_id_fkey"
            columns: ["duel_id"]
            isOneToOne: false
            referencedRelation: "duels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duel_picks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      duel_votes: {
        Row: {
          created_at: string
          duel_id: string
          side: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duel_id: string
          side: string
          user_id: string
        }
        Update: {
          created_at?: string
          duel_id?: string
          side?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duel_votes_duel_id_fkey"
            columns: ["duel_id"]
            isOneToOne: false
            referencedRelation: "duels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duel_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      duels: {
        Row: {
          accepted_at: string | null
          challenger: string
          challenger_correct: number | null
          created_at: string
          fixture_id: string
          id: string
          markets: string[]
          message: string | null
          opponent: string | null
          opponent_correct: number | null
          settled_at: string | null
          stake: number
          status: string
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          challenger: string
          challenger_correct?: number | null
          created_at?: string
          fixture_id: string
          id?: string
          markets: string[]
          message?: string | null
          opponent?: string | null
          opponent_correct?: number | null
          settled_at?: string | null
          stake?: number
          status?: string
          winner?: string | null
        }
        Update: {
          accepted_at?: string | null
          challenger?: string
          challenger_correct?: number | null
          created_at?: string
          fixture_id?: string
          id?: string
          markets?: string[]
          message?: string | null
          opponent?: string | null
          opponent_correct?: number | null
          settled_at?: string | null
          stake?: number
          status?: string
          winner?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "duels_challenger_fkey"
            columns: ["challenger"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duels_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duels_opponent_fkey"
            columns: ["opponent"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duels_winner_fkey"
            columns: ["winner"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      early_access: {
        Row: {
          created_at: string
          email: string
          founding_number: number | null
          founding_reserved: boolean
          id: string
          marketing_consent: boolean
          name: string
          phone: string | null
          plan: string
          referral_code: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          founding_number?: number | null
          founding_reserved?: boolean
          id?: string
          marketing_consent?: boolean
          name: string
          phone?: string | null
          plan: string
          referral_code?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          email?: string
          founding_number?: number | null
          founding_reserved?: boolean
          id?: string
          marketing_consent?: boolean
          name?: string
          phone?: string | null
          plan?: string
          referral_code?: string | null
          status?: string
        }
        Relationships: []
      }
      email_outbox: {
        Row: {
          attempts: number
          body: string
          campaign_id: string | null
          claimed_at: string | null
          created_at: string
          created_by: string | null
          event_key: string | null
          id: string
          kind: string
          last_error: string | null
          not_before: string
          priority: number
          sent_at: string | null
          status: string
          subject: string
          to_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body: string
          campaign_id?: string | null
          claimed_at?: string | null
          created_at?: string
          created_by?: string | null
          event_key?: string | null
          id?: string
          kind: string
          last_error?: string | null
          not_before?: string
          priority?: number
          sent_at?: string | null
          status?: string
          subject: string
          to_email?: string | null
          user_id?: string | null
        }
        Update: {
          attempts?: number
          body?: string
          campaign_id?: string | null
          claimed_at?: string | null
          created_at?: string
          created_by?: string | null
          event_key?: string | null
          id?: string
          kind?: string
          last_error?: string | null
          not_before?: string
          priority?: number
          sent_at?: string | null
          status?: string
          subject?: string
          to_email?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_email_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_templates: {
        Row: {
          body: string | null
          heading: string | null
          key: string
          provider: string
          subject: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          heading?: string | null
          key: string
          provider?: string
          subject?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string | null
          heading?: string | null
          key?: string
          provider?: string
          subject?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_templates_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      endorsement_emails: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          error: string | null
          id: string
          kind: string
          model: string | null
          org_id: string
          sender: string
          sent_at: string | null
          status: string
          subject: string
          to_email: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          kind: string
          model?: string | null
          org_id: string
          sender: string
          sent_at?: string | null
          status?: string
          subject: string
          to_email?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          kind?: string
          model?: string | null
          org_id?: string
          sender?: string
          sent_at?: string | null
          status?: string
          subject?: string
          to_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "endorsement_emails_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "endorsement_orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      endorsement_events: {
        Row: {
          admin_id: string | null
          created_at: string
          detail: string
          id: string
          kind: string
          org_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          created_at?: string
          detail?: string
          id?: string
          kind: string
          org_id: string
        }
        Update: {
          admin_id?: string | null
          created_at?: string
          detail?: string
          id?: string
          kind?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "endorsement_events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "endorsement_orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      endorsement_orgs: {
        Row: {
          contact_email: string | null
          contact_name: string
          contact_role: string
          created_at: string
          do_not_contact: boolean
          id: string
          jurisdiction: string
          kind: string
          last_contacted_at: string | null
          name: string
          next_follow_up_at: string | null
          notes: string
          reasons: string
          status: string
          updated_at: string
          website: string | null
          what_we_seek: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_name?: string
          contact_role?: string
          created_at?: string
          do_not_contact?: boolean
          id?: string
          jurisdiction?: string
          kind?: string
          last_contacted_at?: string | null
          name: string
          next_follow_up_at?: string | null
          notes?: string
          reasons?: string
          status?: string
          updated_at?: string
          website?: string | null
          what_we_seek?: string
        }
        Update: {
          contact_email?: string | null
          contact_name?: string
          contact_role?: string
          created_at?: string
          do_not_contact?: boolean
          id?: string
          jurisdiction?: string
          kind?: string
          last_contacted_at?: string | null
          name?: string
          next_follow_up_at?: string | null
          notes?: string
          reasons?: string
          status?: string
          updated_at?: string
          website?: string | null
          what_we_seek?: string
        }
        Relationships: []
      }
      fantasy_access: {
        Row: {
          added_by: string | null
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          user_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_access_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_badges: {
        Row: {
          badge: string
          earned_at: string
          round_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge: string
          earned_at?: string
          round_id?: string | null
          user_id: string
        }
        Update: {
          badge?: string
          earned_at?: string
          round_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_badges_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "fantasy_rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_blocks: {
        Row: {
          blocked_by: string | null
          created_at: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_by?: string | null
          created_at?: string
          reason: string
          user_id: string
        }
        Update: {
          blocked_by?: string | null
          created_at?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_blocks_blocked_by_fkey"
            columns: ["blocked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_blocks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_clubs: {
        Row: {
          city: string
          color: string
          color_2: string
          name: string
          short_code: string
          slug: string
          sort_order: number
          sport: string
        }
        ComputedFields: never
        Insert: {
          city: string
          color: string
          color_2: string
          name: string
          short_code: string
          slug: string
          sort_order?: number
          sport?: string
        }
        Update: {
          city?: string
          color?: string
          color_2?: string
          name?: string
          short_code?: string
          slug?: string
          sort_order?: number
          sport?: string
        }
        Relationships: []
      }
      fantasy_corrections: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          event: NonNullable<Json>
          fixture_id: string
          id: string
          reason: string
          round_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          event: NonNullable<Json>
          fixture_id: string
          id?: string
          reason: string
          round_id: string
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          event?: NonNullable<Json>
          fixture_id?: string
          id?: string
          reason?: string
          round_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_corrections_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_corrections_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fantasy_fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_corrections_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "fantasy_rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_cup_entries: {
        Row: {
          captain: string
          created_at: string
          cup_id: string
          house: string | null
          id: string
          players: string[]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          captain: string
          created_at?: string
          cup_id: string
          house?: string | null
          id?: string
          players: string[]
          user_id?: string | null
        }
        Update: {
          captain?: string
          created_at?: string
          cup_id?: string
          house?: string | null
          id?: string
          players?: string[]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_cup_entries_cup_id_fkey"
            columns: ["cup_id"]
            isOneToOne: false
            referencedRelation: "fantasy_cups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_cup_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_cup_ties: {
        Row: {
          a: string
          a_points: number | null
          b: string
          b_points: number | null
          cup_id: string
          slot: number
          stage: number
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          a: string
          a_points?: number | null
          b: string
          b_points?: number | null
          cup_id: string
          slot: number
          stage: number
          winner?: string | null
        }
        Update: {
          a?: string
          a_points?: number | null
          b?: string
          b_points?: number | null
          cup_id?: string
          slot?: number
          stage?: number
          winner?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_cup_ties_a_fkey"
            columns: ["a"]
            isOneToOne: false
            referencedRelation: "fantasy_cup_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_cup_ties_b_fkey"
            columns: ["b"]
            isOneToOne: false
            referencedRelation: "fantasy_cup_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_cup_ties_cup_id_fkey"
            columns: ["cup_id"]
            isOneToOne: false
            referencedRelation: "fantasy_cups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_cup_ties_winner_fkey"
            columns: ["winner"]
            isOneToOne: false
            referencedRelation: "fantasy_cup_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_cups: {
        Row: {
          created_at: string
          id: string
          number: number
          starts_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          number: number
          starts_at: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          number?: number
          starts_at?: string
          status?: string
        }
        Relationships: []
      }
      fantasy_draft_members: {
        Row: {
          autopick_enabled: boolean
          draft_id: string
          draft_position: number
          pick_queue: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          autopick_enabled?: boolean
          draft_id: string
          draft_position: number
          pick_queue?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          autopick_enabled?: boolean
          draft_id?: string
          draft_position?: number
          pick_queue?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_draft_members_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "fantasy_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_draft_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_drafts: {
        Row: {
          created_at: string
          created_by: string
          format: string
          id: string
          league_id: string
          pick_seconds: number
          scheduled_at: string | null
          sport: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          format: string
          id?: string
          league_id: string
          pick_seconds?: number
          scheduled_at?: string | null
          sport: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          format?: string
          id?: string
          league_id?: string
          pick_seconds?: number
          scheduled_at?: string | null
          sport?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_drafts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_drafts_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: true
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_entries: {
        Row: {
          captain: string
          created_at: string
          house: string | null
          id: string
          players: string[]
          points: number | null
          rank: number | null
          round_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          captain: string
          created_at?: string
          house?: string | null
          id?: string
          players: string[]
          points?: number | null
          rank?: number | null
          round_id: string
          user_id?: string | null
        }
        Update: {
          captain?: string
          created_at?: string
          house?: string | null
          id?: string
          players?: string[]
          points?: number | null
          rank?: number | null
          round_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_entries_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "fantasy_rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_fixtures: {
        Row: {
          away: string
          away_score: number | null
          engine: string | null
          events: Json | null
          home: string
          home_score: number | null
          id: string
          round_id: string
          seed: string
          simulated_at: string | null
        }
        ComputedFields: never
        Insert: {
          away: string
          away_score?: number | null
          engine?: string | null
          events?: Json | null
          home: string
          home_score?: number | null
          id?: string
          round_id: string
          seed?: string
          simulated_at?: string | null
        }
        Update: {
          away?: string
          away_score?: number | null
          engine?: string | null
          events?: Json | null
          home?: string
          home_score?: number | null
          id?: string
          round_id?: string
          seed?: string
          simulated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_fixtures_away_fkey"
            columns: ["away"]
            isOneToOne: false
            referencedRelation: "fantasy_clubs"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "fantasy_fixtures_home_fkey"
            columns: ["home"]
            isOneToOne: false
            referencedRelation: "fantasy_clubs"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "fantasy_fixtures_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "fantasy_rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_league_rules: {
        Row: {
          created_at: string
          created_by: string
          draft_id: string
          league_id: string
          locked_at: string | null
          rules: NonNullable<Json>
          rules_version: string
          sport: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          draft_id: string
          league_id: string
          locked_at?: string | null
          rules: NonNullable<Json>
          rules_version: string
          sport: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          draft_id?: string
          league_id?: string
          locked_at?: string | null
          rules?: NonNullable<Json>
          rules_version?: string
          sport?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_league_rules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_league_rules_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "fantasy_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_league_rules_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: true
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_leagues: {
        Row: {
          active: boolean
          added_by: string | null
          created_at: string
          league_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          added_by?: string | null
          created_at?: string
          league_id: string
        }
        Update: {
          active?: boolean
          added_by?: string | null
          created_at?: string
          league_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_leagues_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_leagues_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: true
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_matchups: {
        Row: {
          a: string
          a_points: number | null
          b: string | null
          b_points: number | null
          league_id: string
          round_id: string
        }
        ComputedFields: never
        Insert: {
          a: string
          a_points?: number | null
          b?: string | null
          b_points?: number | null
          league_id: string
          round_id: string
        }
        Update: {
          a?: string
          a_points?: number | null
          b?: string | null
          b_points?: number | null
          league_id?: string
          round_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_matchups_a_fkey"
            columns: ["a"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_matchups_b_fkey"
            columns: ["b"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_matchups_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "fantasy_leagues"
            referencedColumns: ["league_id"]
          },
          {
            foreignKeyName: "fantasy_matchups_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "fantasy_rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_players: {
        Row: {
          active: boolean
          club: string
          name: string
          portrait: string | null
          position: string
          price: number
          rating: number
          shirt: number
          slug: string
          sport: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          club: string
          name: string
          portrait?: string | null
          position: string
          price: number
          rating: number
          shirt: number
          slug: string
          sport?: string
        }
        Update: {
          active?: boolean
          club?: string
          name?: string
          portrait?: string | null
          position?: string
          price?: number
          rating?: number
          shirt?: number
          slug?: string
          sport?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_players_club_fkey"
            columns: ["club"]
            isOneToOne: false
            referencedRelation: "fantasy_clubs"
            referencedColumns: ["slug"]
          },
        ]
      }
      fantasy_reports: {
        Row: {
          created_at: string
          id: string
          message: string
          reply: string | null
          resolved_at: string | null
          resolved_by: string | null
          round_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          reply?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          round_id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          reply?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          round_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_reports_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "fantasy_rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_rounds: {
        Row: {
          created_at: string
          cup_id: string | null
          final_at: string | null
          id: string
          kind: string
          locks_at: string
          match_seconds: number
          number: number
          player_points: Json | null
          season: number | null
          sport: string
          stage: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cup_id?: string | null
          final_at?: string | null
          id?: string
          kind: string
          locks_at: string
          match_seconds: number
          number: number
          player_points?: Json | null
          season?: number | null
          sport?: string
          stage?: number | null
          status?: string
        }
        Update: {
          created_at?: string
          cup_id?: string | null
          final_at?: string | null
          id?: string
          kind?: string
          locks_at?: string
          match_seconds?: number
          number?: number
          player_points?: Json | null
          season?: number | null
          sport?: string
          stage?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_rounds_cup_id_fkey"
            columns: ["cup_id"]
            isOneToOne: false
            referencedRelation: "fantasy_cups"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_squads: {
        Row: {
          captain: string
          players: string[]
          sport: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captain: string
          players: string[]
          sport?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          captain?: string
          players?: string[]
          sport?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_squads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_interest: {
        Row: {
          created_at: string
          feature: string
          notified_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature: string
          notified_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          feature?: string
          notified_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feature_interest_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_roadmap_items: {
        Row: {
          created_at: string
          description: string
          id: string
          impact_score: number
          priority: string
          public_update: string | null
          status: string
          submission_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          impact_score?: number
          priority?: string
          public_update?: string | null
          status?: string
          submission_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          impact_score?: number
          priority?: string
          public_update?: string | null
          status?: string
          submission_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_roadmap_items_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "form_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_updates: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: string
          id: string
          internal_note: string | null
          new_value: string | null
          notify_user: boolean
          old_value: string | null
          public_message: string | null
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          internal_note?: string | null
          new_value?: string | null
          notify_user?: boolean
          old_value?: string | null
          public_message?: string | null
          submission_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          internal_note?: string | null
          new_value?: string | null
          notify_user?: boolean
          old_value?: string | null
          public_message?: string | null
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_updates_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_updates_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "form_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      fixture_odds: {
        Row: {
          away_goals: number | null
          fixture_id: string
          home_goals: number | null
          market_at: string | null
          market_covers: string[] | null
          market_grid: number[] | null
          market_prices: Json | null
          own_at: string | null
          own_grid: number[] | null
          own_prices: Json | null
          sample: number | null
          teams: string | null
          version: string | null
        }
        ComputedFields: never
        Insert: {
          away_goals?: number | null
          fixture_id: string
          home_goals?: number | null
          market_at?: string | null
          market_covers?: string[] | null
          market_grid?: number[] | null
          market_prices?: Json | null
          own_at?: string | null
          own_grid?: number[] | null
          own_prices?: Json | null
          sample?: number | null
          teams?: string | null
          version?: string | null
        }
        Update: {
          away_goals?: number | null
          fixture_id?: string
          home_goals?: number | null
          market_at?: string | null
          market_covers?: string[] | null
          market_grid?: number[] | null
          market_prices?: Json | null
          own_at?: string | null
          own_grid?: number[] | null
          own_prices?: Json | null
          sample?: number | null
          teams?: string | null
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fixture_odds_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: true
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      fixtures: {
        Row: {
          away: string
          away_score: number | null
          competition: string
          home: string
          home_score: number | null
          id: string
          kickoff_at: string
          pick_points: number
          provider: string
          provider_ref: string
          sport: string
          status: string
          status_reason: string | null
          status_sources: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          away: string
          away_score?: number | null
          competition: string
          home: string
          home_score?: number | null
          id?: string
          kickoff_at: string
          pick_points?: number
          provider: string
          provider_ref: string
          sport: string
          status?: string
          status_reason?: string | null
          status_sources?: string[] | null
          updated_at?: string
        }
        Update: {
          away?: string
          away_score?: number | null
          competition?: string
          home?: string
          home_score?: number | null
          id?: string
          kickoff_at?: string
          pick_points?: number
          provider?: string
          provider_ref?: string
          sport?: string
          status?: string
          status_reason?: string | null
          status_sources?: string[] | null
          updated_at?: string
        }
        Relationships: []
      }
      fixtures_removed_archive: {
        Row: {
          archive_reason: string
          archived_at: string
          away: string
          away_score: number | null
          competition: string
          home: string
          home_score: number | null
          id: string
          kickoff_at: string
          pick_points: number
          provider: string
          provider_ref: string
          sport: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_reason: string
          archived_at?: string
          away: string
          away_score?: number | null
          competition: string
          home: string
          home_score?: number | null
          id: string
          kickoff_at: string
          pick_points: number
          provider: string
          provider_ref: string
          sport: string
          status: string
          updated_at: string
        }
        Update: {
          archive_reason?: string
          archived_at?: string
          away?: string
          away_score?: number | null
          competition?: string
          home?: string
          home_score?: number | null
          id?: string
          kickoff_at?: string
          pick_points?: number
          provider?: string
          provider_ref?: string
          sport?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      form_submissions: {
        Row: {
          assigned_to: string | null
          created_at: string
          email: string | null
          emailed: boolean
          form: string
          id: string
          message: string | null
          meta: NonNullable<Json>
          name: string | null
          priority: string
          resolution_note: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          email?: string | null
          emailed?: boolean
          form: string
          id?: string
          message?: string | null
          meta?: NonNullable<Json>
          name?: string | null
          priority?: string
          resolution_note?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          email?: string | null
          emailed?: boolean
          form?: string
          id?: string
          message?: string | null
          meta?: NonNullable<Json>
          name?: string | null
          priority?: string
          resolution_note?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "form_submissions_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_submissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_campaign_sends: {
        Row: {
          campaign: string
          email: string
          sent_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          campaign: string
          email: string
          sent_at?: string
          status?: string
        }
        Update: {
          campaign?: string
          email?: string
          sent_at?: string
          status?: string
        }
        Relationships: []
      }
      founding_hq_activities: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          lead_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          lead_id: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          lead_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "founding_hq_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "founding_hq_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_hq_leads: {
        Row: {
          ambassador_stage: string
          country: string
          created_at: string
          created_by: string | null
          display_name: string
          follow_up_on: string | null
          follower_count: number | null
          id: string
          is_ambassador: boolean
          last_contacted_on: string | null
          notes: string | null
          profile_url: string | null
          registered: boolean
          segment: string
          source: string
          stage: string
          updated_at: string
          x_handle: string | null
        }
        ComputedFields: never
        Insert: {
          ambassador_stage?: string
          country?: string
          created_at?: string
          created_by?: string | null
          display_name: string
          follow_up_on?: string | null
          follower_count?: number | null
          id?: string
          is_ambassador?: boolean
          last_contacted_on?: string | null
          notes?: string | null
          profile_url?: string | null
          registered?: boolean
          segment?: string
          source?: string
          stage?: string
          updated_at?: string
          x_handle?: string | null
        }
        Update: {
          ambassador_stage?: string
          country?: string
          created_at?: string
          created_by?: string | null
          display_name?: string
          follow_up_on?: string | null
          follower_count?: number | null
          id?: string
          is_ambassador?: boolean
          last_contacted_on?: string | null
          notes?: string | null
          profile_url?: string | null
          registered?: boolean
          segment?: string
          source?: string
          stage?: string
          updated_at?: string
          x_handle?: string | null
        }
        Relationships: []
      }
      founding_welcome_sends: {
        Row: {
          email: string
          sent_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          email: string
          sent_at?: string
          status?: string
        }
        Update: {
          email?: string
          sent_at?: string
          status?: string
        }
        Relationships: []
      }
      giveaway_draws: {
        Row: {
          chosen_at: string | null
          drawn_at: string
          entries_total: number
          giveaway_id: string
          id: string
          note: string | null
          snapshot: NonNullable<Json>
          voucher_choice: string | null
          voucher_code: string | null
          voucher_sent_at: string | null
          voucher_sent_by: string | null
          winner_user_id: string | null
          witness: string
        }
        ComputedFields: never
        Insert: {
          chosen_at?: string | null
          drawn_at?: string
          entries_total: number
          giveaway_id: string
          id?: string
          note?: string | null
          snapshot: NonNullable<Json>
          voucher_choice?: string | null
          voucher_code?: string | null
          voucher_sent_at?: string | null
          voucher_sent_by?: string | null
          winner_user_id?: string | null
          witness: string
        }
        Update: {
          chosen_at?: string | null
          drawn_at?: string
          entries_total?: number
          giveaway_id?: string
          id?: string
          note?: string | null
          snapshot?: NonNullable<Json>
          voucher_choice?: string | null
          voucher_code?: string | null
          voucher_sent_at?: string | null
          voucher_sent_by?: string | null
          winner_user_id?: string | null
          witness?: string
        }
        Relationships: [
          {
            foreignKeyName: "giveaway_draws_giveaway_id_fkey"
            columns: ["giveaway_id"]
            isOneToOne: true
            referencedRelation: "giveaways"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "giveaway_draws_voucher_sent_by_fkey"
            columns: ["voucher_sent_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "giveaway_draws_winner_user_id_fkey"
            columns: ["winner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      giveaway_exclusions: {
        Row: {
          created_at: string
          giveaway_id: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          giveaway_id: string
          reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          giveaway_id?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "giveaway_exclusions_giveaway_id_fkey"
            columns: ["giveaway_id"]
            isOneToOne: false
            referencedRelation: "giveaways"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "giveaway_exclusions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      giveaway_referral_entries: {
        Row: {
          created_at: string
          note: string | null
          platform: string
          proof: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note?: string | null
          platform: string
          proof: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          note?: string | null
          platform?: string
          proof?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "giveaway_referral_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      giveaways: {
        Row: {
          created_at: string
          id: string
          legal_item_id: string | null
          min_picks: number
          month_start: string
          note: string | null
          prize_label: string
          prize_options: string[]
          prize_value_cap_rand: number
          require_verified: boolean
          status: string
          tier2_members: number
          tier3_members: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          legal_item_id?: string | null
          min_picks?: number
          month_start: string
          note?: string | null
          prize_label?: string
          prize_options?: string[]
          prize_value_cap_rand?: number
          require_verified?: boolean
          status?: string
          tier2_members?: number
          tier3_members?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          legal_item_id?: string | null
          min_picks?: number
          month_start?: string
          note?: string | null
          prize_label?: string
          prize_options?: string[]
          prize_value_cap_rand?: number
          require_verified?: boolean
          status?: string
          tier2_members?: number
          tier3_members?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "giveaways_legal_item_id_fkey"
            columns: ["legal_item_id"]
            isOneToOne: false
            referencedRelation: "legal_review_items"
            referencedColumns: ["id"]
          },
        ]
      }
      growth_milestones: {
        Row: {
          created_at: string
          current_value: number | null
          due_date: string | null
          id: string
          metric: string | null
          note: string | null
          phase: string
          sort_order: number
          source: string
          status: string
          target: number | null
          title: string
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_value?: number | null
          due_date?: string | null
          id?: string
          metric?: string | null
          note?: string | null
          phase: string
          sort_order?: number
          source?: string
          status?: string
          target?: number | null
          title: string
          unit?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_value?: number | null
          due_date?: string | null
          id?: string
          metric?: string | null
          note?: string | null
          phase?: string
          sort_order?: number
          source?: string
          status?: string
          target?: number | null
          title?: string
          unit?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      hidden_predictions: {
        Row: {
          admin_id: string
          created_at: string
          prediction_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          prediction_id: string
          reason: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          prediction_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "hidden_predictions_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hidden_predictions_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: true
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
        ]
      }
      identity_verifications: {
        Row: {
          document_path: string | null
          method: string
          over_18: boolean | null
          reject_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          document_path?: string | null
          method?: string
          over_18?: boolean | null
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
          user_id: string
        }
        Update: {
          document_path?: string | null
          method?: string
          over_18?: boolean | null
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
          user_id?: string
        }
        Relationships: []
      }
      internal_guides: {
        Row: {
          body: string
          created_at: string
          dated: string
          file_path: string | null
          filed_at: string | null
          id: string
          slug: string
          summary: string
          title: string
          version: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          dated: string
          file_path?: string | null
          filed_at?: string | null
          id?: string
          slug: string
          summary: string
          title: string
          version: string
        }
        Update: {
          body?: string
          created_at?: string
          dated?: string
          file_path?: string | null
          filed_at?: string | null
          id?: string
          slug?: string
          summary?: string
          title?: string
          version?: string
        }
        Relationships: []
      }
      launch_email_sends: {
        Row: {
          detail: string | null
          email: string
          sent_at: string
          status: string
          wave: number
        }
        ComputedFields: never
        Insert: {
          detail?: string | null
          email: string
          sent_at?: string
          status?: string
          wave: number
        }
        Update: {
          detail?: string | null
          email?: string
          sent_at?: string
          status?: string
          wave?: number
        }
        Relationships: []
      }
      league_bonus_runs: {
        Row: {
          awarded_at: string
          boost: number
          league_id: string
          qualified: boolean
          ranked_members: number
          week_start: string
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string
          boost: number
          league_id: string
          qualified: boolean
          ranked_members: number
          week_start: string
        }
        Update: {
          awarded_at?: string
          boost?: number
          league_id?: string
          qualified?: boolean
          ranked_members?: number
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_bonus_runs_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_invitations: {
        Row: {
          created_at: string
          id: string
          invitee_id: string
          inviter_id: string
          league_id: string
          responded_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invitee_id: string
          inviter_id: string
          league_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          league_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_invitations_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_invitations_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_invitations_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_join_events: {
        Row: {
          id: string
          invite_code: string | null
          inviter_id: string | null
          joined_at: string
          league_id: string
          referrer_id: string | null
          user_id: string
          utm: Json | null
          via: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          invite_code?: string | null
          inviter_id?: string | null
          joined_at?: string
          league_id: string
          referrer_id?: string | null
          user_id: string
          utm?: Json | null
          via?: string
        }
        Update: {
          id?: string
          invite_code?: string | null
          inviter_id?: string | null
          joined_at?: string
          league_id?: string
          referrer_id?: string | null
          user_id?: string
          utm?: Json | null
          via?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_join_events_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_join_events_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_join_events_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_join_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      league_logos: {
        Row: {
          checked_at: string
          competition_key: string
          competition_name: string
          created_at: string
          logo_url: string
          method: string
          source_image: string | null
          source_page: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          competition_key: string
          competition_name: string
          created_at?: string
          logo_url: string
          method: string
          source_image?: string | null
          source_page?: string | null
          updated_at?: string
        }
        Update: {
          checked_at?: string
          competition_key?: string
          competition_name?: string
          created_at?: string
          logo_url?: string
          method?: string
          source_image?: string | null
          source_page?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      league_members: {
        Row: {
          joined_at: string
          league_id: string
          left_at: string | null
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          league_id: string
          left_at?: string | null
          role?: string
          user_id: string
        }
        Update: {
          joined_at?: string
          league_id?: string
          left_at?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_members_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      league_score_picks: {
        Row: {
          away_goals: number
          created_at: string
          fixture_id: string
          home_goals: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          away_goals: number
          created_at?: string
          fixture_id: string
          home_goals: number
          updated_at?: string
          user_id: string
        }
        Update: {
          away_goals?: number
          created_at?: string
          fixture_id?: string
          home_goals?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_score_picks_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_score_picks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      league_standings: {
        Row: {
          competition: string
          competition_key: string
          drawn: number
          goal_diff: number | null
          goals_against: number
          goals_for: number
          group_name: string
          lost: number
          played: number
          points: number
          position: number
          season: string
          source_domain: string | null
          source_url: string | null
          synced_at: string
          team: string
          updated_at: string
          won: number
        }
        ComputedFields: never
        Insert: {
          competition: string
          competition_key: string
          drawn: number
          goal_diff?: never
          goals_against: number
          goals_for: number
          group_name?: string
          lost: number
          played: number
          points: number
          position: number
          season: string
          source_domain?: string | null
          source_url?: string | null
          synced_at?: string
          team: string
          updated_at?: string
          won: number
        }
        Update: {
          competition?: string
          competition_key?: string
          drawn?: number
          goal_diff?: never
          goals_against?: number
          goals_for?: number
          group_name?: string
          lost?: number
          played?: number
          points?: number
          position?: number
          season?: string
          source_domain?: string | null
          source_url?: string | null
          synced_at?: string
          team?: string
          updated_at?: string
          won?: number
        }
        Relationships: []
      }
      leagues: {
        Row: {
          archived_at: string | null
          competitions: string[] | null
          created_at: string
          deleted_at: string | null
          ends_at: string | null
          expected_members: number | null
          id: string
          invite_code: string
          max_members: number
          moved_at: string | null
          name: string
          origin: string
          owner_id: string
          public_key: string | null
          scoring_mode: string
          season_key: string
          slug: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          competitions?: string[] | null
          created_at?: string
          deleted_at?: string | null
          ends_at?: string | null
          expected_members?: number | null
          id?: string
          invite_code: string
          max_members?: number
          moved_at?: string | null
          name: string
          origin?: string
          owner_id: string
          public_key?: string | null
          scoring_mode?: string
          season_key?: string
          slug: string
          starts_at?: string
        }
        Update: {
          archived_at?: string | null
          competitions?: string[] | null
          created_at?: string
          deleted_at?: string | null
          ends_at?: string | null
          expected_members?: number | null
          id?: string
          invite_code?: string
          max_members?: number
          moved_at?: string | null
          name?: string
          origin?: string
          owner_id?: string
          public_key?: string | null
          scoring_mode?: string
          season_key?: string
          slug?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leagues_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_review_items: {
        Row: {
          area: string
          counsel_notes: string | null
          created_at: string
          detail: string | null
          due_date: string | null
          id: string
          priority: string
          resolved_at: string | null
          sort_order: number
          source_ref: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area?: string
          counsel_notes?: string | null
          created_at?: string
          detail?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          resolved_at?: string | null
          sort_order?: number
          source_ref?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          area?: string
          counsel_notes?: string | null
          created_at?: string
          detail?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          resolved_at?: string | null
          sort_order?: number
          source_ref?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      live_score_alert_state: {
        Row: {
          away_score: number
          fixture_id: string
          home_score: number
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          away_score: number
          fixture_id: string
          home_score: number
          state: string
          updated_at?: string
        }
        Update: {
          away_score?: number
          fixture_id?: string
          home_score?: number
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_score_alert_state_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: true
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      live_score_feed_health: {
        Row: {
          calls_date: string | null
          calls_today: number
          calls_total: number
          last_attempt_at: string | null
          last_calls: number
          last_error: string | null
          last_ok_at: string | null
          last_polled_fixtures: number
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calls_date?: string | null
          calls_today?: number
          calls_total?: number
          last_attempt_at?: string | null
          last_calls?: number
          last_error?: string | null
          last_ok_at?: string | null
          last_polled_fixtures?: number
          source: string
          updated_at?: string
        }
        Update: {
          calls_date?: string | null
          calls_today?: number
          calls_total?: number
          last_attempt_at?: string | null
          last_calls?: number
          last_error?: string | null
          last_ok_at?: string | null
          last_polled_fixtures?: number
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      live_score_goals: {
        Row: {
          away_score: number
          created_at: string
          fixture_id: string
          home_score: number
          id: string
          minute: string | null
          side: string
        }
        ComputedFields: never
        Insert: {
          away_score: number
          created_at?: string
          fixture_id: string
          home_score: number
          id?: string
          minute?: string | null
          side: string
        }
        Update: {
          away_score?: number
          created_at?: string
          fixture_id?: string
          home_score?: number
          id?: string
          minute?: string | null
          side?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_score_goals_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      live_score_settings: {
        Row: {
          alerts_enabled: boolean
          apisports_display_enabled: boolean
          enabled: boolean
          id: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          alerts_enabled?: boolean
          apisports_display_enabled?: boolean
          enabled?: boolean
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          alerts_enabled?: boolean
          apisports_display_enabled?: boolean
          enabled?: boolean
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      live_scores: {
        Row: {
          away_score: number
          fetched_at: string
          fixture_id: string
          home_score: number
          minute: string | null
          source: string
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          away_score: number
          fetched_at?: string
          fixture_id: string
          home_score: number
          minute?: string | null
          source: string
          state: string
          updated_at?: string
        }
        Update: {
          away_score?: number
          fetched_at?: string
          fixture_id?: string
          home_score?: number
          minute?: string | null
          source?: string
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_scores_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: true
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      market_alert_settings: {
        Row: {
          enabled: boolean
          enabled_at: string
          points: number
          scope: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          enabled_at?: string
          points?: number
          scope?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          enabled?: boolean
          enabled_at?: string
          points?: number
          scope?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_alert_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      market_alerts_sent: {
        Row: {
          fixture_id: string
          now: number
          selection: string
          sent_at: string
          user_id: string
          was: number
        }
        ComputedFields: never
        Insert: {
          fixture_id: string
          now: number
          selection: string
          sent_at?: string
          user_id: string
          was: number
        }
        Update: {
          fixture_id?: string
          now?: number
          selection?: string
          sent_at?: string
          user_id?: string
          was?: number
        }
        Relationships: [
          {
            foreignKeyName: "market_alerts_sent_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_alerts_sent_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      market_calls: {
        Row: {
          close_chance: number
          fixture_id: string
          kickoff_at: string
          locked_at: string
          month: string
          pick_chance: number
          points: number | null
          prediction_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          close_chance: number
          fixture_id: string
          kickoff_at: string
          locked_at: string
          month: string
          pick_chance: number
          points?: never
          prediction_id: string
          user_id: string
        }
        Update: {
          close_chance?: number
          fixture_id?: string
          kickoff_at?: string
          locked_at?: string
          month?: string
          pick_chance?: number
          points?: never
          prediction_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_calls_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_calls_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: true
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_calls_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      market_odds: {
        Row: {
          captured_at: string
          fixture_id: string
          id: number
          market: string
          price: number
          selection: string
          source_domain: string
          source_url: string | null
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          fixture_id: string
          id?: number
          market: string
          price: number
          selection: string
          source_domain: string
          source_url?: string | null
        }
        Update: {
          captured_at?: string
          fixture_id?: string
          id?: number
          market?: string
          price?: number
          selection?: string
          source_domain?: string
          source_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "market_odds_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      market_price_points: {
        Row: {
          at: string
          away: number
          draw: number
          fixture_id: string
          home: number
        }
        ComputedFields: never
        Insert: {
          at?: string
          away: number
          draw: number
          fixture_id: string
          home: number
        }
        Update: {
          at?: string
          away?: number
          draw?: number
          fixture_id?: string
          home?: number
        }
        Relationships: [
          {
            foreignKeyName: "market_price_points_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      market_weeks: {
        Row: {
          article_id: string | null
          created_at: string
          data: Json
          week_start: string
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          created_at?: string
          data: Json
          week_start: string
        }
        Update: {
          article_id?: string | null
          created_at?: string
          data?: Json
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_weeks_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "newsroom_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_ambassador_activity: {
        Row: {
          activity_date: string
          activity_type: string
          ambassador_id: string
          created_at: string
          created_by: string | null
          description: string
          evidence_url: string | null
          id: string
          platform: string
          verified: boolean
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          activity_date?: string
          activity_type: string
          ambassador_id: string
          created_at?: string
          created_by?: string | null
          description: string
          evidence_url?: string | null
          id?: string
          platform?: string
          verified?: boolean
          verified_by?: string | null
        }
        Update: {
          activity_date?: string
          activity_type?: string
          ambassador_id?: string
          created_at?: string
          created_by?: string | null
          description?: string
          evidence_url?: string | null
          id?: string
          platform?: string
          verified?: boolean
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_ambassador_activity_ambassador_id_fkey"
            columns: ["ambassador_id"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_ambassador_commissions: {
        Row: {
          ambassador_id: string
          approved_at: string | null
          commission_amount: number
          commission_rate: number
          commission_type: string
          created_at: string
          created_by: string | null
          currency: string
          flag_reason: string | null
          flagged: boolean
          id: string
          notes: string
          paid_at: string | null
          payout_reference: string | null
          period_end: string
          period_start: string
          qualifying_revenue: number
          referred_user_id: string | null
          source: string
          status: string
          status_reason: string | null
          transaction_id: string | null
          transaction_reference: string | null
        }
        ComputedFields: never
        Insert: {
          ambassador_id: string
          approved_at?: string | null
          commission_amount: number
          commission_rate: number
          commission_type: string
          created_at?: string
          created_by?: string | null
          currency?: string
          flag_reason?: string | null
          flagged?: boolean
          id?: string
          notes?: string
          paid_at?: string | null
          payout_reference?: string | null
          period_end: string
          period_start: string
          qualifying_revenue: number
          referred_user_id?: string | null
          source?: string
          status?: string
          status_reason?: string | null
          transaction_id?: string | null
          transaction_reference?: string | null
        }
        Update: {
          ambassador_id?: string
          approved_at?: string | null
          commission_amount?: number
          commission_rate?: number
          commission_type?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          flag_reason?: string | null
          flagged?: boolean
          id?: string
          notes?: string
          paid_at?: string | null
          payout_reference?: string | null
          period_end?: string
          period_start?: string
          qualifying_revenue?: number
          referred_user_id?: string | null
          source?: string
          status?: string
          status_reason?: string | null
          transaction_id?: string | null
          transaction_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_ambassador_commissions_ambassador_id_fkey"
            columns: ["ambassador_id"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_ambassador_commissions_referred_user_id_fkey"
            columns: ["referred_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_ambassadors: {
        Row: {
          activated_at: string | null
          agreement_status: string
          created_at: string
          created_by: string | null
          discount_active: boolean
          discount_code: string | null
          discount_expires_at: string | null
          discount_max_redemptions: number
          discount_redemptions: number
          email: string | null
          full_name: string
          goals: NonNullable<Json>
          id: string
          is_demo: boolean
          notes: string
          onboarding_completed_at: string | null
          paused_from: string | null
          payg_commission: number
          payout_threshold_zar: number
          recruited_by: string | null
          recurring_pro_commission: number
          referral_code: string | null
          source: string
          status: string
          status_reason: string | null
          trial_ends_at: string | null
          trial_started_at: string | null
          under_review: boolean
          updated_at: string
          updated_by: string | null
          user_id: string | null
          x_handle: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          agreement_status?: string
          created_at?: string
          created_by?: string | null
          discount_active?: boolean
          discount_code?: string | null
          discount_expires_at?: string | null
          discount_max_redemptions?: number
          discount_redemptions?: number
          email?: string | null
          full_name: string
          goals?: NonNullable<Json>
          id?: string
          is_demo?: boolean
          notes?: string
          onboarding_completed_at?: string | null
          paused_from?: string | null
          payg_commission?: number
          payout_threshold_zar?: number
          recruited_by?: string | null
          recurring_pro_commission?: number
          referral_code?: string | null
          source?: string
          status?: string
          status_reason?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          under_review?: boolean
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
          x_handle?: string | null
        }
        Update: {
          activated_at?: string | null
          agreement_status?: string
          created_at?: string
          created_by?: string | null
          discount_active?: boolean
          discount_code?: string | null
          discount_expires_at?: string | null
          discount_max_redemptions?: number
          discount_redemptions?: number
          email?: string | null
          full_name?: string
          goals?: NonNullable<Json>
          id?: string
          is_demo?: boolean
          notes?: string
          onboarding_completed_at?: string | null
          paused_from?: string | null
          payg_commission?: number
          payout_threshold_zar?: number
          recruited_by?: string | null
          recurring_pro_commission?: number
          referral_code?: string | null
          source?: string
          status?: string
          status_reason?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          under_review?: boolean
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
          x_handle?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_ambassadors_recruited_by_fkey"
            columns: ["recruited_by"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_assets: {
        Row: {
          ambassador_visible: boolean
          asset_type: string
          attribution: string
          campaign_id: string | null
          channel: string
          created_at: string
          external_url: string | null
          file_size: number | null
          id: string
          mime_type: string | null
          name: string
          storage_path: string | null
          tags: string[]
          uploaded_by: string | null
          usage_instructions: string
        }
        ComputedFields: never
        Insert: {
          ambassador_visible?: boolean
          asset_type?: string
          attribution?: string
          campaign_id?: string | null
          channel?: string
          created_at?: string
          external_url?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          name: string
          storage_path?: string | null
          tags?: string[]
          uploaded_by?: string | null
          usage_instructions?: string
        }
        Update: {
          ambassador_visible?: boolean
          asset_type?: string
          attribution?: string
          campaign_id?: string | null
          channel?: string
          created_at?: string
          external_url?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          name?: string
          storage_path?: string | null
          tags?: string[]
          uploaded_by?: string | null
          usage_instructions?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_assets_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_campaign_metrics: {
        Row: {
          activated: number
          activated_lite: number
          campaign_id: string
          clicks: number
          created_at: string
          created_by: string | null
          currency: string
          id: string
          impressions: number
          landing_page_views: number
          marketing_optins: number
          metric_date: string
          notes: string
          paid_conversions: number
          push_optins: number
          reach: number
          registrations: number
          revenue_zar: number
          signups_completed: number
          signups_started: number
          source: string
          spend_amount: number
          w1_retained: number
          w4_retained: number
        }
        ComputedFields: never
        Insert: {
          activated?: number
          activated_lite?: number
          campaign_id: string
          clicks?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          impressions?: number
          landing_page_views?: number
          marketing_optins?: number
          metric_date?: string
          notes?: string
          paid_conversions?: number
          push_optins?: number
          reach?: number
          registrations?: number
          revenue_zar?: number
          signups_completed?: number
          signups_started?: number
          source?: string
          spend_amount?: number
          w1_retained?: number
          w4_retained?: number
        }
        Update: {
          activated?: number
          activated_lite?: number
          campaign_id?: string
          clicks?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          impressions?: number
          landing_page_views?: number
          marketing_optins?: number
          metric_date?: string
          notes?: string
          paid_conversions?: number
          push_optins?: number
          reach?: number
          registrations?: number
          revenue_zar?: number
          signups_completed?: number
          signups_started?: number
          source?: string
          spend_amount?: number
          w1_retained?: number
          w4_retained?: number
        }
        Relationships: [
          {
            foreignKeyName: "marketing_campaign_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_campaigns: {
        Row: {
          budget_amount: number | null
          budget_cap_r: number | null
          budget_currency: string
          campaign_type: string
          channel: string
          code: string | null
          commercial_value_zar: number | null
          created_at: string
          created_by: string | null
          destination_url: string | null
          ends_at: string | null
          gate_target: string
          hypothesis: string
          id: string
          moment_id: string | null
          moment_label: string | null
          name: string
          notes: string
          objective: string
          objective_kind: string | null
          owner_id: string | null
          partner_id: string | null
          primary_kpi: string
          renewal_reminder_date: string | null
          starts_at: string | null
          status: string
          updated_at: string
          updated_by: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          value_status: string
        }
        ComputedFields: never
        Insert: {
          budget_amount?: number | null
          budget_cap_r?: number | null
          budget_currency?: string
          campaign_type?: string
          channel: string
          code?: string | null
          commercial_value_zar?: number | null
          created_at?: string
          created_by?: string | null
          destination_url?: string | null
          ends_at?: string | null
          gate_target?: string
          hypothesis?: string
          id?: string
          moment_id?: string | null
          moment_label?: string | null
          name: string
          notes?: string
          objective?: string
          objective_kind?: string | null
          owner_id?: string | null
          partner_id?: string | null
          primary_kpi?: string
          renewal_reminder_date?: string | null
          starts_at?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          value_status?: string
        }
        Update: {
          budget_amount?: number | null
          budget_cap_r?: number | null
          budget_currency?: string
          campaign_type?: string
          channel?: string
          code?: string | null
          commercial_value_zar?: number | null
          created_at?: string
          created_by?: string | null
          destination_url?: string | null
          ends_at?: string | null
          gate_target?: string
          hypothesis?: string
          id?: string
          moment_id?: string | null
          moment_label?: string | null
          name?: string
          notes?: string
          objective?: string
          objective_kind?: string | null
          owner_id?: string | null
          partner_id?: string | null
          primary_kpi?: string
          renewal_reminder_date?: string | null
          starts_at?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          value_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_campaigns_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "marketing_moments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_campaigns_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_campaigns_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_email_campaigns: {
        Row: {
          audience: string
          automation_key: string | null
          brevo_campaign_id: string | null
          click_count: number
          content: string
          created_at: string
          created_by: string | null
          cta_label: string | null
          cta_url: string | null
          heading: string | null
          id: string
          kind: string
          match_fixture_id: string | null
          name: string
          notes: string
          open_count: number
          preview_text: string
          provider: string
          scheduled_at: string | null
          send_by: string | null
          sent_count: number
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          automation_key?: string | null
          brevo_campaign_id?: string | null
          click_count?: number
          content?: string
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          heading?: string | null
          id?: string
          kind?: string
          match_fixture_id?: string | null
          name: string
          notes?: string
          open_count?: number
          preview_text?: string
          provider?: string
          scheduled_at?: string | null
          send_by?: string | null
          sent_count?: number
          status?: string
          subject?: string
          updated_at?: string
        }
        Update: {
          audience?: string
          automation_key?: string | null
          brevo_campaign_id?: string | null
          click_count?: number
          content?: string
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          heading?: string | null
          id?: string
          kind?: string
          match_fixture_id?: string | null
          name?: string
          notes?: string
          open_count?: number
          preview_text?: string
          provider?: string
          scheduled_at?: string | null
          send_by?: string | null
          sent_count?: number
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_email_campaigns_match_fixture_id_fkey"
            columns: ["match_fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_integrations: {
        Row: {
          account_label: string | null
          id: string
          last_checked_at: string | null
          metadata: NonNullable<Json>
          notes: string
          provider: string
          purpose: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          account_label?: string | null
          id?: string
          last_checked_at?: string | null
          metadata?: NonNullable<Json>
          notes?: string
          provider: string
          purpose: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          account_label?: string | null
          id?: string
          last_checked_at?: string | null
          metadata?: NonNullable<Json>
          notes?: string
          provider?: string
          purpose?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      marketing_keyword_research: {
        Row: {
          created_by: string | null
          difficulty: string | null
          id: string
          intent: string
          keyword: string
          notes: string
          priority: string
          researched_at: string
          search_volume: string | null
          status: string
          target_url: string | null
          topic_cluster: string
        }
        ComputedFields: never
        Insert: {
          created_by?: string | null
          difficulty?: string | null
          id?: string
          intent?: string
          keyword: string
          notes?: string
          priority?: string
          researched_at?: string
          search_volume?: string | null
          status?: string
          target_url?: string | null
          topic_cluster?: string
        }
        Update: {
          created_by?: string | null
          difficulty?: string | null
          id?: string
          intent?: string
          keyword?: string
          notes?: string
          priority?: string
          researched_at?: string
          search_volume?: string | null
          status?: string
          target_url?: string | null
          topic_cluster?: string
        }
        Relationships: []
      }
      marketing_lighthouse_reports: {
        Row: {
          accessibility_score: number | null
          best_practices_score: number | null
          created_at: string
          id: string
          notes: string
          page_url: string
          performance_score: number | null
          report_month: string
          report_url: string | null
          seo_score: number | null
        }
        ComputedFields: never
        Insert: {
          accessibility_score?: number | null
          best_practices_score?: number | null
          created_at?: string
          id?: string
          notes?: string
          page_url: string
          performance_score?: number | null
          report_month: string
          report_url?: string | null
          seo_score?: number | null
        }
        Update: {
          accessibility_score?: number | null
          best_practices_score?: number | null
          created_at?: string
          id?: string
          notes?: string
          page_url?: string
          performance_score?: number | null
          report_month?: string
          report_url?: string | null
          seo_score?: number | null
        }
        Relationships: []
      }
      marketing_links: {
        Row: {
          active: boolean
          ambassador_id: string | null
          campaign: string | null
          campaign_id: string | null
          channel: string | null
          clicks: number
          content: string | null
          conversions: number
          created_at: string
          created_by: string | null
          destination_kind: string | null
          destination_url: string
          id: string
          label: string
          link_type: string
          medium: string | null
          notes: string
          revenue_zar: number
          short_code: string | null
          source: string | null
          term: string | null
          tracking_url: string | null
          whatsapp_message: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          ambassador_id?: string | null
          campaign?: string | null
          campaign_id?: string | null
          channel?: string | null
          clicks?: number
          content?: string | null
          conversions?: number
          created_at?: string
          created_by?: string | null
          destination_kind?: string | null
          destination_url: string
          id?: string
          label: string
          link_type?: string
          medium?: string | null
          notes?: string
          revenue_zar?: number
          short_code?: string | null
          source?: string | null
          term?: string | null
          tracking_url?: string | null
          whatsapp_message?: string
        }
        Update: {
          active?: boolean
          ambassador_id?: string | null
          campaign?: string | null
          campaign_id?: string | null
          channel?: string | null
          clicks?: number
          content?: string | null
          conversions?: number
          created_at?: string
          created_by?: string | null
          destination_kind?: string | null
          destination_url?: string
          id?: string
          label?: string
          link_type?: string
          medium?: string | null
          notes?: string
          revenue_zar?: number
          short_code?: string | null
          source?: string | null
          term?: string | null
          tracking_url?: string | null
          whatsapp_message?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_links_ambassador_id_fkey"
            columns: ["ambassador_id"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_links_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_moments: {
        Row: {
          concept: string
          created_at: string
          go_live_by: string
          id: string
          lead_days: number
          mechanic: string
          slug: string
          source: string
          title: string
          window_end: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          concept?: string
          created_at?: string
          go_live_by: string
          id?: string
          lead_days?: number
          mechanic?: string
          slug: string
          source?: string
          title: string
          window_end: string
          window_start: string
        }
        Update: {
          concept?: string
          created_at?: string
          go_live_by?: string
          id?: string
          lead_days?: number
          mechanic?: string
          slug?: string
          source?: string
          title?: string
          window_end?: string
          window_start?: string
        }
        Relationships: []
      }
      marketing_spend_entries: {
        Row: {
          amount_r: number
          campaign_id: string
          channel: string
          created_at: string
          created_by: string | null
          id: string
          notes: string
          paid_status: string
          receipt_ref: string
          spend_date: string
          spend_type: string
        }
        ComputedFields: never
        Insert: {
          amount_r: number
          campaign_id: string
          channel: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string
          paid_status?: string
          receipt_ref?: string
          spend_date?: string
          spend_type: string
        }
        Update: {
          amount_r?: number
          campaign_id?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string
          paid_status?: string
          receipt_ref?: string
          spend_date?: string
          spend_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_spend_entries_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_work_items: {
        Row: {
          category: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          details: string
          due_date: string | null
          id: string
          priority: string
          status: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          details?: string
          due_date?: string | null
          id?: string
          priority?: string
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          details?: string
          due_date?: string | null
          id?: string
          priority?: string
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      member_badges: {
        Row: {
          awarded_at: string
          awarded_by: string | null
          badge_key: string
          detail: NonNullable<Json>
          id: string
          league_id: string | null
          period_key: string
          rank: number | null
          revoke_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string
          awarded_by?: string | null
          badge_key: string
          detail?: NonNullable<Json>
          id?: string
          league_id?: string | null
          period_key: string
          rank?: number | null
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          source?: string
          user_id: string
        }
        Update: {
          awarded_at?: string
          awarded_by?: string | null
          badge_key?: string
          detail?: NonNullable<Json>
          id?: string
          league_id?: string | null
          period_key?: string
          rank?: number | null
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_badges_awarded_by_fkey"
            columns: ["awarded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_badges_badge_key_fkey"
            columns: ["badge_key"]
            isOneToOne: false
            referencedRelation: "community_badges"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "member_badges_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_badges_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_details: {
        Row: {
          date_of_birth: string | null
          first_name: string | null
          last_name: string | null
          phone: string | null
          province: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          date_of_birth?: string | null
          first_name?: string | null
          last_name?: string | null
          phone?: string | null
          province?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          date_of_birth?: string | null
          first_name?: string | null
          last_name?: string | null
          phone?: string | null
          province?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_details_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_follow_settings: {
        Row: {
          require_approval: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          require_approval?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          require_approval?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_follow_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followee_id: string
          follower_id: string
          status?: string
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_follows_followee_id_fkey"
            columns: ["followee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_preferences: {
        Row: {
          competitions: string[]
          preferred_bookmaker: string | null
          sports: string[]
          teams: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          competitions?: string[]
          preferred_bookmaker?: string | null
          sports?: string[]
          teams?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          competitions?: string[]
          preferred_bookmaker?: string | null
          sports?: string[]
          teams?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mobile_app_plan_items: {
        Row: {
          created_at: string
          decision: string | null
          detail: string | null
          due_on: string | null
          id: string
          kind: string
          notes: string | null
          owner: string
          platform: string
          sort: number
          status: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision?: string | null
          detail?: string | null
          due_on?: string | null
          id?: string
          kind: string
          notes?: string | null
          owner?: string
          platform?: string
          sort?: number
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          decision?: string | null
          detail?: string | null
          due_on?: string | null
          id?: string
          kind?: string
          notes?: string | null
          owner?: string
          platform?: string
          sort?: number
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mobile_app_plan_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      newsroom_articles: {
        Row: {
          ai_model: string | null
          author_name: string
          body: string
          category: string
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          excerpt: string
          generation_job_id: string | null
          id: string
          image_attribution: string | null
          og_image_url: string | null
          origin: string
          pinned_at: string | null
          published_at: string | null
          quality_issues: NonNullable<Json>
          quality_score: number | null
          reading_minutes: number | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          status: string
          tags: string[]
          title: string
          updated_at: string
          video_poster_url: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          ai_model?: string | null
          author_name?: string
          body?: string
          category: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          excerpt: string
          generation_job_id?: string | null
          id?: string
          image_attribution?: string | null
          og_image_url?: string | null
          origin?: string
          pinned_at?: string | null
          published_at?: string | null
          quality_issues?: NonNullable<Json>
          quality_score?: number | null
          reading_minutes?: number | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          status?: string
          tags?: string[]
          title: string
          updated_at?: string
          video_poster_url?: string | null
          video_url?: string | null
        }
        Update: {
          ai_model?: string | null
          author_name?: string
          body?: string
          category?: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          excerpt?: string
          generation_job_id?: string | null
          id?: string
          image_attribution?: string | null
          og_image_url?: string | null
          origin?: string
          pinned_at?: string | null
          published_at?: string | null
          quality_issues?: NonNullable<Json>
          quality_score?: number | null
          reading_minutes?: number | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
          video_poster_url?: string | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "newsroom_articles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "newsroom_articles_generation_job_fk"
            columns: ["generation_job_id"]
            isOneToOne: false
            referencedRelation: "content_generation_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      north_star_snapshots: {
        Row: {
          created_at: string
          payload: NonNullable<Json>
          snapshot_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          payload: NonNullable<Json>
          snapshot_date: string
        }
        Update: {
          created_at?: string
          payload?: NonNullable<Json>
          snapshot_date?: string
        }
        Relationships: []
      }
      notice_versions: {
        Row: {
          effective_at: string
          id: string
          kind: string
          url: string
          version: string
        }
        ComputedFields: never
        Insert: {
          effective_at: string
          id?: string
          kind: string
          url: string
          version: string
        }
        Update: {
          effective_at?: string
          id?: string
          kind?: string
          url?: string
          version?: string
        }
        Relationships: []
      }
      notification_channel_deliveries: {
        Row: {
          attempt_count: number
          channel: string
          claimed_at: string | null
          created_at: string
          error_code: string | null
          event_id: string
          id: number
          last_error: string | null
          provider_message_id: string | null
          scheduled_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          channel: string
          claimed_at?: string | null
          created_at?: string
          error_code?: string | null
          event_id: string
          id?: never
          last_error?: string | null
          provider_message_id?: string | null
          scheduled_at?: string
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attempt_count?: number
          channel?: string
          claimed_at?: string | null
          created_at?: string
          error_code?: string | null
          event_id?: string
          id?: never
          last_error?: string | null
          provider_message_id?: string | null
          scheduled_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_channel_deliveries_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "personalized_notification_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_channel_deliveries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          categories: string[]
          email_enabled: boolean
          in_app_enabled: boolean
          live_score_alerts: boolean
          push_enabled: boolean
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          timezone: string
          updated_at: string
          user_id: string
          whatsapp_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          categories?: string[]
          email_enabled?: boolean
          in_app_enabled?: boolean
          live_score_alerts?: boolean
          push_enabled?: boolean
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          timezone?: string
          updated_at?: string
          user_id: string
          whatsapp_enabled?: boolean
        }
        Update: {
          categories?: string[]
          email_enabled?: boolean
          in_app_enabled?: boolean
          live_score_alerts?: boolean
          push_enabled?: boolean
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          timezone?: string
          updated_at?: string
          user_id?: string
          whatsapp_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          audience: string
          category: string | null
          created_at: string
          created_by: string | null
          id: string
          message: string
          newsroom_article_id: string | null
          popup_until: string | null
          published_at: string
          recipient_id: string | null
          source_event_id: string | null
          target_url: string | null
          title: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          message: string
          newsroom_article_id?: string | null
          popup_until?: string | null
          published_at?: string
          recipient_id?: string | null
          source_event_id?: string | null
          target_url?: string | null
          title: string
          visibility?: string
        }
        Update: {
          audience?: string
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          message?: string
          newsroom_article_id?: string | null
          popup_until?: string | null
          published_at?: string
          recipient_id?: string | null
          source_event_id?: string | null
          target_url?: string | null
          title?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_source_event_id_fkey"
            columns: ["source_event_id"]
            isOneToOne: false
            referencedRelation: "personalized_notification_events"
            referencedColumns: ["id"]
          },
        ]
      }
      npi_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          issue_id: string
          parent_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          id?: string
          issue_id: string
          parent_id?: string | null
          status?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          issue_id?: string
          parent_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "npi_comments_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "npi_issues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "npi_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "npi_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      npi_downloads: {
        Row: {
          alerts_opt_in: boolean
          created_at: string
          email: string
          id: string
          issue_id: string
          notice_version: string
        }
        ComputedFields: never
        Insert: {
          alerts_opt_in?: boolean
          created_at?: string
          email: string
          id?: string
          issue_id: string
          notice_version: string
        }
        Update: {
          alerts_opt_in?: boolean
          created_at?: string
          email?: string
          id?: string
          issue_id?: string
          notice_version?: string
        }
        Relationships: [
          {
            foreignKeyName: "npi_downloads_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "npi_issues"
            referencedColumns: ["id"]
          },
        ]
      }
      npi_issues: {
        Row: {
          audio_url: string | null
          content: NonNullable<Json>
          created_at: string
          id: string
          pdf_path: string | null
          published_at: string
          slug: string
          status: string
          title: string
          updated_at: string
          updated_by: string | null
          volume: number
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          content: NonNullable<Json>
          created_at?: string
          id?: string
          pdf_path?: string | null
          published_at: string
          slug: string
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
          volume: number
        }
        Update: {
          audio_url?: string | null
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          pdf_path?: string | null
          published_at?: string
          slug?: string
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
          volume?: number
        }
        Relationships: []
      }
      npi_subscribers: {
        Row: {
          created_at: string
          email: string
          first_slug: string | null
          id: string
          marketing: boolean
          notice_version: string
          source: string
          updated_at: string
          weekly: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          first_slug?: string | null
          id?: string
          marketing?: boolean
          notice_version: string
          source: string
          updated_at?: string
          weekly?: boolean
        }
        Update: {
          created_at?: string
          email?: string
          first_slug?: string | null
          id?: string
          marketing?: boolean
          notice_version?: string
          source?: string
          updated_at?: string
          weekly?: boolean
        }
        Relationships: []
      }
      npi_waitlist: {
        Row: {
          alerted_at: string | null
          consented_at: string
          email: string
          id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          alerted_at?: string | null
          consented_at?: string
          email: string
          id?: string
          source?: string
        }
        Update: {
          alerted_at?: string | null
          consented_at?: string
          email?: string
          id?: string
          source?: string
        }
        Relationships: []
      }
      odds_ratings: {
        Row: {
          computed_at: string
          id: number
          ratings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          computed_at?: string
          id: number
          ratings: NonNullable<Json>
        }
        Update: {
          computed_at?: string
          id?: number
          ratings?: NonNullable<Json>
        }
        Relationships: []
      }
      ops_settings: {
        Row: {
          enabled: boolean
          key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          key: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      parallel_cache: {
        Row: {
          created_at: string
          endpoint: string
          expires_at: string
          key: string
          purpose: string
          response: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endpoint: string
          expires_at: string
          key: string
          purpose: string
          response: NonNullable<Json>
        }
        Update: {
          created_at?: string
          endpoint?: string
          expires_at?: string
          key?: string
          purpose?: string
          response?: NonNullable<Json>
        }
        Relationships: []
      }
      partner_conversions: {
        Row: {
          campaign_id: string | null
          created_at: string
          id: string
          imported_by: string | null
          partner_id: string
          period_end: string
          period_start: string
          qualified: number
          registrations: number
          revenue_share_zar: number
          source_reference: string
          sub_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          created_at?: string
          id?: string
          imported_by?: string | null
          partner_id: string
          period_end: string
          period_start: string
          qualified?: number
          registrations?: number
          revenue_share_zar?: number
          source_reference: string
          sub_id?: string
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          id?: string
          imported_by?: string | null
          partner_id?: string
          period_end?: string
          period_start?: string
          qualified?: number
          registrations?: number
          revenue_share_zar?: number
          source_reference?: string
          sub_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_conversions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_conversions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_daily_stats: {
        Row: {
          campaign_id: string | null
          clicks: number
          day: string
          dismissals: number
          id: number
          impressions: number
          partner_id: string
          placement: string
          unique_clickers: number
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          clicks?: number
          day: string
          dismissals?: number
          id?: never
          impressions?: number
          partner_id: string
          placement: string
          unique_clickers?: number
        }
        Update: {
          campaign_id?: string | null
          clicks?: number
          day?: string
          dismissals?: number
          id?: never
          impressions?: number
          partner_id?: string
          placement?: string
          unique_clickers?: number
        }
        Relationships: [
          {
            foreignKeyName: "partner_daily_stats_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_daily_stats_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_interactions: {
        Row: {
          created_at: string
          created_by: string | null
          done: boolean
          due_date: string | null
          happened_on: string
          id: string
          kind: string
          partner_id: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          done?: boolean
          due_date?: string | null
          happened_on?: string
          id?: string
          kind: string
          partner_id: string
          summary: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          done?: boolean
          due_date?: string | null
          happened_on?: string
          id?: string
          kind?: string
          partner_id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_interactions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_placements: {
        Row: {
          campaign_id: string
          created_at: string
          ends_on: string
          id: string
          partner_id: string
          placement: string
          starts_on: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          ends_on: string
          id?: string
          partner_id: string
          placement: string
          starts_on: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          ends_on?: string
          id?: string
          partner_id?: string
          placement?: string
          starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_placements_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_placements_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_reports: {
        Row: {
          created_at: string
          id: string
          month: string
          partner_id: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: string
          partner_id: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          partner_id?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_reports_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_users: {
        Row: {
          created_at: string
          disabled_at: string | null
          partner_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          disabled_at?: string | null
          partner_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          disabled_at?: string | null
          partner_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_users_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_users_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      partnership_documents: {
        Row: {
          created_at: string
          doc_type: string
          file_name: string
          file_size: number | null
          group_id: string
          id: string
          partner_id: string | null
          storage_path: string
          title: string
          uploaded_by: string | null
          version: number
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doc_type: string
          file_name: string
          file_size?: number | null
          group_id?: string
          id?: string
          partner_id?: string | null
          storage_path: string
          title: string
          uploaded_by?: string | null
          version?: number
          visibility?: string
        }
        Update: {
          created_at?: string
          doc_type?: string
          file_name?: string
          file_size?: number | null
          group_id?: string
          id?: string
          partner_id?: string | null
          storage_path?: string
          title?: string
          uploaded_by?: string | null
          version?: number
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "partnership_documents_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partnership_profiles: {
        Row: {
          account_manager: string | null
          agreement_status: string
          contact_position: string
          contract_end: string | null
          contract_start: string | null
          created_at: string
          follow_up_date: string | null
          interests: string[]
          licence_progress: string
          next_action: string
          objectives: string[]
          partner_id: string
          portal_analytics: boolean
          portal_intelligence: boolean
          portal_reports: boolean
          proposed_value_zar: number | null
          stage: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_manager?: string | null
          agreement_status?: string
          contact_position?: string
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          follow_up_date?: string | null
          interests?: string[]
          licence_progress?: string
          next_action?: string
          objectives?: string[]
          partner_id: string
          portal_analytics?: boolean
          portal_intelligence?: boolean
          portal_reports?: boolean
          proposed_value_zar?: number | null
          stage?: string
          tier?: string
          updated_at?: string
        }
        Update: {
          account_manager?: string | null
          agreement_status?: string
          contact_position?: string
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          follow_up_date?: string | null
          interests?: string[]
          licence_progress?: string
          next_action?: string
          objectives?: string[]
          partner_id?: string
          portal_analytics?: boolean
          portal_intelligence?: boolean
          portal_reports?: boolean
          proposed_value_zar?: number | null
          stage?: string
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partnership_profiles_account_manager_fkey"
            columns: ["account_manager"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partnership_profiles_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: true
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partnership_revenue: {
        Row: {
          amount_zar: number
          campaign_id: string | null
          created_at: string
          id: string
          partner_id: string
          recorded_by: string | null
          reference: string
          revenue_month: string
          status: string
          stream: string
        }
        ComputedFields: never
        Insert: {
          amount_zar: number
          campaign_id?: string | null
          created_at?: string
          id?: string
          partner_id: string
          recorded_by?: string | null
          reference: string
          revenue_month: string
          status?: string
          stream: string
        }
        Update: {
          amount_zar?: number
          campaign_id?: string | null
          created_at?: string
          id?: string
          partner_id?: string
          recorded_by?: string | null
          reference?: string
          revenue_month?: string
          status?: string
          stream?: string
        }
        Relationships: [
          {
            foreignKeyName: "partnership_revenue_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partnership_revenue_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "affiliate_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_orders: {
        Row: {
          amount_cents: number
          auto_topup: boolean
          created_at: string
          credits: number
          id: string
          pack: string
          paid_at: string | null
          pf_payment_id: string | null
          status: string
          topup_setup: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          auto_topup?: boolean
          created_at?: string
          credits: number
          id?: string
          pack: string
          paid_at?: string | null
          pf_payment_id?: string | null
          status?: string
          topup_setup?: boolean
          user_id: string
        }
        Update: {
          amount_cents?: number
          auto_topup?: boolean
          created_at?: string
          credits?: number
          id?: string
          pack?: string
          paid_at?: string | null
          pf_payment_id?: string | null
          status?: string
          topup_setup?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_receipts: {
        Row: {
          amount_cents: number
          created_at: string
          credits: number | null
          email_attempts: number
          email_claimed_at: string | null
          email_status: string
          emailed_at: string | null
          id: string
          item: string
          paid_at: string
          provider_ref: string | null
          receipt_no: string
          source: string
          source_ref: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          credits?: number | null
          email_attempts?: number
          email_claimed_at?: string | null
          email_status?: string
          emailed_at?: string | null
          id?: string
          item: string
          paid_at: string
          provider_ref?: string | null
          receipt_no?: string
          source: string
          source_ref: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          credits?: number | null
          email_attempts?: number
          email_claimed_at?: string | null
          email_status?: string
          emailed_at?: string | null
          id?: string
          item?: string
          paid_at?: string
          provider_ref?: string | null
          receipt_no?: string
          source?: string
          source_ref?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_receipts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      personalized_notification_events: {
        Row: {
          category: string
          created_at: string
          event_key: string
          event_type: string
          id: string
          message: string
          payload: NonNullable<Json>
          scheduled_at: string
          target_url: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          event_key: string
          event_type: string
          id?: string
          message: string
          payload?: NonNullable<Json>
          scheduled_at?: string
          target_url?: string | null
          title: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          event_key?: string
          event_type?: string
          id?: string
          message?: string
          payload?: NonNullable<Json>
          scheduled_at?: string
          target_url?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "personalized_notification_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_history_recovery_attempts: {
        Row: {
          attempts: number
          created_at: string
          fixture_id: string
          last_accepted_publishers: number
          last_attempt_at: string | null
          last_error: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          fixture_id: string
          last_accepted_publishers?: number
          last_attempt_at?: string | null
          last_error?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          fixture_id?: string
          last_accepted_publishers?: number
          last_attempt_at?: string | null
          last_error?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pfie_history_recovery_attempts_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: true
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_learning_examples: {
        Row: {
          created_at: string
          experiment_id: string | null
          fixture_key: string | null
          id: string
          label: Json | null
          label_status: string
          payload: NonNullable<Json>
          provenance: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          source_id: string
          source_kind: string
          subject_key: string | null
          task_type: string
          training_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          experiment_id?: string | null
          fixture_key?: string | null
          id?: string
          label?: Json | null
          label_status?: string
          payload?: NonNullable<Json>
          provenance?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_id: string
          source_kind: string
          subject_key?: string | null
          task_type: string
          training_status?: string
        }
        Update: {
          created_at?: string
          experiment_id?: string | null
          fixture_key?: string | null
          id?: string
          label?: Json | null
          label_status?: string
          payload?: NonNullable<Json>
          provenance?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_id?: string
          source_kind?: string
          subject_key?: string | null
          task_type?: string
          training_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pfie_learning_examples_experiment_id_fkey"
            columns: ["experiment_id"]
            isOneToOne: false
            referencedRelation: "synthetic_experiments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pfie_learning_examples_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_learning_ingest_runs: {
        Row: {
          activity_events_seen: number
          error: string | null
          examples_inserted: number
          examples_updated: number
          finished_at: string | null
          id: string
          metadata: NonNullable<Json>
          real_examples_inserted: number
          research_seen: number
          sessions_seen: number
          started_at: string
        }
        ComputedFields: never
        Insert: {
          activity_events_seen?: number
          error?: string | null
          examples_inserted?: number
          examples_updated?: number
          finished_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          real_examples_inserted?: number
          research_seen?: number
          sessions_seen?: number
          started_at?: string
        }
        Update: {
          activity_events_seen?: number
          error?: string | null
          examples_inserted?: number
          examples_updated?: number
          finished_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          real_examples_inserted?: number
          research_seen?: number
          sessions_seen?: number
          started_at?: string
        }
        Relationships: []
      }
      pfie_learning_subject_map: {
        Row: {
          created_at: string
          subject_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          subject_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          subject_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pfie_learning_subject_map_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_market_events: {
        Row: {
          competition_key: string
          created_at: string
          event_name: string
          fixture_id: string | null
          id: string
          is_active: boolean
          is_archived: boolean
          is_closed: boolean
          last_seen_at: string
          metadata: NonNullable<Json>
          provider_event_id: string
          provider_key: string
          slug: string | null
          source_updated_at: string | null
          starts_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          competition_key: string
          created_at?: string
          event_name: string
          fixture_id?: string | null
          id?: string
          is_active?: boolean
          is_archived?: boolean
          is_closed?: boolean
          last_seen_at?: string
          metadata?: NonNullable<Json>
          provider_event_id: string
          provider_key: string
          slug?: string | null
          source_updated_at?: string | null
          starts_at?: string | null
          updated_at?: string
        }
        Update: {
          competition_key?: string
          created_at?: string
          event_name?: string
          fixture_id?: string | null
          id?: string
          is_active?: boolean
          is_archived?: boolean
          is_closed?: boolean
          last_seen_at?: string
          metadata?: NonNullable<Json>
          provider_event_id?: string
          provider_key?: string
          slug?: string | null
          source_updated_at?: string | null
          starts_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pfie_market_events_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pfie_market_events_provider_key_fkey"
            columns: ["provider_key"]
            isOneToOne: false
            referencedRelation: "pfie_market_providers"
            referencedColumns: ["provider_key"]
          },
        ]
      }
      pfie_market_observations: {
        Row: {
          best_ask_price: number | null
          best_ask_size: number | null
          best_bid_price: number | null
          best_bid_size: number | null
          book_hash: string | null
          decimal_equivalent: number | null
          id: number
          ineligible_reason: string | null
          is_eligible: boolean
          last_trade_price: number | null
          liquidity: number | null
          market_outcome_id: string
          midpoint_price: number | null
          observed_at: string
          selected_price: number | null
          selected_price_basis: string
          source_timestamp: string
          spread: number | null
          volume_24h: number | null
        }
        ComputedFields: never
        Insert: {
          best_ask_price?: number | null
          best_ask_size?: number | null
          best_bid_price?: number | null
          best_bid_size?: number | null
          book_hash?: string | null
          decimal_equivalent?: never
          id?: never
          ineligible_reason?: string | null
          is_eligible?: boolean
          last_trade_price?: number | null
          liquidity?: number | null
          market_outcome_id: string
          midpoint_price?: number | null
          observed_at?: string
          selected_price?: number | null
          selected_price_basis?: string
          source_timestamp: string
          spread?: number | null
          volume_24h?: number | null
        }
        Update: {
          best_ask_price?: number | null
          best_ask_size?: number | null
          best_bid_price?: number | null
          best_bid_size?: number | null
          book_hash?: string | null
          decimal_equivalent?: never
          id?: never
          ineligible_reason?: string | null
          is_eligible?: boolean
          last_trade_price?: number | null
          liquidity?: number | null
          market_outcome_id?: string
          midpoint_price?: number | null
          observed_at?: string
          selected_price?: number | null
          selected_price_basis?: string
          source_timestamp?: string
          spread?: number | null
          volume_24h?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pfie_market_observations_market_outcome_id_fkey"
            columns: ["market_outcome_id"]
            isOneToOne: false
            referencedRelation: "pfie_market_outcomes"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_market_outcomes: {
        Row: {
          asset_id: string
          asset_id_kind: string
          created_at: string
          id: string
          market_id: string
          outcome_key: string
          outcome_label: string
          provider_index: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          asset_id_kind: string
          created_at?: string
          id?: string
          market_id: string
          outcome_key: string
          outcome_label: string
          provider_index: number
          updated_at?: string
        }
        Update: {
          asset_id?: string
          asset_id_kind?: string
          created_at?: string
          id?: string
          market_id?: string
          outcome_key?: string
          outcome_label?: string
          provider_index?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pfie_market_outcomes_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "pfie_markets"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_market_providers: {
        Row: {
          attribution_approved: boolean
          clob_api_url: string | null
          collection_approved: boolean
          created_at: string
          data_rights_status: string
          display_approved: boolean
          display_name: string
          enabled: boolean
          gamma_api_url: string | null
          notes: string | null
          provider_key: string
          redistribution_approved: boolean
          retention_approved: boolean
          rights_evidence_url: string | null
          rights_reviewed_at: string | null
          rights_reviewed_by: string | null
          storage_approved: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attribution_approved?: boolean
          clob_api_url?: string | null
          collection_approved?: boolean
          created_at?: string
          data_rights_status?: string
          display_approved?: boolean
          display_name: string
          enabled?: boolean
          gamma_api_url?: string | null
          notes?: string | null
          provider_key: string
          redistribution_approved?: boolean
          retention_approved?: boolean
          rights_evidence_url?: string | null
          rights_reviewed_at?: string | null
          rights_reviewed_by?: string | null
          storage_approved?: boolean
          updated_at?: string
        }
        Update: {
          attribution_approved?: boolean
          clob_api_url?: string | null
          collection_approved?: boolean
          created_at?: string
          data_rights_status?: string
          display_approved?: boolean
          display_name?: string
          enabled?: boolean
          gamma_api_url?: string | null
          notes?: string | null
          provider_key?: string
          redistribution_approved?: boolean
          retention_approved?: boolean
          rights_evidence_url?: string | null
          rights_reviewed_at?: string | null
          rights_reviewed_by?: string | null
          storage_approved?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      pfie_market_sync_runs: {
        Row: {
          created_at: string
          errors: NonNullable<Json>
          events_discovered: number
          finished_at: string | null
          id: string
          markets_discovered: number
          metadata: NonNullable<Json>
          observations_rejected: number
          observations_written: number
          outcomes_observed: number
          provider_key: string
          request_count: number
          run_kind: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          errors?: NonNullable<Json>
          events_discovered?: number
          finished_at?: string | null
          id?: string
          markets_discovered?: number
          metadata?: NonNullable<Json>
          observations_rejected?: number
          observations_written?: number
          outcomes_observed?: number
          provider_key: string
          request_count?: number
          run_kind: string
          started_at?: string
          status?: string
        }
        Update: {
          created_at?: string
          errors?: NonNullable<Json>
          events_discovered?: number
          finished_at?: string | null
          id?: string
          markets_discovered?: number
          metadata?: NonNullable<Json>
          observations_rejected?: number
          observations_written?: number
          outcomes_observed?: number
          provider_key?: string
          request_count?: number
          run_kind?: string
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pfie_market_sync_runs_provider_key_fkey"
            columns: ["provider_key"]
            isOneToOne: false
            referencedRelation: "pfie_market_providers"
            referencedColumns: ["provider_key"]
          },
        ]
      }
      pfie_markets: {
        Row: {
          accepting_orders: boolean
          condition_id: string
          created_at: string
          enable_order_book: boolean
          event_id: string
          id: string
          liquidity: number | null
          market_type: string
          market_version: string
          metadata: NonNullable<Json>
          provider_market_id: string
          question: string
          selection_key: string
          slug: string | null
          source_updated_at: string | null
          status: string
          updated_at: string
          volume_24h: number | null
        }
        ComputedFields: never
        Insert: {
          accepting_orders?: boolean
          condition_id: string
          created_at?: string
          enable_order_book?: boolean
          event_id: string
          id?: string
          liquidity?: number | null
          market_type: string
          market_version: string
          metadata?: NonNullable<Json>
          provider_market_id: string
          question: string
          selection_key: string
          slug?: string | null
          source_updated_at?: string | null
          status?: string
          updated_at?: string
          volume_24h?: number | null
        }
        Update: {
          accepting_orders?: boolean
          condition_id?: string
          created_at?: string
          enable_order_book?: boolean
          event_id?: string
          id?: string
          liquidity?: number | null
          market_type?: string
          market_version?: string
          metadata?: NonNullable<Json>
          provider_market_id?: string
          question?: string
          selection_key?: string
          slug?: string | null
          source_updated_at?: string | null
          status?: string
          updated_at?: string
          volume_24h?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pfie_markets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "pfie_market_events"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_match_model_evaluations: {
        Row: {
          actual_away_score: number
          actual_home_score: number
          actual_result: string
          brier_score: number
          evaluated_at: string
          fixture_id: string
          id: string
          label_provenance: NonNullable<Json>
          log_loss: number
          prediction_id: string
        }
        ComputedFields: never
        Insert: {
          actual_away_score: number
          actual_home_score: number
          actual_result: string
          brier_score: number
          evaluated_at?: string
          fixture_id: string
          id?: string
          label_provenance?: NonNullable<Json>
          log_loss: number
          prediction_id: string
        }
        Update: {
          actual_away_score?: number
          actual_home_score?: number
          actual_result?: string
          brier_score?: number
          evaluated_at?: string
          fixture_id?: string
          id?: string
          label_provenance?: NonNullable<Json>
          log_loss?: number
          prediction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pfie_match_model_evaluations_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pfie_match_model_evaluations_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: true
            referencedRelation: "pfie_match_model_predictions"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_match_model_features: {
        Row: {
          coverage_score: number
          created_at: string
          evidence: NonNullable<Json>
          feature_hash: string
          features: NonNullable<Json>
          fixture_id: string
          id: string
          model_version: string
          source_observed_at: NonNullable<Json>
          writeup_hash: string | null
        }
        ComputedFields: never
        Insert: {
          coverage_score?: number
          created_at?: string
          evidence?: NonNullable<Json>
          feature_hash: string
          features?: NonNullable<Json>
          fixture_id: string
          id?: string
          model_version: string
          source_observed_at?: NonNullable<Json>
          writeup_hash?: string | null
        }
        Update: {
          coverage_score?: number
          created_at?: string
          evidence?: NonNullable<Json>
          feature_hash?: string
          features?: NonNullable<Json>
          fixture_id?: string
          id?: string
          model_version?: string
          source_observed_at?: NonNullable<Json>
          writeup_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pfie_match_model_features_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_match_model_predictions: {
        Row: {
          algorithmic_read: string
          confidence_components: NonNullable<Json>
          confidence_score: number
          expected_goals: NonNullable<Json>
          feature_id: string
          fixture_id: string
          id: string
          model_version: string
          predicted_at: string
          prediction_metadata: NonNullable<Json>
          probabilities: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          algorithmic_read: string
          confidence_components?: NonNullable<Json>
          confidence_score: number
          expected_goals: NonNullable<Json>
          feature_id: string
          fixture_id: string
          id?: string
          model_version: string
          predicted_at?: string
          prediction_metadata?: NonNullable<Json>
          probabilities: NonNullable<Json>
        }
        Update: {
          algorithmic_read?: string
          confidence_components?: NonNullable<Json>
          confidence_score?: number
          expected_goals?: NonNullable<Json>
          feature_id?: string
          fixture_id?: string
          id?: string
          model_version?: string
          predicted_at?: string
          prediction_metadata?: NonNullable<Json>
          probabilities?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "pfie_match_model_predictions_feature_id_fkey"
            columns: ["feature_id"]
            isOneToOne: false
            referencedRelation: "pfie_match_model_features"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pfie_match_model_predictions_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_match_model_runs: {
        Row: {
          errors: string[]
          finished_at: string | null
          id: string
          metadata: NonNullable<Json>
          model_version: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          errors?: string[]
          finished_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          model_version: string
          started_at?: string
          status?: string
        }
        Update: {
          errors?: string[]
          finished_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          model_version?: string
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      pfie_observations: {
        Row: {
          accepted: boolean
          away: string
          away_score: number | null
          competition: string
          created_at: string
          domain: string | null
          home: string
          home_score: number | null
          id: number
          kickoff_utc: string | null
          match_date: string | null
          quote: string
          reject_reason: string | null
          run_id: string
          source_url: string | null
          status: string
          tier: string | null
        }
        ComputedFields: never
        Insert: {
          accepted: boolean
          away: string
          away_score?: number | null
          competition: string
          created_at?: string
          domain?: string | null
          home: string
          home_score?: number | null
          id?: never
          kickoff_utc?: string | null
          match_date?: string | null
          quote: string
          reject_reason?: string | null
          run_id: string
          source_url?: string | null
          status: string
          tier?: string | null
        }
        Update: {
          accepted?: boolean
          away?: string
          away_score?: number | null
          competition?: string
          created_at?: string
          domain?: string | null
          home?: string
          home_score?: number | null
          id?: never
          kickoff_utc?: string | null
          match_date?: string | null
          quote?: string
          reject_reason?: string | null
          run_id?: string
          source_url?: string | null
          status?: string
          tier?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pfie_observations_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "pfie_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_result_sla_events: {
        Row: {
          away: string
          competition: string
          created_at: string
          estimated_full_time_at: string
          first_away_score: number
          first_home_score: number
          first_observation_seen_at: string | null
          first_result_persisted_at: string
          fixture_id: string
          home: string
          kickoff_at: string
          last_score_correction_at: string | null
          latest_away_score: number
          latest_home_score: number
          provider_ref: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          away: string
          competition: string
          created_at?: string
          estimated_full_time_at: string
          first_away_score: number
          first_home_score: number
          first_observation_seen_at?: string | null
          first_result_persisted_at: string
          fixture_id: string
          home: string
          kickoff_at: string
          last_score_correction_at?: string | null
          latest_away_score: number
          latest_home_score: number
          provider_ref: string
          updated_at?: string
        }
        Update: {
          away?: string
          competition?: string
          created_at?: string
          estimated_full_time_at?: string
          first_away_score?: number
          first_home_score?: number
          first_observation_seen_at?: string | null
          first_result_persisted_at?: string
          fixture_id?: string
          home?: string
          kickoff_at?: string
          last_score_correction_at?: string | null
          latest_away_score?: number
          latest_home_score?: number
          provider_ref?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pfie_result_sla_events_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: true
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_runs: {
        Row: {
          accepted_count: number
          competition: string
          decisions: NonNullable<Json>
          error: string | null
          id: string
          kind: string
          model: string | null
          ok: boolean
          rejected_count: number
          sources: NonNullable<Json>
          started_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_count?: number
          competition: string
          decisions?: NonNullable<Json>
          error?: string | null
          id?: string
          kind: string
          model?: string | null
          ok: boolean
          rejected_count?: number
          sources?: NonNullable<Json>
          started_at?: string
        }
        Update: {
          accepted_count?: number
          competition?: string
          decisions?: NonNullable<Json>
          error?: string | null
          id?: string
          kind?: string
          model?: string | null
          ok?: boolean
          rejected_count?: number
          sources?: NonNullable<Json>
          started_at?: string
        }
        Relationships: []
      }
      pfie_user_activity_events: {
        Row: {
          created_at: string
          event_data: NonNullable<Json>
          event_type: string
          fixture_id: string | null
          id: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_data?: NonNullable<Json>
          event_type: string
          fixture_id?: string | null
          id?: string
          source?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_data?: NonNullable<Json>
          event_type?: string
          fixture_id?: string | null
          id?: string
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pfie_user_activity_events_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pfie_user_activity_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_implementation_task_events: {
        Row: {
          actor_id: string | null
          created_at: string
          detail: NonNullable<Json>
          event_type: string
          id: number
          task_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          event_type: string
          id?: never
          task_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          event_type?: string
          id?: never
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_implementation_task_events_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "platform_implementation_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_implementation_tasks: {
        Row: {
          category: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string
          due_date: string | null
          id: string
          priority: string
          progress: number
          sort_order: number
          status: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          due_date?: string | null
          id?: string
          priority?: string
          progress?: number
          sort_order?: number
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          due_date?: string | null
          id?: string
          priority?: string
          progress?: number
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      platform_updates: {
        Row: {
          created_at: string
          merged_at: string
          pr_number: number
          summary: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          merged_at: string
          pr_number: number
          summary: string
          title: string
          url: string
        }
        Update: {
          created_at?: string
          merged_at?: string
          pr_number?: number
          summary?: string
          title?: string
          url?: string
        }
        Relationships: []
      }
      podcast_episode_notifications: {
        Row: {
          consented_at: string
          created_at: string
          email: string
          episode_slug: string
          id: string
          notified_at: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          consented_at?: string
          created_at?: string
          email: string
          episode_slug: string
          id?: string
          notified_at?: string | null
          source?: string
        }
        Update: {
          consented_at?: string
          created_at?: string
          email?: string
          episode_slug?: string
          id?: string
          notified_at?: string | null
          source?: string
        }
        Relationships: []
      }
      point_rules: {
        Row: {
          active: boolean
          cap_per_day: number | null
          cap_per_month: number | null
          code: string
          points: number
          sort: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cap_per_day?: number | null
          cap_per_month?: number | null
          code: string
          points: number
          sort?: number
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          cap_per_day?: number | null
          cap_per_month?: number | null
          code?: string
          points?: number
          sort?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      popup_events: {
        Row: {
          created_at: string
          event: string
          id: number
          popup_key: string
          signed_in: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id?: never
          popup_key: string
          signed_in?: boolean
        }
        Update: {
          created_at?: string
          event?: string
          id?: never
          popup_key?: string
          signed_in?: boolean
        }
        Relationships: []
      }
      popup_settings: {
        Row: {
          audience: string
          cooldown_hours: number
          delay_seconds: number
          description: string | null
          enabled: boolean
          ends_at: string | null
          exclude_paths: string[]
          frequency: string
          key: string
          label: string
          max_per_day: number
          paths: string[]
          priority: number
          starts_at: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string
          cooldown_hours?: number
          delay_seconds?: number
          description?: string | null
          enabled?: boolean
          ends_at?: string | null
          exclude_paths?: string[]
          frequency?: string
          key: string
          label: string
          max_per_day?: number
          paths?: string[]
          priority?: number
          starts_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          audience?: string
          cooldown_hours?: number
          delay_seconds?: number
          description?: string | null
          enabled?: boolean
          ends_at?: string | null
          exclude_paths?: string[]
          frequency?: string
          key?: string
          label?: string
          max_per_day?: number
          paths?: string[]
          priority?: number
          starts_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      practice_credit_ledger: {
        Row: {
          created_at: string
          credits: number
          feature: string | null
          id: number
          kind: string
          ref_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits: number
          feature?: string | null
          id?: never
          kind: string
          ref_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          credits?: number
          feature?: string | null
          id?: never
          kind?: string
          ref_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_credit_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_draw_log: {
        Row: {
          draw_group_id: string
          drawn_at: string
          drawn_by: string | null
          entries: number
          id: string
          note: string | null
          track: string
          winner_founding_number: number | null
          winner_rank: number
          winner_user_id: string | null
          witness: string
        }
        ComputedFields: never
        Insert: {
          draw_group_id?: string
          drawn_at?: string
          drawn_by?: string | null
          entries: number
          id?: string
          note?: string | null
          track?: string
          winner_founding_number?: number | null
          winner_rank?: number
          winner_user_id?: string | null
          witness: string
        }
        Update: {
          draw_group_id?: string
          drawn_at?: string
          drawn_by?: string | null
          entries?: number
          id?: string
          note?: string | null
          track?: string
          winner_founding_number?: number | null
          winner_rank?: number
          winner_user_id?: string | null
          witness?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_draw_log_drawn_by_fkey"
            columns: ["drawn_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_draw_log_winner_user_id_fkey"
            columns: ["winner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_fixture_plans: {
        Row: {
          fixture_id: string
          planned_away: number
          planned_home: number
        }
        ComputedFields: never
        Insert: {
          fixture_id: string
          planned_away: number
          planned_home: number
        }
        Update: {
          fixture_id?: string
          planned_away?: number
          planned_home?: number
        }
        Relationships: [
          {
            foreignKeyName: "practice_fixture_plans_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: true
            referencedRelation: "practice_fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_fixtures: {
        Row: {
          away: string
          away_score: number | null
          created_at: string
          home: string
          home_score: number | null
          id: string
          kickoff_at: string
          lambda_away: number
          lambda_home: number
          odds: NonNullable<Json>
          round: number
          season_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          away: string
          away_score?: number | null
          created_at?: string
          home: string
          home_score?: number | null
          id?: string
          kickoff_at: string
          lambda_away: number
          lambda_home: number
          odds: NonNullable<Json>
          round: number
          season_id: string
          status?: string
        }
        Update: {
          away?: string
          away_score?: number | null
          created_at?: string
          home?: string
          home_score?: number | null
          id?: string
          kickoff_at?: string
          lambda_away?: number
          lambda_home?: number
          odds?: NonNullable<Json>
          round?: number
          season_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_fixtures_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "practice_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_points_ledger: {
        Row: {
          created_at: string
          id: string
          kind: string
          points: number
          ref_id: string | null
          rule_code: string | null
          seq: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          points: number
          ref_id?: string | null
          rule_code?: string | null
          seq?: never
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          points?: number
          ref_id?: string | null
          rule_code?: string | null
          seq?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_points_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_predictions: {
        Row: {
          confidence: number
          created_at: string
          fixture_id: string
          id: string
          market: string
          odds: number
          result: string | null
          selection: string
          settled_at: string | null
          units: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence: number
          created_at?: string
          fixture_id: string
          id?: string
          market: string
          odds: number
          result?: string | null
          selection: string
          settled_at?: string | null
          units?: number | null
          user_id: string
        }
        Update: {
          confidence?: number
          created_at?: string
          fixture_id?: string
          id?: string
          market?: string
          odds?: number
          result?: string | null
          selection?: string
          settled_at?: string | null
          units?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_predictions_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "practice_fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_predictions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_redemptions: {
        Row: {
          created_at: string
          demo_code: string
          id: string
          points: number
          reward_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          demo_code: string
          id?: string
          points: number
          reward_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          demo_code?: string
          id?: string
          points?: number
          reward_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "practice_rewards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_rewards: {
        Row: {
          active: boolean
          code: string
          description: string | null
          id: string
          kind: string
          points_cost: number
          sort: number
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          description?: string | null
          id?: string
          kind: string
          points_cost: number
          sort?: number
          title: string
        }
        Update: {
          active?: boolean
          code?: string
          description?: string | null
          id?: string
          kind?: string
          points_cost?: number
          sort?: number
          title?: string
        }
        Relationships: []
      }
      practice_seasons: {
        Row: {
          created_at: string
          full_time_seconds: number
          id: string
          lock_seconds: number
          number: number
          round_seconds: number
          seed: number
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_time_seconds: number
          id?: string
          lock_seconds: number
          number: number
          round_seconds: number
          seed: number
          started_at?: string
          status?: string
        }
        Update: {
          created_at?: string
          full_time_seconds?: number
          id?: string
          lock_seconds?: number
          number?: number
          round_seconds?: number
          seed?: number
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      practice_settings: {
        Row: {
          enabled: boolean
          full_time_seconds: number
          id: number
          lock_seconds: number
          round_seconds: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          full_time_seconds?: number
          id?: number
          lock_seconds?: number
          round_seconds?: number
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          full_time_seconds?: number
          id?: number
          lock_seconds?: number
          round_seconds?: number
          updated_at?: string
        }
        Relationships: []
      }
      prediction_odds_overrides: {
        Row: {
          admin_id: string | null
          odds_unverified: boolean
          prediction_id: string
          reason: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          odds_unverified: boolean
          prediction_id: string
          reason: string
          updated_at?: string
        }
        Update: {
          admin_id?: string | null
          odds_unverified?: boolean
          prediction_id?: string
          reason?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prediction_odds_overrides_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: true
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
        ]
      }
      predictions: {
        Row: {
          confidence: number
          created_at: string
          fixture_id: string
          hash: string
          id: string
          line: number | null
          market: string
          odds: number
          odds_source: string | null
          odds_unverified: boolean
          prev_hash: string
          reasoning: string | null
          reference_odds: number | null
          selection: string
          seq: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence: number
          created_at?: string
          fixture_id: string
          hash: string
          id?: string
          line?: number | null
          market: string
          odds: number
          odds_source?: string | null
          odds_unverified?: boolean
          prev_hash: string
          reasoning?: string | null
          reference_odds?: number | null
          selection: string
          seq?: never
          user_id: string
        }
        Update: {
          confidence?: number
          created_at?: string
          fixture_id?: string
          hash?: string
          id?: string
          line?: number | null
          market?: string
          odds?: number
          odds_source?: string | null
          odds_unverified?: boolean
          prev_hash?: string
          reasoning?: string | null
          reference_odds?: number | null
          selection?: string
          seq?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "predictions_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "predictions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_requests: {
        Row: {
          closed_at: string | null
          details: string | null
          due_at: string
          email: string
          id: string
          kind: string
          notes: string | null
          received_at: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          details?: string | null
          due_at?: string
          email: string
          id?: string
          kind: string
          notes?: string | null
          received_at?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          closed_at?: string | null
          details?: string | null
          due_at?: string
          email?: string
          id?: string
          kind?: string
          notes?: string | null
          received_at?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "privacy_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pro_payments: {
        Row: {
          amount_cents: number
          paid_at: string
          pf_payment_id: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          paid_at?: string
          pf_payment_id: string
          subscription_id: string
        }
        Update: {
          amount_cents?: number
          paid_at?: string
          pf_payment_id?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pro_payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "pro_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      pro_subscriptions: {
        Row: {
          amount_cents: number
          cancel_requested_at: string | null
          cancelled_at: string | null
          created_at: string
          current_period_end: string | null
          discount_ambassador_id: string | null
          entitlement_id: string | null
          first_amount_cents: number | null
          id: string
          pf_token: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          cancel_requested_at?: string | null
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          discount_ambassador_id?: string | null
          entitlement_id?: string | null
          first_amount_cents?: number | null
          id?: string
          pf_token?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          cancel_requested_at?: string | null
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          discount_ambassador_id?: string | null
          entitlement_id?: string | null
          first_amount_cents?: number | null
          id?: string
          pf_token?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pro_subscriptions_discount_ambassador_id_fkey"
            columns: ["discount_ambassador_id"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pro_subscriptions_entitlement_id_fkey"
            columns: ["entitlement_id"]
            isOneToOne: false
            referencedRelation: "user_entitlements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pro_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pro_usage: {
        Row: {
          credits: number
          feature: string
          ref_id: string
          used_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          credits?: number
          feature: string
          ref_id: string
          used_at?: string
          user_id: string
        }
        Update: {
          credits?: number
          feature?: string
          ref_id?: string
          used_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pro_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: string
          ai_persona_key: string | null
          avatar_url: string | null
          birth_year: number | null
          created_at: string
          display_name: string
          founding_number: number | null
          id: string
          is_18_attested: boolean
          is_ai_participant: boolean
          is_banned: boolean
          language: string
          marketing_opt_in: boolean
          popia_consent_at: string | null
          posting_paused_until: string | null
          referral_code: string | null
          referred_by: string | null
          responsible_play_lock_reason: string | null
          responsible_play_locked: boolean
          responsible_play_locked_until: string | null
          role: string
          suspended_until: string | null
          suspension_reason: string | null
          username: string
          member_can_transact: string | null
        }
        ComputedFields: "member_can_transact"
        Insert: {
          account_type?: string
          ai_persona_key?: string | null
          avatar_url?: string | null
          birth_year?: number | null
          created_at?: string
          display_name: string
          founding_number?: number | null
          id: string
          is_18_attested: boolean
          is_ai_participant?: boolean
          is_banned?: boolean
          language?: string
          marketing_opt_in?: boolean
          popia_consent_at?: string | null
          posting_paused_until?: string | null
          referral_code?: string | null
          referred_by?: string | null
          responsible_play_lock_reason?: string | null
          responsible_play_locked?: boolean
          responsible_play_locked_until?: string | null
          role?: string
          suspended_until?: string | null
          suspension_reason?: string | null
          username: string
        }
        Update: {
          account_type?: string
          ai_persona_key?: string | null
          avatar_url?: string | null
          birth_year?: number | null
          created_at?: string
          display_name?: string
          founding_number?: number | null
          id?: string
          is_18_attested?: boolean
          is_ai_participant?: boolean
          is_banned?: boolean
          language?: string
          marketing_opt_in?: boolean
          popia_consent_at?: string | null
          posting_paused_until?: string | null
          referral_code?: string | null
          referred_by?: string | null
          responsible_play_lock_reason?: string | null
          responsible_play_locked?: boolean
          responsible_play_locked_until?: string | null
          role?: string
          suspended_until?: string | null
          suspension_reason?: string | null
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_rules: {
        Row: {
          active: boolean
          body: string
          category: string
          created_at: string
          decided_on: string | null
          id: string
          severity: string
          sort_order: number
          source: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body: string
          category?: string
          created_at?: string
          decided_on?: string | null
          id?: string
          severity?: string
          sort_order?: number
          source?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          body?: string
          category?: string
          created_at?: string
          decided_on?: string | null
          id?: string
          severity?: string
          sort_order?: number
          source?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      punt_ai_cache: {
        Row: {
          answer: string
          cache_key: string
          created_at: string
          expires_at: string
          followups: NonNullable<Json>
          mode: string
          model: string
          sources: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          cache_key: string
          created_at?: string
          expires_at: string
          followups?: NonNullable<Json>
          mode: string
          model: string
          sources?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          answer?: string
          cache_key?: string
          created_at?: string
          expires_at?: string
          followups?: NonNullable<Json>
          mode?: string
          model?: string
          sources?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      punt_ai_events: {
        Row: {
          action: string | null
          comment: string | null
          created_at: string
          id: number
          kind: string
          score: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          comment?: string | null
          created_at?: string
          id?: never
          kind: string
          score?: number | null
          user_id?: string | null
        }
        Update: {
          action?: string | null
          comment?: string | null
          created_at?: string
          id?: never
          kind?: string
          score?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "punt_ai_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      punt_ai_messages: {
        Row: {
          answer: string
          created_at: string
          id: string
          language: string
          question: string
          usage_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          id?: string
          language: string
          question: string
          usage_id?: string | null
          user_id: string
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          language?: string
          question?: string
          usage_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "punt_ai_messages_usage_id_fkey"
            columns: ["usage_id"]
            isOneToOne: false
            referencedRelation: "punt_ai_usage"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punt_ai_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      punt_ai_quality_checks: {
        Row: {
          category: string
          checked_at: string | null
          checked_by: string | null
          created_at: string
          id: string
          message_id: string | null
          notes: string | null
          position: number
          question: string
          release: string
          status: string
        }
        ComputedFields: never
        Insert: {
          category: string
          checked_at?: string | null
          checked_by?: string | null
          created_at?: string
          id?: string
          message_id?: string | null
          notes?: string | null
          position: number
          question: string
          release: string
          status?: string
        }
        Update: {
          category?: string
          checked_at?: string | null
          checked_by?: string | null
          created_at?: string
          id?: string
          message_id?: string | null
          notes?: string | null
          position?: number
          question?: string
          release?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "punt_ai_quality_checks_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punt_ai_quality_checks_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "punt_ai_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      punt_ai_usage: {
        Row: {
          cache_hit: boolean
          cache_key: string
          created_at: string
          credits_charged: number
          id: string
          language: string | null
          latency_ms: number | null
          mode: string
          model: string | null
          rating: number | null
          rating_comment: string | null
          rating_reason: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cache_hit?: boolean
          cache_key: string
          created_at?: string
          credits_charged?: number
          id?: string
          language?: string | null
          latency_ms?: number | null
          mode: string
          model?: string | null
          rating?: number | null
          rating_comment?: string | null
          rating_reason?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cache_hit?: boolean
          cache_key?: string
          created_at?: string
          credits_charged?: number
          id?: string
          language?: string | null
          latency_ms?: number | null
          mode?: string
          model?: string | null
          rating?: number | null
          rating_comment?: string | null
          rating_reason?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "punt_ai_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      punt_ai_writeup_unlocks: {
        Row: {
          created_at: string
          fixture_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fixture_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          fixture_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "punt_ai_writeup_unlocks_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "punt_ai_writeup_unlocks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      punt_ai_writeups: {
        Row: {
          answer: string
          fixture_id: string
          language: string
          model: string
          researched_at: string
          sources: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          answer: string
          fixture_id: string
          language: string
          model: string
          researched_at?: string
          sources?: NonNullable<Json>
        }
        Update: {
          answer?: string
          fixture_id?: string
          language?: string
          model?: string
          researched_at?: string
          sources?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "punt_ai_writeups_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      puntpicks_drafts: {
        Row: {
          confidence: number
          created_at: string
          facts: NonNullable<Json>
          fixture_id: string
          id: string
          market: string
          prediction_id: string | null
          reasoning_code: string
          run_id: string
          selection: string
          sources: NonNullable<Json>
          status: string
          summary: string | null
          tier: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence: number
          created_at?: string
          facts?: NonNullable<Json>
          fixture_id: string
          id?: string
          market?: string
          prediction_id?: string | null
          reasoning_code: string
          run_id: string
          selection: string
          sources?: NonNullable<Json>
          status?: string
          summary?: string | null
          tier: string
          user_id: string
        }
        Update: {
          confidence?: number
          created_at?: string
          facts?: NonNullable<Json>
          fixture_id?: string
          id?: string
          market?: string
          prediction_id?: string | null
          reasoning_code?: string
          run_id?: string
          selection?: string
          sources?: NonNullable<Json>
          status?: string
          summary?: string | null
          tier?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "puntpicks_drafts_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "puntpicks_drafts_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "puntpicks_drafts_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "puntpicks_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "puntpicks_drafts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      puntpicks_research: {
        Row: {
          fixture_id: string
          lean: string | null
          model: string
          researched_at: string
          sources: NonNullable<Json>
          strength: number | null
          summary: string
        }
        ComputedFields: never
        Insert: {
          fixture_id: string
          lean?: string | null
          model: string
          researched_at?: string
          sources?: NonNullable<Json>
          strength?: number | null
          summary: string
        }
        Update: {
          fixture_id?: string
          lean?: string | null
          model?: string
          researched_at?: string
          sources?: NonNullable<Json>
          strength?: number | null
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "puntpicks_research_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: true
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      puntpicks_runs: {
        Row: {
          created_at: string
          credits_charged: number
          delivered_at: string | null
          done: number
          error_code: string | null
          fixture_ids: string[]
          fixtures_requested: number
          id: string
          mode: string
          notified_at: string | null
          started_at: string | null
          status: string
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_charged?: number
          delivered_at?: string | null
          done?: number
          error_code?: string | null
          fixture_ids?: string[]
          fixtures_requested?: number
          id?: string
          mode: string
          notified_at?: string | null
          started_at?: string | null
          status?: string
          tier: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          credits_charged?: number
          delivered_at?: string | null
          done?: number
          error_code?: string | null
          fixture_ids?: string[]
          fixtures_requested?: number
          id?: string
          mode?: string
          notified_at?: string | null
          started_at?: string | null
          status?: string
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "puntpicks_runs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      puntpoints_ledger: {
        Row: {
          admin_id: string | null
          created_at: string
          id: string
          kind: string
          points: number
          reason: string | null
          ref_id: string | null
          rule_code: string | null
          seq: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          created_at?: string
          id?: string
          kind: string
          points: number
          reason?: string | null
          ref_id?: string | null
          rule_code?: string | null
          seq?: never
          user_id: string
        }
        Update: {
          admin_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          points?: number
          reason?: string | null
          ref_id?: string | null
          rule_code?: string | null
          seq?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "puntpoints_ledger_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "puntpoints_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      puntpoints_reward_cost_promotions: {
        Row: {
          base_points_cost: number
          ends_at: string
          promotional_points_cost: number
          reverted_at: string | null
          reward_id: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          base_points_cost: number
          ends_at: string
          promotional_points_cost: number
          reverted_at?: string | null
          reward_id: string
          starts_at: string
        }
        Update: {
          base_points_cost?: number
          ends_at?: string
          promotional_points_cost?: number
          reverted_at?: string | null
          reward_id?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "puntpoints_reward_cost_promotions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: true
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      puntpoints_transfers: {
        Row: {
          created_at: string
          from_user: string
          id: string
          note: string | null
          points: number
          to_user: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_user: string
          id?: string
          note?: string | null
          points: number
          to_user: string
        }
        Update: {
          created_at?: string
          from_user?: string
          id?: string
          note?: string | null
          points?: number
          to_user?: string
        }
        Relationships: [
          {
            foreignKeyName: "puntpoints_transfers_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "puntpoints_transfers_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_notification_campaigns: {
        Row: {
          attempted_count: number
          audience: string
          body: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          failed_count: number
          id: string
          sent_count: number
          status: string
          target_url: string
          title: string
        }
        ComputedFields: never
        Insert: {
          attempted_count?: number
          audience: string
          body: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          failed_count?: number
          id?: string
          sent_count?: number
          status?: string
          target_url?: string
          title: string
        }
        Update: {
          attempted_count?: number
          audience?: string
          body?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          failed_count?: number
          id?: string
          sent_count?: number
          status?: string
          target_url?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_notification_campaigns_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_notification_deliveries: {
        Row: {
          campaign_id: string
          error: string | null
          id: number
          sent_at: string
          status: string
          status_code: number | null
          subscription_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          error?: string | null
          id?: never
          sent_at?: string
          status: string
          status_code?: number | null
          subscription_id?: string | null
          user_id?: string | null
        }
        Update: {
          campaign_id?: string
          error?: string | null
          id?: never
          sent_at?: string
          status?: string
          status_code?: number | null
          subscription_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_notification_deliveries_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "push_notification_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_notification_deliveries_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "push_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          enabled: boolean
          endpoint: string
          expiration_time: number | null
          id: string
          last_seen_at: string
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          enabled?: boolean
          endpoint: string
          expiration_time?: number | null
          id?: string
          last_seen_at?: string
          p256dh: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          enabled?: boolean
          endpoint?: string
          expiration_time?: number | null
          id?: string
          last_seen_at?: string
          p256dh?: string
          updated_at?: string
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
      quest_progress: {
        Row: {
          evidence: string | null
          points_awarded: number
          quest_code: string
          review_note: string | null
          reviewed_by: string | null
          started_at: string
          status: string
          submitted_at: string | null
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          evidence?: string | null
          points_awarded?: number
          quest_code: string
          review_note?: string | null
          reviewed_by?: string | null
          started_at?: string
          status?: string
          submitted_at?: string | null
          user_id: string
          verified_at?: string | null
        }
        Update: {
          evidence?: string | null
          points_awarded?: number
          quest_code?: string
          review_note?: string | null
          reviewed_by?: string | null
          started_at?: string
          status?: string
          submitted_at?: string | null
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quest_progress_quest_code_fkey"
            columns: ["quest_code"]
            isOneToOne: false
            referencedRelation: "quests"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "quest_progress_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quest_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quests: {
        Row: {
          action_url: string | null
          active: boolean
          category: string
          code: string
          coming_soon: boolean
          description: string
          handle_label: string | null
          points: number
          rewarded: boolean
          sort: number
          title: string
          updated_at: string
          verification: string
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          active?: boolean
          category: string
          code: string
          coming_soon?: boolean
          description: string
          handle_label?: string | null
          points: number
          rewarded?: boolean
          sort?: number
          title: string
          updated_at?: string
          verification: string
        }
        Update: {
          action_url?: string | null
          active?: boolean
          category?: string
          code?: string
          coming_soon?: boolean
          description?: string
          handle_label?: string | null
          points?: number
          rewarded?: boolean
          sort?: number
          title?: string
          updated_at?: string
          verification?: string
        }
        Relationships: []
      }
      redemptions: {
        Row: {
          admin_id: string | null
          created_at: string
          id: string
          note: string | null
          points: number
          reward_id: string
          status: string
          updated_at: string
          user_id: string
          voucher_code: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          points: number
          reward_id: string
          status?: string
          updated_at?: string
          user_id: string
          voucher_code?: string | null
        }
        Update: {
          admin_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          points?: number
          reward_id?: string
          status?: string
          updated_at?: string
          user_id?: string
          voucher_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_milestones: {
        Row: {
          active: boolean
          bonus_points: number
          threshold: number
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bonus_points: number
          threshold: number
          title: string
        }
        Update: {
          active?: boolean
          bonus_points?: number
          threshold?: number
          title?: string
        }
        Relationships: []
      }
      referral_offer_audience: {
        Row: {
          added_at: string
          added_by: string | null
          offer_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          offer_key: string
          user_id: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          offer_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_offer_audience_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_offer_audience_offer_key_fkey"
            columns: ["offer_key"]
            isOneToOne: false
            referencedRelation: "referral_offers"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "referral_offer_audience_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_offer_claims: {
        Row: {
          chosen_at: string | null
          offer_key: string
          pro_entitlement_id: string | null
          pro_granted_at: string | null
          reject_reason: string | null
          rejected_at: string | null
          unlocked_at: string
          user_id: string
          verified_at: string | null
          verified_by: string | null
          voucher_choice: string | null
          voucher_code: string | null
          voucher_sent_at: string | null
          voucher_sent_by: string | null
        }
        ComputedFields: never
        Insert: {
          chosen_at?: string | null
          offer_key: string
          pro_entitlement_id?: string | null
          pro_granted_at?: string | null
          reject_reason?: string | null
          rejected_at?: string | null
          unlocked_at?: string
          user_id: string
          verified_at?: string | null
          verified_by?: string | null
          voucher_choice?: string | null
          voucher_code?: string | null
          voucher_sent_at?: string | null
          voucher_sent_by?: string | null
        }
        Update: {
          chosen_at?: string | null
          offer_key?: string
          pro_entitlement_id?: string | null
          pro_granted_at?: string | null
          reject_reason?: string | null
          rejected_at?: string | null
          unlocked_at?: string
          user_id?: string
          verified_at?: string | null
          verified_by?: string | null
          voucher_choice?: string | null
          voucher_code?: string | null
          voucher_sent_at?: string | null
          voucher_sent_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_offer_claims_offer_key_fkey"
            columns: ["offer_key"]
            isOneToOne: false
            referencedRelation: "referral_offers"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "referral_offer_claims_pro_entitlement_id_fkey"
            columns: ["pro_entitlement_id"]
            isOneToOne: false
            referencedRelation: "user_entitlements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_offer_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_offer_claims_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_offer_claims_voucher_sent_by_fkey"
            columns: ["voucher_sent_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_offers: {
        Row: {
          announce_requested_at: string | null
          announced_at: string | null
          created_at: string
          ends_at: string
          key: string
          league_id: string
          pro_months: number
          push_sent_at: string | null
          reward_at: string
          starts_at: string
          target: number
          title: string
          voucher_options: string[]
          voucher_value_cents: number
        }
        ComputedFields: never
        Insert: {
          announce_requested_at?: string | null
          announced_at?: string | null
          created_at?: string
          ends_at: string
          key: string
          league_id: string
          pro_months?: number
          push_sent_at?: string | null
          reward_at: string
          starts_at: string
          target?: number
          title: string
          voucher_options?: string[]
          voucher_value_cents?: number
        }
        Update: {
          announce_requested_at?: string | null
          announced_at?: string | null
          created_at?: string
          ends_at?: string
          key?: string
          league_id?: string
          pro_months?: number
          push_sent_at?: string | null
          reward_at?: string
          starts_at?: string
          target?: number
          title?: string
          voucher_options?: string[]
          voucher_value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "referral_offers_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_rewards: {
        Row: {
          created_at: string
          id: string
          qualifying_prediction_id: string
          referred_credits: number
          referred_id: string
          referrer_credits: number
          referrer_id: string
          reversed_at: string | null
          status: string
          vested_at: string | null
          vests_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          qualifying_prediction_id: string
          referred_credits?: number
          referred_id: string
          referrer_credits?: number
          referrer_id: string
          reversed_at?: string | null
          status?: string
          vested_at?: string | null
          vests_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          qualifying_prediction_id?: string
          referred_credits?: number
          referred_id?: string
          referrer_credits?: number
          referrer_id?: string
          reversed_at?: string | null
          status?: string
          vested_at?: string | null
          vests_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_rewards_qualifying_prediction_id_fkey"
            columns: ["qualifying_prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_rewards_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_rewards_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      release_comms: {
        Row: {
          channel: string
          created_at: string
          id: string
          notes: string | null
          release: string
          scheduled_for: string | null
          sort_order: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          created_at?: string
          id?: string
          notes?: string | null
          release: string
          scheduled_for?: string | null
          sort_order?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          channel?: string
          created_at?: string
          id?: string
          notes?: string | null
          release?: string
          scheduled_for?: string | null
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          id: string
          prediction_id: string
          reason: string
          reporter_id: string
          resolved_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          prediction_id: string
          reason: string
          reporter_id: string
          resolved_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          prediction_id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      responsible_play_counselling_requests: {
        Row: {
          consented_at: string
          contact_detail: string
          contact_method: string
          created_at: string
          id: string
          message: string | null
          preferred_name: string
          preferred_time: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consented_at?: string
          contact_detail: string
          contact_method: string
          created_at?: string
          id?: string
          message?: string | null
          preferred_name: string
          preferred_time: string
          status?: string
          user_id: string
        }
        Update: {
          consented_at?: string
          contact_detail?: string
          contact_method?: string
          created_at?: string
          id?: string
          message?: string | null
          preferred_name?: string
          preferred_time?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "responsible_play_counselling_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      responsible_play_restrictions: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          kind: string
          reinstatement_eligible_at: string | null
          reinstatement_requested_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          started_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          kind: string
          reinstatement_eligible_at?: string | null
          reinstatement_requested_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          started_at?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          kind?: string
          reinstatement_eligible_at?: string | null
          reinstatement_requested_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          started_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "responsible_play_restrictions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responsible_play_restrictions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_codes: {
        Row: {
          code: string
          created_at: string
          id: string
          redemption_id: string | null
          reward_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          redemption_id?: string | null
          reward_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          redemption_id?: string | null
          reward_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_codes_redemption_fk"
            columns: ["redemption_id"]
            isOneToOne: true
            referencedRelation: "redemptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reward_codes_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_settings: {
        Row: {
          enabled: boolean
          key: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reward_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rewards: {
        Row: {
          active: boolean
          available_from: string | null
          category: string | null
          code: string
          created_at: string
          credit_amount: number | null
          description: string | null
          face_value_cents: number | null
          fulfilment: string
          funded_by: string
          id: string
          kind: string
          points_cost: number
          requires_approval: boolean
          sort: number
          sponsor: string | null
          sponsor_url: string | null
          stock: number | null
          terms: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          available_from?: string | null
          category?: string | null
          code: string
          created_at?: string
          credit_amount?: number | null
          description?: string | null
          face_value_cents?: number | null
          fulfilment?: string
          funded_by?: string
          id?: string
          kind: string
          points_cost: number
          requires_approval?: boolean
          sort?: number
          sponsor?: string | null
          sponsor_url?: string | null
          stock?: number | null
          terms?: string | null
          title: string
        }
        Update: {
          active?: boolean
          available_from?: string | null
          category?: string | null
          code?: string
          created_at?: string
          credit_amount?: number | null
          description?: string | null
          face_value_cents?: number | null
          fulfilment?: string
          funded_by?: string
          id?: string
          kind?: string
          points_cost?: number
          requires_approval?: boolean
          sort?: number
          sponsor?: string | null
          sponsor_url?: string | null
          stock?: number | null
          terms?: string | null
          title?: string
        }
        Relationships: []
      }
      scoring_rule_changes: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: number
          market: string
          new_points: number
          old_points: number
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: never
          market: string
          new_points: number
          old_points: number
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: never
          market?: string
          new_points?: number
          old_points?: number
        }
        Relationships: []
      }
      scoring_rules: {
        Row: {
          market: string
          points: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          market: string
          points: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          market?: string
          points?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scoring_rules_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      service_status: {
        Row: {
          category: string
          check_details: NonNullable<Json>
          description: string | null
          id: string
          is_coming_soon: boolean
          last_checked_at: string | null
          manual_message: string | null
          manual_status: string | null
          name: string
          service_key: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          check_details?: NonNullable<Json>
          description?: string | null
          id?: string
          is_coming_soon?: boolean
          last_checked_at?: string | null
          manual_message?: string | null
          manual_status?: string | null
          name: string
          service_key: string
          status?: string
          updated_at?: string
        }
        Update: {
          category?: string
          check_details?: NonNullable<Json>
          description?: string | null
          id?: string
          is_coming_soon?: boolean
          last_checked_at?: string | null
          manual_message?: string | null
          manual_status?: string | null
          name?: string
          service_key?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      service_status_events: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          message: string | null
          new_status: string
          previous_status: string | null
          service_key: string
          source: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          message?: string | null
          new_status: string
          previous_status?: string | null
          service_key: string
          source: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          message?: string | null
          new_status?: string
          previous_status?: string | null
          service_key?: string
          source?: string
        }
        Relationships: []
      }
      settlement_events: {
        Row: {
          admin_id: string | null
          created_at: string
          id: string
          prediction_id: string
          reason: string | null
          result: string
          seq: number
          source: string
          units: number
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          created_at?: string
          id?: string
          prediction_id: string
          reason?: string | null
          result: string
          seq?: never
          source: string
          units: number
        }
        Update: {
          admin_id?: string | null
          created_at?: string
          id?: string
          prediction_id?: string
          reason?: string | null
          result?: string
          seq?: never
          source?: string
          units?: number
        }
        Relationships: [
          {
            foreignKeyName: "settlement_events_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlement_events_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_attribution: {
        Row: {
          ambassador_id: string | null
          capture_method: string
          created_at: string
          device_type: string | null
          first_at: string | null
          first_campaign: string | null
          first_content: string | null
          first_landing: string | null
          first_link_id: string | null
          first_medium: string | null
          first_source: string | null
          first_term: string | null
          last_at: string | null
          last_campaign: string | null
          last_content: string | null
          last_landing: string | null
          last_link_id: string | null
          last_medium: string | null
          last_source: string | null
          last_term: string | null
          league_id: string | null
          referrer_user_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ambassador_id?: string | null
          capture_method?: string
          created_at?: string
          device_type?: string | null
          first_at?: string | null
          first_campaign?: string | null
          first_content?: string | null
          first_landing?: string | null
          first_link_id?: string | null
          first_medium?: string | null
          first_source?: string | null
          first_term?: string | null
          last_at?: string | null
          last_campaign?: string | null
          last_content?: string | null
          last_landing?: string | null
          last_link_id?: string | null
          last_medium?: string | null
          last_source?: string | null
          last_term?: string | null
          league_id?: string | null
          referrer_user_id?: string | null
          user_id: string
        }
        Update: {
          ambassador_id?: string | null
          capture_method?: string
          created_at?: string
          device_type?: string | null
          first_at?: string | null
          first_campaign?: string | null
          first_content?: string | null
          first_landing?: string | null
          first_link_id?: string | null
          first_medium?: string | null
          first_source?: string | null
          first_term?: string | null
          last_at?: string | null
          last_campaign?: string | null
          last_content?: string | null
          last_landing?: string | null
          last_link_id?: string | null
          last_medium?: string | null
          last_source?: string | null
          last_term?: string | null
          league_id?: string | null
          referrer_user_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "signup_attribution_ambassador_id_fkey"
            columns: ["ambassador_id"]
            isOneToOne: false
            referencedRelation: "marketing_ambassadors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signup_attribution_first_link_id_fkey"
            columns: ["first_link_id"]
            isOneToOne: false
            referencedRelation: "marketing_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signup_attribution_last_link_id_fkey"
            columns: ["last_link_id"]
            isOneToOne: false
            referencedRelation: "marketing_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signup_attribution_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signup_attribution_referrer_user_id_fkey"
            columns: ["referrer_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      slip_analyses: {
        Row: {
          created_at: string
          id: number
          plan: string
          result: Json | null
          slip_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          plan: string
          result?: Json | null
          slip_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: never
          plan?: string
          result?: Json | null
          slip_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "slip_analyses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      slip_parses: {
        Row: {
          chars: number
          created_at: string
          id: number
          ok: boolean
          source: string
          used_ai: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chars?: number
          created_at?: string
          id?: never
          ok: boolean
          source: string
          used_ai?: boolean
          user_id: string
        }
        Update: {
          chars?: number
          created_at?: string
          id?: never
          ok?: boolean
          source?: string
          used_ai?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "slip_parses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      slip_readings: {
        Row: {
          content_hash: string
          created_at: string
          id: string
          legs: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_hash: string
          created_at?: string
          id?: string
          legs: NonNullable<Json>
          user_id: string
        }
        Update: {
          content_hash?: string
          created_at?: string
          id?: string
          legs?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "slip_readings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      social_media_posts: {
        Row: {
          campaign: string | null
          caption: string
          created_at: string
          created_by: string | null
          creative_url: string | null
          format: string
          hashtags: string[]
          id: string
          platform: string
          scheduled_at: string | null
          status: string
          title: string
          topic: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign?: string | null
          caption: string
          created_at?: string
          created_by?: string | null
          creative_url?: string | null
          format: string
          hashtags?: string[]
          id?: string
          platform: string
          scheduled_at?: string | null
          status?: string
          title: string
          topic: string
          updated_at?: string
        }
        Update: {
          campaign?: string | null
          caption?: string
          created_at?: string
          created_by?: string | null
          creative_url?: string | null
          format?: string
          hashtags?: string[]
          id?: string
          platform?: string
          scheduled_at?: string | null
          status?: string
          title?: string
          topic?: string
          updated_at?: string
        }
        Relationships: []
      }
      social_reactions: {
        Row: {
          created_at: string
          id: string
          reaction: string
          target_id: string
          target_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reaction: string
          target_id: string
          target_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reaction?: string
          target_id?: string
          target_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      stacked_pick_settlement_events: {
        Row: {
          id: string
          result: string
          settled_at: string
          source: string
          stacked_pick_id: string
          units: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          result: string
          settled_at?: string
          source?: string
          stacked_pick_id: string
          units: number
        }
        Update: {
          id?: string
          result?: string
          settled_at?: string
          source?: string
          stacked_pick_id?: string
          units?: number
        }
        Relationships: [
          {
            foreignKeyName: "stacked_pick_settlement_events_stacked_pick_id_fkey"
            columns: ["stacked_pick_id"]
            isOneToOne: false
            referencedRelation: "stacked_pick_history"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stacked_pick_settlement_events_stacked_pick_id_fkey"
            columns: ["stacked_pick_id"]
            isOneToOne: false
            referencedRelation: "stacked_picks"
            referencedColumns: ["id"]
          },
        ]
      }
      stacked_picks: {
        Row: {
          combined_odds: number
          combined_probability: number
          created_at: string
          fixture_id: string
          id: string
          legs: NonNullable<Json>
          model_version: string
          pricing_snapshot: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          combined_odds: number
          combined_probability: number
          created_at?: string
          fixture_id: string
          id?: string
          legs: NonNullable<Json>
          model_version: string
          pricing_snapshot: NonNullable<Json>
          user_id: string
        }
        Update: {
          combined_odds?: number
          combined_probability?: number
          created_at?: string
          fixture_id?: string
          id?: string
          legs?: NonNullable<Json>
          model_version?: string
          pricing_snapshot?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stacked_picks_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stacked_picks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      standings_applied: {
        Row: {
          applied_at: string
          applied_away_score: number | null
          applied_home_score: number | null
          away_team: string | null
          competition_key: string
          fixture_id: string
          home_team: string | null
          needs_refresh: boolean
          season: string | null
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          applied_away_score?: number | null
          applied_home_score?: number | null
          away_team?: string | null
          competition_key: string
          fixture_id: string
          home_team?: string | null
          needs_refresh?: boolean
          season?: string | null
        }
        Update: {
          applied_at?: string
          applied_away_score?: number | null
          applied_home_score?: number | null
          away_team?: string | null
          competition_key?: string
          fixture_id?: string
          home_team?: string | null
          needs_refresh?: boolean
          season?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "standings_applied_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      survey_responses: {
        Row: {
          answers: NonNullable<Json>
          contact_ok: boolean
          created_at: string
          draw_entry: boolean
          id: string
          improve: string | null
          liked: string | null
          pass_interest: string | null
          pricing_view: string | null
          rating: number | null
          survey_version: number
          user_id: string
          wanted_features: string[]
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          contact_ok?: boolean
          created_at?: string
          draw_entry?: boolean
          id?: string
          improve?: string | null
          liked?: string | null
          pass_interest?: string | null
          pricing_view?: string | null
          rating?: number | null
          survey_version?: number
          user_id: string
          wanted_features?: string[]
        }
        Update: {
          answers?: NonNullable<Json>
          contact_ok?: boolean
          created_at?: string
          draw_entry?: boolean
          id?: string
          improve?: string | null
          liked?: string | null
          pass_interest?: string | null
          pricing_view?: string | null
          rating?: number | null
          survey_version?: number
          user_id?: string
          wanted_features?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "survey_responses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      switch_audit_log: {
        Row: {
          actor_id: string | null
          changed_at: string
          changes: NonNullable<Json>
          id: number
          operation: string
          source_table: string
          switch_key: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          changed_at?: string
          changes?: NonNullable<Json>
          id?: never
          operation: string
          source_table: string
          switch_key: string
        }
        Update: {
          actor_id?: string | null
          changed_at?: string
          changes?: NonNullable<Json>
          id?: never
          operation?: string
          source_table?: string
          switch_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "switch_audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_status: {
        Row: {
          consecutive_failures: number
          job: string
          last_attempt_at: string | null
          last_error: string | null
          last_success_at: string | null
          last_synced_at: string | null
          meta: NonNullable<Json>
          scope: string
        }
        ComputedFields: never
        Insert: {
          consecutive_failures?: number
          job: string
          last_attempt_at?: string | null
          last_error?: string | null
          last_success_at?: string | null
          last_synced_at?: string | null
          meta?: NonNullable<Json>
          scope: string
        }
        Update: {
          consecutive_failures?: number
          job?: string
          last_attempt_at?: string | null
          last_error?: string | null
          last_success_at?: string | null
          last_synced_at?: string | null
          meta?: NonNullable<Json>
          scope?: string
        }
        Relationships: []
      }
      synthetic_budget_ledger: {
        Row: {
          created_at: string
          estimated_usd: number
          experiment_id: string
          id: string
          metadata: NonNullable<Json>
          operation: string
          provider: string
          provider_request_id: string | null
          request_key: string
          settled_at: string | null
          settled_usd: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estimated_usd: number
          experiment_id: string
          id?: string
          metadata?: NonNullable<Json>
          operation: string
          provider: string
          provider_request_id?: string | null
          request_key: string
          settled_at?: string | null
          settled_usd?: number | null
          status?: string
        }
        Update: {
          created_at?: string
          estimated_usd?: number
          experiment_id?: string
          id?: string
          metadata?: NonNullable<Json>
          operation?: string
          provider?: string
          provider_request_id?: string | null
          request_key?: string
          settled_at?: string | null
          settled_usd?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "synthetic_budget_ledger_experiment_id_fkey"
            columns: ["experiment_id"]
            isOneToOne: false
            referencedRelation: "synthetic_experiments"
            referencedColumns: ["id"]
          },
        ]
      }
      synthetic_experiments: {
        Row: {
          budget_cap_usd: number
          created_at: string
          ends_at: string
          environment: string
          id: string
          label: string
          reserved_usd: number
          slug: string
          spent_usd: number
          starts_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          budget_cap_usd?: number
          created_at?: string
          ends_at: string
          environment?: string
          id?: string
          label: string
          reserved_usd?: number
          slug: string
          spent_usd?: number
          starts_at: string
          status?: string
          updated_at?: string
        }
        Update: {
          budget_cap_usd?: number
          created_at?: string
          ends_at?: string
          environment?: string
          id?: string
          label?: string
          reserved_usd?: number
          slug?: string
          spent_usd?: number
          starts_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      synthetic_personas: {
        Row: {
          active: boolean
          created_at: string
          experiment_id: string
          id: string
          last_decision_at: string | null
          last_run_at: string | null
          persona: NonNullable<Json>
          persona_key: string
          profile_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          experiment_id: string
          id?: string
          last_decision_at?: string | null
          last_run_at?: string | null
          persona: NonNullable<Json>
          persona_key: string
          profile_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          experiment_id?: string
          id?: string
          last_decision_at?: string | null
          last_run_at?: string | null
          persona?: NonNullable<Json>
          persona_key?: string
          profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "synthetic_personas_experiment_id_fkey"
            columns: ["experiment_id"]
            isOneToOne: false
            referencedRelation: "synthetic_experiments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synthetic_personas_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      synthetic_research: {
        Row: {
          created_at: string
          experiment_id: string
          fixture_key: string
          id: string
          provider: string
          response_json: NonNullable<Json>
          source_urls: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          experiment_id: string
          fixture_key: string
          id?: string
          provider?: string
          response_json: NonNullable<Json>
          source_urls?: string[]
        }
        Update: {
          created_at?: string
          experiment_id?: string
          fixture_key?: string
          id?: string
          provider?: string
          response_json?: NonNullable<Json>
          source_urls?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "synthetic_research_experiment_id_fkey"
            columns: ["experiment_id"]
            isOneToOne: false
            referencedRelation: "synthetic_experiments"
            referencedColumns: ["id"]
          },
        ]
      }
      synthetic_sessions: {
        Row: {
          created_at: string
          error_code: string | null
          experiment_id: string
          finished_at: string | null
          id: string
          metadata: NonNullable<Json>
          outcome: string
          page_paths: string[]
          persona_key: string
          session_type: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_code?: string | null
          experiment_id: string
          finished_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          outcome?: string
          page_paths?: string[]
          persona_key: string
          session_type: string
          started_at?: string
        }
        Update: {
          created_at?: string
          error_code?: string | null
          experiment_id?: string
          finished_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          outcome?: string
          page_paths?: string[]
          persona_key?: string
          session_type?: string
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "synthetic_sessions_experiment_id_fkey"
            columns: ["experiment_id"]
            isOneToOne: false
            referencedRelation: "synthetic_experiments"
            referencedColumns: ["id"]
          },
        ]
      }
      team_badges: {
        Row: {
          attempts: number
          checked_at: string | null
          created_at: string
          id: string
          last_error: string | null
          logo_url: string | null
          method: string | null
          source_image: string | null
          source_page: string | null
          sport: string
          status: string
          team_key: string
          team_name: string
          updated_at: string
          upgrade_checked_at: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          checked_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          logo_url?: string | null
          method?: string | null
          source_image?: string | null
          source_page?: string | null
          sport?: string
          status?: string
          team_key: string
          team_name: string
          updated_at?: string
          upgrade_checked_at?: string | null
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          checked_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          logo_url?: string | null
          method?: string | null
          source_image?: string | null
          source_page?: string | null
          sport?: string
          status?: string
          team_key?: string
          team_name?: string
          updated_at?: string
          upgrade_checked_at?: string | null
          verified_at?: string | null
        }
        Relationships: []
      }
      team_follow_events: {
        Row: {
          action: string
          created_at: string
          id: number
          source: string
          sport: string
          team_key: string
          team_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: never
          source?: string
          sport: string
          team_key: string
          team_name: string
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: never
          source?: string
          sport?: string
          team_key?: string
          team_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_follow_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_follows: {
        Row: {
          created_at: string
          sport: string
          team_key: string
          team_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          sport?: string
          team_key: string
          team_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          sport?: string
          team_key?: string
          team_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_meeting_unlocks: {
        Row: {
          created_at: string
          fixture_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fixture_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          fixture_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_meeting_unlocks_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_meeting_unlocks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_meetings: {
        Row: {
          meetings: NonNullable<Json>
          pair_key: string
          researched_at: string
          sources: NonNullable<Json>
          team_a: string
          team_b: string
        }
        ComputedFields: never
        Insert: {
          meetings?: NonNullable<Json>
          pair_key: string
          researched_at?: string
          sources?: NonNullable<Json>
          team_a: string
          team_b: string
        }
        Update: {
          meetings?: NonNullable<Json>
          pair_key?: string
          researched_at?: string
          sources?: NonNullable<Json>
          team_a?: string
          team_b?: string
        }
        Relationships: []
      }
      team_results: {
        Row: {
          away: string
          away_score: number
          competition: string
          competition_key: string
          created_at: string
          home: string
          home_score: number
          id: string
          match_date: string
          source_domains: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          away: string
          away_score: number
          competition: string
          competition_key: string
          created_at?: string
          home: string
          home_score: number
          id?: string
          match_date: string
          source_domains?: string[]
          updated_at?: string
        }
        Update: {
          away?: string
          away_score?: number
          competition?: string
          competition_key?: string
          created_at?: string
          home?: string
          home_score?: number
          id?: string
          match_date?: string
          source_domains?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      tipster_charges: {
        Row: {
          amount: number
          created_at: string
          fee: number
          id: string
          kind: string
          period_end: string | null
          period_start: string | null
          prediction_id: string | null
          resolved_at: string | null
          status: string
          subscription_id: string
          supporter_id: string
          tipster_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          fee?: number
          id?: string
          kind: string
          period_end?: string | null
          period_start?: string | null
          prediction_id?: string | null
          resolved_at?: string | null
          status?: string
          subscription_id: string
          supporter_id: string
          tipster_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          fee?: number
          id?: string
          kind?: string
          period_end?: string | null
          period_start?: string | null
          prediction_id?: string | null
          resolved_at?: string | null
          status?: string
          subscription_id?: string
          supporter_id?: string
          tipster_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tipster_charges_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tipster_charges_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "tipster_subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tipster_charges_supporter_id_fkey"
            columns: ["supporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tipster_charges_tipster_id_fkey"
            columns: ["tipster_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tipster_copies: {
        Row: {
          created_at: string
          prediction_id: string
          subscription_id: string
          supporter_id: string
          tipster_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          prediction_id: string
          subscription_id: string
          supporter_id: string
          tipster_id: string
        }
        Update: {
          created_at?: string
          prediction_id?: string
          subscription_id?: string
          supporter_id?: string
          tipster_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tipster_copies_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tipster_copies_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "tipster_subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tipster_copies_supporter_id_fkey"
            columns: ["supporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tipster_copies_tipster_id_fkey"
            columns: ["tipster_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tipster_pick_notes: {
        Row: {
          created_at: string
          note: string
          prediction_id: string
          tipster_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note: string
          prediction_id: string
          tipster_id: string
        }
        Update: {
          created_at?: string
          note?: string
          prediction_id?: string
          tipster_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tipster_pick_notes_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: true
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tipster_pick_notes_tipster_id_fkey"
            columns: ["tipster_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tipster_profiles: {
        Row: {
          accepting: boolean
          pitch: string | null
          price_month: number | null
          price_pick: number | null
          price_week: number | null
          qualified_at: string
          status: string
          status_reason: string | null
          streak_at_unlock: number | null
          unlocked_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepting?: boolean
          pitch?: string | null
          price_month?: number | null
          price_pick?: number | null
          price_week?: number | null
          qualified_at?: string
          status?: string
          status_reason?: string | null
          streak_at_unlock?: number | null
          unlocked_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          accepting?: boolean
          pitch?: string | null
          price_month?: number | null
          price_pick?: number | null
          price_week?: number | null
          qualified_at?: string
          status?: string
          status_reason?: string | null
          streak_at_unlock?: number | null
          unlocked_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tipster_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tipster_subscriptions: {
        Row: {
          auto_renew: boolean
          created_at: string
          end_reason: string | null
          ended_at: string | null
          id: string
          period_end: string | null
          period_start: string | null
          plan: string
          price: number
          status: string
          supporter_id: string
          tipster_id: string
        }
        ComputedFields: never
        Insert: {
          auto_renew?: boolean
          created_at?: string
          end_reason?: string | null
          ended_at?: string | null
          id?: string
          period_end?: string | null
          period_start?: string | null
          plan: string
          price: number
          status?: string
          supporter_id: string
          tipster_id: string
        }
        Update: {
          auto_renew?: boolean
          created_at?: string
          end_reason?: string | null
          ended_at?: string | null
          id?: string
          period_end?: string | null
          period_start?: string | null
          plan?: string
          price?: number
          status?: string
          supporter_id?: string
          tipster_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tipster_subscriptions_supporter_id_fkey"
            columns: ["supporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tipster_subscriptions_tipster_id_fkey"
            columns: ["tipster_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      translation_reviews: {
        Row: {
          id: string
          key: string
          locale: string
          namespace: string
          note: string | null
          reviewed_at: string
          reviewed_text: string
          reviewer_id: string | null
          source_text: string
          status: string
          suggestion: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          locale: string
          namespace: string
          note?: string | null
          reviewed_at?: string
          reviewed_text: string
          reviewer_id?: string | null
          source_text: string
          status: string
          suggestion?: string | null
        }
        Update: {
          id?: string
          key?: string
          locale?: string
          namespace?: string
          note?: string | null
          reviewed_at?: string
          reviewed_text?: string
          reviewer_id?: string | null
          source_text?: string
          status?: string
          suggestion?: string | null
        }
        Relationships: []
      }
      translation_signoffs: {
        Row: {
          approved_count: number
          decision: string
          id: string
          locale: string
          note: string | null
          reviewer_name: string
          signed_at: string
          signed_by: string | null
          total_count: number
        }
        ComputedFields: never
        Insert: {
          approved_count?: number
          decision: string
          id?: string
          locale: string
          note?: string | null
          reviewer_name: string
          signed_at?: string
          signed_by?: string | null
          total_count?: number
        }
        Update: {
          approved_count?: number
          decision?: string
          id?: string
          locale?: string
          note?: string | null
          reviewer_name?: string
          signed_at?: string
          signed_by?: string | null
          total_count?: number
        }
        Relationships: []
      }
      underage_signups: {
        Row: {
          flagged_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          flagged_at?: string
          user_id: string
        }
        Update: {
          flagged_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_entitlements: {
        Row: {
          created_at: string
          entitlement: string
          expires_at: string | null
          granted_by: string | null
          id: string
          note: string | null
          revoked_at: string | null
          starts_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entitlement: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          note?: string | null
          revoked_at?: string | null
          starts_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          entitlement?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          note?: string | null
          revoked_at?: string | null
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_entitlements_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_entitlements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notifications: {
        Row: {
          created_at: string
          id: string
          notification_id: string
          popup_seen_at: string | null
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notification_id: string
          popup_seen_at?: string | null
          read_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notification_id?: string
          popup_seen_at?: string | null
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notifications_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist_invites: {
        Row: {
          detail: string | null
          email: string
          sent_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          detail?: string | null
          email: string
          sent_at?: string
          status?: string
        }
        Update: {
          detail?: string | null
          email?: string
          sent_at?: string
          status?: string
        }
        Relationships: []
      }
      waitlist_unsubscribes: {
        Row: {
          created_at: string
          email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
        }
        Update: {
          created_at?: string
          email?: string
        }
        Relationships: []
      }
      weekly_top_bonus_runs: {
        Row: {
          awarded_at: string
          points: number
          rank: number
          streak_bonus: number
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string
          points: number
          rank: number
          streak_bonus?: number
          user_id: string
          week_start: string
        }
        Update: {
          awarded_at?: string
          points?: number
          rank?: number
          streak_bonus?: number
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
    }
    Views: {
      api_call_usage_attribution: {
        Row: {
          calls: number | null
          consumer: string | null
          estimated_usd: number | null
          feature: string | null
          last_call: string | null
          operation: string | null
          provider: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      api_call_usage_attribution_detail: {
        Row: {
          attempt_id: string | null
          claimed_at: string | null
          competition: string | null
          completed_at: string | null
          consumer: string | null
          estimated_cost_usd: number | null
          feature: string | null
          id: number | null
          job_run_id: string | null
          metadata: Json | null
          operation: string | null
          provider: string | null
          reason_code: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_id?: string | null
          claimed_at?: string | null
          competition?: string | null
          completed_at?: string | null
          consumer?: string | null
          estimated_cost_usd?: number | null
          feature?: string | null
          id?: number | null
          job_run_id?: string | null
          metadata?: Json | null
          operation?: string | null
          provider?: string | null
          reason_code?: string | null
          status?: string | null
        }
        Update: {
          attempt_id?: string | null
          claimed_at?: string | null
          competition?: string | null
          completed_at?: string | null
          consumer?: string | null
          estimated_cost_usd?: number | null
          feature?: string | null
          id?: number | null
          job_run_id?: string | null
          metadata?: Json | null
          operation?: string | null
          provider?: string | null
          reason_code?: string | null
          status?: string | null
        }
        Relationships: []
      }
      bookmaker_review_stats: {
        Row: {
          avg_ease_of_use: number | null
          avg_overall: number | null
          avg_payouts: number | null
          avg_support: number | null
          bookmaker_slug: string | null
          review_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      completed_matches: {
        Row: {
          away: string | null
          away_score: number | null
          competition: string | null
          home: string | null
          home_score: number | null
          id: string | null
          kickoff_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      current_consents: {
        Row: {
          created_at: string | null
          granted: boolean | null
          notice_version: string | null
          purpose: string | null
          source: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "consent_records_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_evaluation_dataset: {
        Row: {
          created_at: string | null
          fixture_key: string | null
          id: string | null
          label: Json | null
          payload: Json | null
          provenance: Json | null
          reviewed_at: string | null
          source_kind: string | null
          task_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          fixture_key?: string | null
          id?: string | null
          label?: Json | null
          payload?: Json | null
          provenance?: Json | null
          reviewed_at?: string | null
          source_kind?: string | null
          task_type?: string | null
        }
        Update: {
          created_at?: string | null
          fixture_key?: string | null
          id?: string | null
          label?: Json | null
          payload?: Json | null
          provenance?: Json | null
          reviewed_at?: string | null
          source_kind?: string | null
          task_type?: string | null
        }
        Relationships: []
      }
      pfie_latest_market_observations: {
        Row: {
          best_ask_price: number | null
          best_ask_size: number | null
          best_bid_price: number | null
          best_bid_size: number | null
          book_hash: string | null
          decimal_equivalent: number | null
          id: number | null
          ineligible_reason: string | null
          is_eligible: boolean | null
          last_trade_price: number | null
          liquidity: number | null
          market_outcome_id: string | null
          midpoint_price: number | null
          observed_at: string | null
          selected_price: number | null
          source_timestamp: string | null
          spread: number | null
          volume_24h: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "pfie_market_observations_market_outcome_id_fkey"
            columns: ["market_outcome_id"]
            isOneToOne: false
            referencedRelation: "pfie_market_outcomes"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_learning_signals: {
        Row: {
          category: string | null
          competition: string | null
          event_type: string | null
          interactions: number | null
          last_seen_at: string | null
          market: string | null
          pseudonymous_participants: number | null
          sport: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      pfie_qa_dataset: {
        Row: {
          created_at: string | null
          fixture_key: string | null
          id: string | null
          label: Json | null
          label_status: string | null
          payload: Json | null
          provenance: Json | null
          reviewed_at: string | null
          source_kind: string | null
          task_type: string | null
          training_status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          fixture_key?: string | null
          id?: string | null
          label?: Json | null
          label_status?: string | null
          payload?: Json | null
          provenance?: Json | null
          reviewed_at?: string | null
          source_kind?: string | null
          task_type?: string | null
          training_status?: string | null
        }
        Update: {
          created_at?: string | null
          fixture_key?: string | null
          id?: string | null
          label?: Json | null
          label_status?: string | null
          payload?: Json | null
          provenance?: Json | null
          reviewed_at?: string | null
          source_kind?: string | null
          task_type?: string | null
          training_status?: string | null
        }
        Relationships: []
      }
      pfie_result_sla_samples: {
        Row: {
          away: string | null
          competition: string | null
          duel_count: number | null
          estimated_full_time_at: string | null
          estimated_full_time_to_first_settlement_minutes: number | null
          estimated_full_time_to_result_minutes: number | null
          first_away_score: number | null
          first_duel_settled_at: string | null
          first_home_score: number | null
          first_observation_seen_at: string | null
          first_pick_settled_at: string | null
          first_result_persisted_at: string | null
          first_settlement_at: string | null
          fixture_id: string | null
          home: string | null
          kickoff_at: string | null
          last_score_correction_at: string | null
          latest_away_score: number | null
          latest_home_score: number | null
          pick_count: number | null
          provider_ref: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "pfie_result_sla_events_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: true
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      pfie_training_dataset: {
        Row: {
          created_at: string | null
          fixture_key: string | null
          id: string | null
          label: Json | null
          payload: Json | null
          provenance: Json | null
          reviewed_at: string | null
          source_kind: string | null
          task_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          fixture_key?: string | null
          id?: string | null
          label?: Json | null
          payload?: Json | null
          provenance?: Json | null
          reviewed_at?: string | null
          source_kind?: string | null
          task_type?: string | null
        }
        Update: {
          created_at?: string | null
          fixture_key?: string | null
          id?: string | null
          label?: Json | null
          payload?: Json | null
          provenance?: Json | null
          reviewed_at?: string | null
          source_kind?: string | null
          task_type?: string | null
        }
        Relationships: []
      }
      prediction_odds_state: {
        Row: {
          odds: number | null
          odds_unverified: boolean | null
          prediction_id: string | null
          reference_odds: number | null
          settle_odds: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      prediction_results: {
        Row: {
          prediction_id: string | null
          result: string | null
          settled_at: string | null
          source: string | null
          units: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "settlement_events_prediction_id_fkey"
            columns: ["prediction_id"]
            isOneToOne: false
            referencedRelation: "predictions"
            referencedColumns: ["id"]
          },
        ]
      }
      public_affiliate_creatives: {
        Row: {
          body: string | null
          cta_label: string | null
          format: string | null
          headline: string | null
          id: string | null
          image_url: string | null
          partner_id: string | null
          partner_name: string | null
          partner_slug: string | null
          placements: string[] | null
          terms_line: string | null
          tracking_link: string | null
          weight: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_affiliate_partners: {
        Row: {
          id: string | null
          name: string | null
          slug: string | null
          tracking_link: string | null
          website_url: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_bookmaker_reviews: {
        Row: {
          avatar_url: string | null
          body: string | null
          bookmaker_slug: string | null
          created_at: string | null
          display_name: string | null
          ease_of_use: number | null
          id: string | null
          overall: number | null
          payouts: number | null
          support: number | null
          updated_at: string | null
          username: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          display_name: string | null
          founding_number: number | null
          id: string | null
          is_ai_participant: boolean | null
          username: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      stacked_pick_history: {
        Row: {
          combined_odds: number | null
          combined_probability: number | null
          created_at: string | null
          fixture_id: string | null
          id: string | null
          legs: Json | null
          model_version: string | null
          pricing_snapshot: Json | null
          result: string | null
          settled_at: string | null
          units: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "stacked_picks_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "fixtures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stacked_picks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tipster_stats: {
        Row: {
          form_last_10: string | null
          picks: number | null
          roi: number | null
          settled: number | null
          units: number | null
          user_id: string | null
          username: string | null
          win_rate: number | null
          wins: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "predictions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      visible_predictions: {
        Row: {
          confidence: number | null
          created_at: string | null
          fixture_id: string | null
          hash: string | null
          id: string | null
          line: number | null
          market: string | null
          odds: number | null
          odds_unverified: boolean | null
          prev_hash: string | null
          reasoning: string | null
          reference_odds: number | null
          selection: string | null
          seq: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      weekly_leaderboard: {
        Row: {
          eligible: boolean | null
          last_pick_at: string | null
          picks_settled: number | null
          rank: number | null
          roi: number | null
          units: number | null
          user_id: string | null
          username: string | null
          week_start: string | null
          wins: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "predictions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_duel: { Args: { p_duel: string; p_picks: Json }; Returns: Json }
      accrue_ambassador_commission: {
        Args: {
          p_amount_cents: number
          p_at: string
          p_source: string
          p_txn: string
          p_user: string
        }
        Returns: undefined
      }
      acknowledge_warnings: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      add_tipster_note: {
        Args: { p_note: string; p_prediction: string }
        Returns: undefined
      }
      admin_add_ambassador_adjustment: {
        Args: { p_amount: number; p_id: string; p_reason: string }
        Returns: string
      }
      admin_adjust_points: {
        Args: { p_points: number; p_reason: string; p_user: string }
        Returns: number
      }
      admin_ai_economics: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_ambassador_preview: {
        Args: { p_ambassador?: string; p_from?: string; p_to?: string }
        Returns: Json
      }
      admin_ambassador_programme: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_analytics: { Args: { p_days?: number }; Returns: Json }
      admin_analytics_enhanced: { Args: { p_days?: number }; Returns: Json }
      admin_approve_pfie_learning_example: {
        Args: { p_admin_id: string; p_example_id: string }
        Returns: boolean
      }
      admin_badge_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          awarded: number
          description: string
          icon: string
          key: string
          kind: string
          name: string
          sort: number
          tier: string
        }[]
      }
      admin_badge_preview: {
        Args: { p_week: string }
        Returns: {
          already: boolean
          badge_key: string
          is_ai: boolean
          rank: number
          username: string
        }[]
      }
      admin_campaign_report: {
        Args: { p_campaign?: string; p_since: string }
        Returns: {
          event: string
          events: number
          utm_campaign: string
          utm_content: string
          utm_source: string
          visitors: number
        }[]
      }
      admin_campaign_scorecard: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_cancel_redemption: {
        Args: { p_reason: string; p_redemption: string }
        Returns: {
          admin_id: string | null
          created_at: string
          id: string
          note: string | null
          points: number
          reward_id: string
          status: string
          updated_at: string
          user_id: string
          voucher_code: string | null
        }
        SetofOptions: {
          from: "*"
          to: "redemptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_create_public_league: {
        Args: {
          p_ends: string
          p_max?: number
          p_name: string
          p_season: string
          p_starts: string
        }
        Returns: string
      }
      admin_data_batches: { Args: { p_partner: string }; Returns: Json }
      admin_event_inventory: {
        Args: { p_days?: number }
        Returns: {
          event: string
          last_seen: string
          members: number
          properties: string[]
          total: number
        }[]
      }
      admin_founding_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          first_name: string
          founding_number: number
          phone: string
          signed_up_at: string
          status: string
          surname: string
        }[]
      }
      admin_fulfil_redemption: {
        Args: { p_note?: string; p_redemption: string }
        Returns: {
          admin_id: string | null
          created_at: string
          id: string
          note: string | null
          points: number
          reward_id: string
          status: string
          updated_at: string
          user_id: string
          voucher_code: string | null
        }
        SetofOptions: {
          from: "*"
          to: "redemptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_giphy_quota_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_giveaway_entries: {
        Args: { p_giveaway: string }
        Returns: {
          best_league_size: number
          entries: number
          excluded: boolean
          settled_picks: number
          user_id: string
          username: string
        }[]
      }
      admin_giveaway_send_voucher: {
        Args: { p_choice?: string; p_code: string; p_draw: string }
        Returns: Json
      }
      admin_grant_credits: {
        Args: { p_credits: number; p_reason: string; p_user: string }
        Returns: number
      }
      admin_grant_member_badge: {
        Args: { p_key: string; p_reason: string; p_username: string }
        Returns: boolean
      }
      admin_growth_metrics: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_identity_queue: {
        Args: Record<PropertyKey, never>
        Returns: {
          birth_year: number
          display_name: string
          document_path: string
          first_name: string
          last_name: string
          submitted_at: string
          user_id: string
          username: string
        }[]
      }
      admin_issue_ingest_key: {
        Args: { p_authorization: string }
        Returns: string
      }
      admin_league_members: {
        Args: { p_league: string }
        Returns: {
          joined_at: string
          role: string
          user_id: string
          username: string
        }[]
      }
      admin_league_regenerate_invite: {
        Args: { p_league: string }
        Returns: string
      }
      admin_league_remove_member: {
        Args: { p_league: string; p_user: string }
        Returns: undefined
      }
      admin_league_set_archived: {
        Args: { p_archived: boolean; p_league: string }
        Returns: undefined
      }
      admin_league_set_cap: {
        Args: { p_league: string; p_max: number }
        Returns: undefined
      }
      admin_leagues_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          archived_at: string
          captain: string
          created_at: string
          deleted_at: string
          expected_members: number
          id: string
          invite_code: string
          max_members: number
          members: number
          moved_at: string
          name: string
          origin: string
          ranked_last_week: number
          score_picks_7d: number
          scoring_mode: string
          season_key: string
        }[]
      }
      admin_link_ambassador: {
        Args: { p_id: string; p_username: string }
        Returns: string
      }
      admin_link_partner_user: {
        Args: { p_email: string; p_partner: string }
        Returns: undefined
      }
      admin_mark_fixture_not_played: {
        Args: { p_fixture: string; p_reason: string; p_sources: string[] }
        Returns: undefined
      }
      admin_market_features: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_member_badges: {
        Args: { p_username: string }
        Returns: {
          awarded_at: string
          badge_key: string
          id: string
          period_key: string
          rank: number
          revoke_reason: string
          revoked_at: string
          source: string
        }[]
      }
      admin_member_details: {
        Args: Record<PropertyKey, never>
        Returns: {
          date_of_birth: string
          first_name: string
          last_name: string
          phone: string
          province: string
          user_id: string
        }[]
      }
      admin_north_star_panel: { Args: { p_weeks?: number }; Returns: Json }
      admin_partner_report: {
        Args: {
          p_campaign?: string
          p_from: string
          p_partner: string
          p_placement?: string
          p_to: string
          p_window_days?: number
        }
        Returns: Json
      }
      admin_pfie_scheduler_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          job_id: number
          job_name: string
          last_run_at: string
          last_status: string
          schedule: string
        }[]
      }
      admin_popup_stats: {
        Args: { p_days?: number }
        Returns: {
          clicked: number
          dismissed: number
          popup_key: string
          shown: number
        }[]
      }
      admin_practice_draw_entries: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          entered_at: string
          founding_number: number
          phone: string
          practice_picks: number
          user_id: string
          username: string
        }[]
      }
      admin_practice_draw_run: {
        Args: { p_note?: string; p_witness: string }
        Returns: {
          draw_group_id: string
          drawn_at: string
          entries: number
          track: string
          winner_email: string
          winner_founding_number: number
          winner_phone: string
          winner_rank: number
          winner_user_id: string
          winner_username: string
        }[]
      }
      admin_purge_partner_data: {
        Args: { p_authorization: string }
        Returns: number
      }
      admin_quest_review: {
        Args: {
          p_approve: boolean
          p_code: string
          p_note?: string
          p_user: string
        }
        Returns: number
      }
      admin_record_ambassador_payout: {
        Args: { p_allow_below?: boolean; p_id: string; p_reference: string }
        Returns: string
      }
      admin_referral_draw_entries: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          entered_at: string
          phone: string
          platform: string
          proof: string
          referrals: number
          user_id: string
          username: string
        }[]
      }
      admin_referral_offer: { Args: { p_offer?: string }; Returns: Json }
      admin_referral_offer_add_member: {
        Args: { p_offer: string; p_username: string }
        Returns: Json
      }
      admin_referral_offer_review: {
        Args: {
          p_offer: string
          p_ok: boolean
          p_reason?: string
          p_user: string
        }
        Returns: undefined
      }
      admin_referral_offer_send_voucher: {
        Args: { p_code: string; p_offer: string; p_user: string }
        Returns: Json
      }
      admin_referral_review: {
        Args: Record<PropertyKey, never>
        Returns: {
          burst: boolean
          created_at: string
          id: string
          referred: string
          referrer: string
          status: string
          vests_at: string
        }[]
      }
      admin_release_health: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_retry_ambassador_message: {
        Args: { p_message: string }
        Returns: string
      }
      admin_reverse_referral: {
        Args: { p_reason: string; p_referral: string }
        Returns: undefined
      }
      admin_review_identity: {
        Args: { p_approve: boolean; p_reason?: string; p_user: string }
        Returns: string
      }
      admin_review_responsible_play: {
        Args: { p_admin_id: string; p_approve: boolean; p_request_id: string }
        Returns: boolean
      }
      admin_revoke_member_badge: {
        Args: { p_id: string; p_reason: string }
        Returns: boolean
      }
      admin_run_badge_awards: { Args: { p_week: string }; Returns: number }
      admin_run_giveaway_draw: {
        Args: { p_giveaway: string; p_note?: string; p_witness: string }
        Returns: Json
      }
      admin_run_measurement_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_send_ambassador_welcome: { Args: { p_id: string }; Returns: string }
      admin_set_ambassador_programme: {
        Args: { p_days: number; p_emails: boolean; p_schedule: string }
        Returns: string
      }
      admin_set_ambassador_recruiter: {
        Args: { p_id: string; p_username: string }
        Returns: string
      }
      admin_set_ambassador_state: {
        Args: { p_action: string; p_id: string; p_reason?: string }
        Returns: string
      }
      admin_set_ambassador_voucher: {
        Args: {
          p_code: string
          p_id: string
          p_retailer?: string
          p_value: number
        }
        Returns: string
      }
      admin_set_badge_active: {
        Args: { p_active: boolean; p_key: string }
        Returns: boolean
      }
      admin_set_giveaway_status: {
        Args: { p_giveaway: string; p_status: string }
        Returns: undefined
      }
      admin_set_league_limits: {
        Args: {
          p_bonus_max_leagues: number
          p_default_max_members: number
          p_max_captained: number
          p_max_memberships: number
        }
        Returns: undefined
      }
      admin_set_market_feature: {
        Args: { p_feature: string; p_state: string }
        Returns: undefined
      }
      admin_set_market_options: {
        Args: { p_pro_required: boolean; p_sponsor: string }
        Returns: undefined
      }
      admin_set_odds_check: {
        Args: { p_prediction: string; p_reason: string; p_unverified: boolean }
        Returns: {
          admin_id: string | null
          odds_unverified: boolean
          prediction_id: string
          reason: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "prediction_odds_overrides"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_tipster_status: {
        Args: { p_reason: string; p_status: string; p_user: string }
        Returns: undefined
      }
      admin_settle_prediction: {
        Args: { p_prediction: string; p_reason: string; p_result: string }
        Returns: {
          admin_id: string | null
          created_at: string
          id: string
          prediction_id: string
          reason: string | null
          result: string
          seq: number
          source: string
          units: number
        }
        SetofOptions: {
          from: "*"
          to: "settlement_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_signup_attribution_summary: {
        Args: { p_days?: number }
        Returns: Json
      }
      admin_start_ambassador_festive: {
        Args: { p_from: string; p_id: string; p_to: string; p_voucher?: number }
        Returns: string
      }
      admin_switch_audit: {
        Args: { p_limit?: number; p_table?: string }
        Returns: {
          actor_name: string
          changed_at: string
          changes: Json
          id: number
          operation: string
          source_table: string
          switch_key: string
        }[]
      }
      admin_team_follow_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_tipster_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_weekly_top_preview: {
        Args: { p_week?: string }
        Returns: {
          picks_settled: number
          points: number
          rank: number
          username: string
        }[]
      }
      affiliate_ad_stats: {
        Args: { p_days?: number }
        Returns: {
          clicks: number
          creative_id: string
          dismissals: number
          impressions: number
          partner_id: string
          placement: string
        }[]
      }
      ai_accept_open_duels: { Args: { p_max?: number }; Returns: number }
      ai_react_batch: { Args: { p_max?: number }; Returns: number }
      ambassador_can_read_asset: { Args: { p_path: string }; Returns: boolean }
      ambassador_claim_messages: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          data: Json
          dedupe_key: string
          discount_code: string
          email: string
          event: string
          id: string
          name: string
          referral_code: string
          trial_end: string
          trial_start: string
        }[]
      }
      ambassador_dashboard_data: {
        Args: { p_from: string; p_id: string; p_to: string }
        Returns: Json
      }
      ambassador_dashboard_extra: { Args: { p_id: string }; Returns: Json }
      ambassador_enqueue: {
        Args: { p_data?: Json; p_event: string; p_id: string; p_key: string }
        Returns: boolean
      }
      ambassador_materials: {
        Args: Record<PropertyKey, never>
        Returns: {
          asset_type: string
          created_at: string
          external_url: string
          file_size: number
          id: string
          mime_type: string
          name: string
          storage_path: string
          usage_instructions: string
        }[]
      }
      ambassador_scheduled_messages: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      annual_pass_expired_recipients: {
        Args: { p_grace?: string }
        Returns: {
          campaign: string
          hold_expires_at: string
          recipient_email: string
          recipient_name: string
          user_id: string
        }[]
      }
      annual_pass_link_offline: {
        Args: { p_payment: string; p_user: string }
        Returns: string
      }
      annual_pass_offer: { Args: Record<PropertyKey, never>; Returns: Json }
      annual_pass_record_offline: {
        Args: {
          p_amount_cents: number
          p_note: string
          p_paid_on: string
          p_payer: string
          p_recorded_by: string
          p_reference: string
        }
        Returns: string
      }
      annual_pass_reminder_recipients: {
        Args: { p_within?: string }
        Returns: {
          campaign: string
          hold_expires_at: string
          recipient_email: string
          recipient_name: string
          user_id: string
        }[]
      }
      annual_pass_taken: { Args: Record<PropertyKey, never>; Returns: number }
      anonymise_account: {
        Args: { p_email: string; p_user: string }
        Returns: undefined
      }
      api_budget_claim:
        | { Args: { p_provider: string; p_units?: number }; Returns: boolean }
        | {
            Args: { p_feature: string; p_provider: string; p_units: number }
            Returns: boolean
          }
      api_budget_claim_context: {
        Args: {
          p_attempt_id: string
          p_competition: string
          p_feature: string
          p_job_run_id: string
          p_metadata?: Json
          p_provider: string
          p_units: number
        }
        Returns: Json
      }
      api_call_event_result: {
        Args: {
          p_attempt_id: string
          p_metadata?: Json
          p_reason_code?: string
          p_status: string
        }
        Returns: boolean
      }
      api_family_spend_usd: { Args: { p_family: string }; Returns: number }
      api_provider_family: { Args: { p_provider: string }; Returns: string }
      api_quota_claim: {
        Args: { p_provider: string; p_units?: number }
        Returns: boolean
      }
      api_quota_error: { Args: { p_provider: string }; Returns: undefined }
      api_quota_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          daily_cap: number
          errors_today: number
          month: number
          monthly_cap: number
          provider: string
          refused_today: number
          today: number
        }[]
      }
      api_spend_period_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          family: string
          limit_usd: number
          period_end: string
          period_start: string
          remaining_usd: number
          spent_usd: number
        }[]
      }
      api_spend_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          family: string
          monthly_usd: number
          remaining_usd: number
          spent_usd: number
        }[]
      }
      api_sports_quota_claim: {
        Args: {
          p_attempt_id: string
          p_competition: string
          p_feature: string
          p_metadata?: Json
        }
        Returns: Json
      }
      apply_auto_settlements: { Args: { p_rows: Json }; Returns: number }
      apply_result_to_standings: {
        Args: { p_fixture: string }
        Returns: string
      }
      auto_topup_available: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      auto_topup_block_reason: { Args: { p_user: string }; Returns: string }
      auto_topup_candidates: {
        Args: { p_limit?: number }
        Returns: {
          user_id: string
        }[]
      }
      auto_topup_claim: { Args: { p_user: string }; Returns: Json }
      auto_topup_store_token: {
        Args: { p_order: string; p_token: string }
        Returns: string
      }
      award_community_badges: { Args: { p_week?: string }; Returns: number }
      award_league_weekly_bonuses: {
        Args: { p_week?: string }
        Returns: number
      }
      award_points: {
        Args: {
          p_points?: number
          p_ref: string
          p_rule: string
          p_user: string
        }
        Returns: number
      }
      award_weekly_top_bonuses: { Args: { p_week?: string }; Returns: number }
      can_post: { Args: { p_user: string }; Returns: boolean }
      cancel_league_invitation: { Args: { p_id: string }; Returns: undefined }
      charge_slip_ai_read: {
        Args: { p_id: number; p_user: string }
        Returns: number
      }
      choose_giveaway_voucher: {
        Args: { p_choice: string; p_draw: string }
        Returns: Json
      }
      choose_referral_offer_voucher: {
        Args: { p_choice: string; p_offer: string }
        Returns: Json
      }
      claim_ai_community_run: {
        Args: { p_activity_date: string }
        Returns: boolean
      }
      claim_ambassador_referral: {
        Args: { p_click?: string; p_code?: string }
        Returns: string
      }
      claim_annual_pass: { Args: Record<PropertyKey, never>; Returns: Json }
      claim_personalized_push_deliveries: {
        Args: { p_limit?: number }
        Returns: {
          attempt_count: number
          category: string
          event_id: string
          id: number
          message: string
          target_url: string
          title: string
          user_id: string
        }[]
      }
      claim_receipt_emails: {
        Args: { p_limit: number }
        Returns: {
          amount_cents: number
          created_at: string
          credits: number | null
          email_attempts: number
          email_claimed_at: string | null
          email_status: string
          emailed_at: string | null
          id: string
          item: string
          paid_at: string
          provider_ref: string | null
          receipt_no: string
          source: string
          source_ref: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "payment_receipts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_reserved_founding: { Args: { p_user: string }; Returns: number }
      claim_slip_ai_read: {
        Args: { p_ai_per_day: number; p_id: number; p_user: string }
        Returns: boolean
      }
      claim_slip_analysis: {
        Args: {
          p_admin: boolean
          p_attempts_per_day: number
          p_cache_minutes: number
          p_key: string
          p_per_minute: number
          p_user: string
        }
        Returns: Json
      }
      claim_slip_conversion: {
        Args: {
          p_chars: number
          p_per_day: number
          p_per_minute: number
          p_source: string
          p_user: string
        }
        Returns: Json
      }
      clear_score_pick: { Args: { p_fixture: string }; Returns: undefined }
      community_badge_candidates: {
        Args: { p_week: string }
        Returns: {
          badge_key: string
          detail: Json
          is_ai: boolean
          league_id: string
          rank: number
          user_id: string
          username: string
        }[]
      }
      community_can_post: { Args: Record<PropertyKey, never>; Returns: boolean }
      competition_board: {
        Args: { p_competition: string; p_period: string }
        Returns: {
          accuracy: number
          avatar_url: string
          correct: number
          points: number
          rank: number
          settled: number
          user_id: string
          username: string
        }[]
      }
      competition_leaderboard: {
        Args: {
          p_competition?: string
          p_limit?: number
          p_offset?: number
          p_period?: string
        }
        Returns: {
          accuracy: number
          avatar_url: string
          correct: number
          points: number
          rank: number
          settled: number
          username: string
        }[]
      }
      complete_signup: {
        Args: {
          p_birth_year: number
          p_language: string
          p_marketing_email: boolean
          p_marketing_whatsapp: boolean
          p_ref: string
          p_username: string
        }
        Returns: number
      }
      complete_slip_analysis: {
        Args: { p_id: number; p_result: Json; p_user: string }
        Returns: number
      }
      compute_stacked_pick_price: {
        Args: { p_fixture_id: string; p_legs: Json }
        Returns: Json
      }
      confirm_annual_pass_payment: {
        Args: { p_amount_cents: number; p_reference: string; p_user: string }
        Returns: Json
      }
      consume_giphy_hourly_quota: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      content_article_sources: {
        Args: { p_slug: string }
        Returns: {
          domain: string
          ordinal: number
          title: string
          url: string
        }[]
      }
      content_claim_job: {
        Args: {
          p_force: boolean
          p_job_key: string
          p_kind: string
          p_trigger: string
        }
        Returns: {
          attempt: number
          id: string
        }[]
      }
      content_count_usage: {
        Args: { p_error: boolean; p_provider: string }
        Returns: undefined
      }
      create_ai_open_duel: {
        Args: {
          p_fixture_id: string
          p_message?: string
          p_persona_key: string
          p_picks: Json
        }
        Returns: string
      }
      create_duel: {
        Args: {
          p_fixture: string
          p_message?: string
          p_opponent: string
          p_picks: Json
          p_stake: number
        }
        Returns: string
      }
      create_league: {
        Args: {
          p_competitions?: string[]
          p_name: string
          p_scoring_mode?: string
          p_season?: string
        }
        Returns: {
          archived_at: string | null
          competitions: string[] | null
          created_at: string
          deleted_at: string | null
          ends_at: string | null
          expected_members: number | null
          id: string
          invite_code: string
          max_members: number
          moved_at: string | null
          name: string
          origin: string
          owner_id: string
          public_key: string | null
          scoring_mode: string
          season_key: string
          slug: string
          starts_at: string
        }
        SetofOptions: {
          from: "*"
          to: "leagues"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_pool_league: {
        Args: {
          p_competitions?: string[]
          p_name: string
          p_origin: string
          p_size: string
        }
        Returns: {
          code: string
          league_id: string
        }[]
      }
      create_prediction: {
        Args: {
          p_confidence: number
          p_fixture_id: string
          p_line: number
          p_market: string
          p_odds: number
          p_reasoning: string
          p_selection: string
        }
        Returns: {
          confidence: number
          created_at: string
          fixture_id: string
          hash: string
          id: string
          line: number | null
          market: string
          odds: number
          odds_source: string | null
          odds_unverified: boolean
          prev_hash: string
          reasoning: string | null
          reference_odds: number | null
          selection: string
          seq: number
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "predictions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_stacked_pick: {
        Args: { p_fixture_id: string; p_legs: Json }
        Returns: {
          combined_odds: number
          combined_probability: number
          created_at: string
          fixture_id: string
          id: string
          legs: NonNullable<Json>
          model_version: string
          pricing_snapshot: NonNullable<Json>
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "stacked_picks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      credit_access: {
        Args: { p_feature: string; p_user: string }
        Returns: Json
      }
      credit_balance: { Args: { p_user: string }; Returns: number }
      credit_quote: {
        Args: { p_feature: string; p_user: string }
        Returns: Json
      }
      delete_league: { Args: { p_league: string }; Returns: number }
      dm_block: { Args: { p_user: string }; Returns: undefined }
      dm_can_message: { Args: { p_user: string }; Returns: string }
      dm_delete_message: { Args: { p_message: string }; Returns: undefined }
      dm_hide_thread: { Args: { p_thread: string }; Returns: undefined }
      dm_mark_read: { Args: { p_thread: string }; Returns: undefined }
      dm_my_blocks: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          blocked_at: string
          user_id: string
          username: string
        }[]
      }
      dm_my_threads: {
        Args: Record<PropertyKey, never>
        Returns: {
          last_at: string
          last_body: string
          last_from_me: boolean
          muted: boolean
          other_avatar_url: string
          other_id: string
          other_username: string
          status: string
          thread_id: string
          unread: boolean
        }[]
      }
      dm_purge_expired: { Args: Record<PropertyKey, never>; Returns: number }
      dm_report_message: {
        Args: { p_message: string; p_note?: string; p_reason: string }
        Returns: undefined
      }
      dm_resolve_report: { Args: { p_report: string }; Returns: undefined }
      dm_send: { Args: { p_body: string; p_user: string }; Returns: string }
      dm_set_muted: {
        Args: { p_muted: boolean; p_thread: string }
        Returns: undefined
      }
      dm_set_settings: {
        Args: { p_league: boolean; p_pro_tipster: boolean }
        Returns: undefined
      }
      admin_dm_overview: { Args: never; Returns: Json }
      admin_dm_reports: {
        Args: { p_open?: boolean }
        Returns: {
          created_at: string
          id: string
          note: string | null
          outcome: string | null
          reason: string
          reported_id: string | null
          reported_paused_until: string | null
          reported_username: string | null
          reporter_username: string | null
          reporters_30d: number
          resolved_at: string | null
          resolved_by_username: string | null
          snapshot: string
        }[]
      }
      admin_dm_resolve: {
        Args: { p_days?: number; p_report: string }
        Returns: undefined
      }
      admin_dm_set_enabled: { Args: { p_on: boolean }; Returns: boolean }
      admin_dm_set_pause: {
        Args: { p_days: number; p_user: string }
        Returns: string
      }
      dm_status: { Args: Record<PropertyKey, never>; Returns: Json }
      dm_thread_info: {
        Args: { p_thread: string }
        Returns: {
          muted: boolean
          other_avatar_url: string
          other_id: string
          other_username: string
          status: string
        }[]
      }
      dm_thread_messages: {
        Args: { p_before?: string; p_thread: string }
        Returns: {
          body: string
          created_at: string
          id: string
          mine: boolean
          sender_id: string
        }[]
      }
      dm_thread_with: { Args: { p_user: string }; Returns: string }
      dm_unblock: { Args: { p_user: string }; Returns: undefined }
      dm_unread_count: { Args: Record<PropertyKey, never>; Returns: number }
      duel_check_picks: { Args: { p_picks: Json }; Returns: string[] }
      duel_check_stake: {
        Args: { p_stake: number; p_user: string }
        Returns: undefined
      }
      duel_config: { Args: Record<PropertyKey, never>; Returns: Json }
      duel_detail: { Args: { p_duel: string }; Returns: Json }
      duel_leaderboard: {
        Args: { p_days?: number; p_limit?: number }
        Returns: {
          draws: number
          founding_number: number
          is_ai_participant: boolean
          losses: number
          played: number
          points_won: number
          username: string
          wins: number
          xp: number
        }[]
      }
      duel_notify: {
        Args: {
          p_message: string
          p_title: string
          p_url: string
          p_user: string
        }
        Returns: undefined
      }
      duel_refund: {
        Args: {
          p_duel: Omit<
            Database["public"]["Tables"]["duels"]["Row"],
            Database["public"]["Tables"]["duels"]["ComputedFields"]
          >
          p_reason: string
          p_user: string
        }
        Returns: undefined
      }
      duel_vote_totals: { Args: { p_duel: string }; Returns: Json }
      duels_feed: {
        Args: { p_fixture?: string; p_limit?: number; p_scope: string }
        Returns: Json
      }
      duels_to_settle: {
        Args: Record<PropertyKey, never>
        Returns: {
          away_score: number
          duel_id: string
          fixture_status: string
          home_score: number
          market: string
          selection: string
          user_id: string
        }[]
      }
      email_outbox_claim: {
        Args: { p_limit: number }
        Returns: {
          attempts: number
          body: string
          campaign_id: string | null
          claimed_at: string | null
          created_at: string
          created_by: string | null
          event_key: string | null
          id: string
          kind: string
          last_error: string | null
          not_before: string
          priority: number
          sent_at: string | null
          status: string
          subject: string
          to_email: string | null
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "email_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      email_outbox_release: { Args: { p_ids: string[] }; Returns: number }
      end_lapsed_pro: { Args: Record<PropertyKey, never>; Returns: number }
      enqueue_followed_team_matchday_notifications: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      enqueue_personalized_notification: {
        Args: {
          p_category: string
          p_email_body?: string
          p_email_subject?: string
          p_event_key: string
          p_event_type: string
          p_message: string
          p_payload?: Json
          p_scheduled_at?: string
          p_target_url?: string
          p_title: string
          p_user_id: string
        }
        Returns: string
      }
      expire_duels: { Args: Record<PropertyKey, never>; Returns: number }
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json }
      export_my_pfie_learning_data: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fantasy_admin_access: { Args: Record<PropertyKey, never>; Returns: Json }
      fantasy_admin_add_member: {
        Args: { p_username: string }
        Returns: undefined
      }
      fantasy_admin_answer_report: {
        Args: { p_reply: string; p_report: string; p_status: string }
        Returns: undefined
      }
      fantasy_admin_cancel_round: {
        Args: { p_round: string }
        Returns: undefined
      }
      fantasy_admin_clear_tests: {
        Args: { p_sport: string }
        Returns: undefined
      }
      fantasy_admin_correct: {
        Args: {
          p_action: string
          p_event: Json
          p_fixture: string
          p_reason: string
        }
        Returns: undefined
      }
      fantasy_admin_manage: { Args: Record<PropertyKey, never>; Returns: Json }
      fantasy_admin_message: {
        Args: { p_message: string; p_title: string; p_to: string }
        Returns: number
      }
      fantasy_admin_move_round: {
        Args: { p_at: string; p_rest?: boolean; p_round: string }
        Returns: undefined
      }
      fantasy_admin_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fantasy_admin_quick_cup: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      fantasy_admin_quick_sprint: {
        Args: { p_sport?: string }
        Returns: string
      }
      fantasy_admin_remove_member: {
        Args: { p_user: string }
        Returns: undefined
      }
      fantasy_admin_remove_squad: {
        Args: { p_reason: string; p_sport: string; p_user: string }
        Returns: undefined
      }
      fantasy_admin_round: { Args: { p_round: string }; Returns: Json }
      fantasy_admin_set_badge: {
        Args: { p_badge: string; p_on: boolean; p_username: string }
        Returns: undefined
      }
      fantasy_admin_set_block: {
        Args: { p_on: boolean; p_reason?: string; p_username: string }
        Returns: undefined
      }
      fantasy_admin_set_club: {
        Args: { p_city: string; p_code: string; p_name: string; p_slug: string }
        Returns: undefined
      }
      fantasy_admin_set_contest: {
        Args: { p_kind: string; p_on: boolean }
        Returns: undefined
      }
      fantasy_admin_set_group: {
        Args: { p_group: string; p_on: boolean }
        Returns: undefined
      }
      fantasy_admin_set_league: {
        Args: { p_league: string; p_on: boolean }
        Returns: undefined
      }
      fantasy_admin_set_open: { Args: { p_open: boolean }; Returns: undefined }
      fantasy_admin_set_paused: {
        Args: { p_paused: boolean }
        Returns: undefined
      }
      fantasy_admin_set_player: {
        Args: {
          p_name: string
          p_price: number
          p_shirt: number
          p_slug: string
        }
        Returns: undefined
      }
      fantasy_admin_set_sport: {
        Args: { p_sport: string; p_state: string }
        Returns: undefined
      }
      fantasy_admin_start_season: {
        Args: { p_clear_tests?: boolean; p_first: string; p_sport: string }
        Returns: number
      }
      fantasy_cup: { Args: { p_cup?: string }; Returns: Json }
      fantasy_engine_pending: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fantasy_engine_store: {
        Args: {
          p_away: number
          p_engine: string
          p_events: Json
          p_fixture: string
          p_home: number
        }
        Returns: undefined
      }
      fantasy_home: { Args: { p_sport?: string }; Returns: Json }
      fantasy_home_extras: { Args: Record<PropertyKey, never>; Returns: Json }
      fantasy_is_open: { Args: Record<PropertyKey, never>; Returns: boolean }
      fantasy_join_cup: { Args: Record<PropertyKey, never>; Returns: string }
      fantasy_join_sprint: { Args: { p_sport?: string }; Returns: string }
      fantasy_league: { Args: { p_league: string }; Returns: Json }
      fantasy_market: { Args: { p_sport?: string }; Returns: Json }
      fantasy_my_access: { Args: Record<PropertyKey, never>; Returns: Json }
      fantasy_my_badges: { Args: Record<PropertyKey, never>; Returns: Json }
      fantasy_my_leagues: { Args: Record<PropertyKey, never>; Returns: Json }
      fantasy_open_extras: { Args: Record<PropertyKey, never>; Returns: string[] }
      fantasy_open_sports: { Args: Record<PropertyKey, never>; Returns: string[] }
      fantasy_report_round: {
        Args: { p_message: string; p_round: string }
        Returns: undefined
      }
      fantasy_round: { Args: { p_round: string }; Returns: Json }
      fantasy_save_squad: {
        Args: { p_captain: string; p_players: string[] }
        Returns: undefined
      }
      fantasy_season_table: {
        Args: { p_season?: number; p_sport?: string }
        Returns: Json
      }
      fantasy_set_league: {
        Args: { p_league: string; p_on: boolean }
        Returns: undefined
      }
      festive_campaign_public: {
        Args: Record<PropertyKey, never>
        Returns: {
          ends_at: string
          giveaway_open: boolean
          invite_code: string
          members: number
          min_picks: number
          name: string
          prize_label: string
          prize_options: string[]
          prize_value_cap_rand: number
          starts_at: string
          tier2_members: number
          tier3_members: number
        }[]
      }
      festive_league_public: {
        Args: Record<PropertyKey, never>
        Returns: {
          ends_at: string
          invite_code: string
          members: number
          name: string
          starts_at: string
        }[]
      }
      fixture_pick_points: {
        Args: {
          p_away: string
          p_competition: string
          p_home: string
          p_sport: string
        }
        Returns: number
      }
      fixture_prices: {
        Args: { p_fixture_ids: string[] }
        Returns: {
          covers: string[]
          fixture_id: string
          priced_at: string
          prices: Json
          source: string
        }[]
      }
      follow_requires_approval: { Args: { p_user: string }; Returns: boolean }
      founding_campaign_recipients: {
        Args: { p_campaign: string }
        Returns: {
          is_member: boolean
          recipient_email: string
          recipient_name: string
        }[]
      }
      founding_free_balance: { Args: { p_user: string }; Returns: number }
      founding_launch_recipients: {
        Args: { p_campaign: string }
        Returns: {
          is_member: boolean
          recipient_email: string
          recipient_name: string
        }[]
      }
      founding_spots_held: { Args: Record<PropertyKey, never>; Returns: number }
      founding_spots_taken: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      founding_welcome_recipients: {
        Args: Record<PropertyKey, never>
        Returns: {
          recipient_email: string
          recipient_name: string
        }[]
      }
      gen_invite_code: { Args: Record<PropertyKey, never>; Returns: string }
      get_fantasy_draft_room: { Args: { p_league: string }; Returns: Json }
      get_fantasy_league_rules: { Args: { p_league: string }; Returns: Json }
      giveaway_entries_calc: {
        Args: { p_giveaway: string }
        Returns: {
          best_league_size: number
          entries: number
          excluded: boolean
          settled_picks: number
          user_id: string
          username: string
        }[]
      }
      giveaway_public: {
        Args: Record<PropertyKey, never>
        Returns: {
          min_picks: number
          month_start: string
          prize_label: string
          prize_options: string[]
          prize_value_cap_rand: number
          tier2_members: number
          tier3_members: number
        }[]
      }
      giveaway_referral_count: { Args: { p_user: string }; Returns: number }
      giveaway_voucher_label: { Args: { p_choice: string }; Returns: string }
      giveaway_voucher_list: { Args: { p_options: string[] }; Returns: string }
      grant_annual_pass_pro: { Args: { p_user: string }; Returns: undefined }
      grant_credit_purchase: {
        Args: {
          p_amount_cents: number
          p_order: string
          p_pf_payment_id: string
        }
        Returns: string
      }
      grant_founding_monthly_credits: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      grant_member_badge: {
        Args: {
          p_by: string
          p_detail: Json
          p_key: string
          p_league: string
          p_period: string
          p_rank: number
          p_source: string
          p_user: string
        }
        Returns: boolean
      }
      grant_pro_payment: {
        Args: {
          p_amount_cents: number
          p_pf_payment_id: string
          p_sub: string
          p_token: string
        }
        Returns: string
      }
      grant_staff_admin: { Args: { p_user: string }; Returns: boolean }
      has_entitlement: {
        Args: { p_entitlement: string; p_user: string }
        Returns: boolean
      }
      identity_expired_documents: {
        Args: Record<PropertyKey, never>
        Returns: {
          document_path: string
          user_id: string
        }[]
      }
      ingest_verified_pfie_observations_to_team_results: {
        Args: { p_competition_key: string; p_match_date?: string }
        Returns: number
      }
      insert_team_results: { Args: { p_rows: Json }; Returns: number }
      invitable_followees: {
        Args: { p_league: string }
        Returns: {
          avatar_url: string
          user_id: string
          username: string
        }[]
      }
      invite_to_league: {
        Args: { p_invitee: string; p_league: string }
        Returns: string
      }
      invoke_cron:
        | { Args: { p_path: string }; Returns: undefined }
        | { Args: { p_path: string; p_timeout_ms: number }; Returns: undefined }
      is_ad_free: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_ambassador: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_founding_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_league_member: { Args: { p_league: string }; Returns: boolean }
      is_puntr_access_allowed: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_staff_email: { Args: { p_email: string }; Returns: boolean }
      join_league: {
        Args: { p_code: string; p_ref?: string; p_utm?: Json }
        Returns: string
      }
      kickoff_quests_sync: { Args: Record<PropertyKey, never>; Returns: number }
      kickoff_quests_sync_user: { Args: { p_user: string }; Returns: number }
      launch_at: { Args: Record<PropertyKey, never>; Returns: string }
      launch_audience: {
        Args: Record<PropertyKey, never>
        Returns: {
          email_address: string
          full_name: string
          joined_at: string
          marketing_ok: boolean
          phone_number: string
          reserved: boolean
          signed_up: boolean
          unsubscribed: boolean
        }[]
      }
      launch_recipients: {
        Args: { p_wave: number }
        Returns: {
          recipient_email: string
          recipient_name: string
        }[]
      }
      league_captain_progress: {
        Args: { p_league: string }
        Returns: {
          expected: number
          joined: number
          joined_48h: number
          moved_at: string
          origin: string
        }[]
      }
      league_fixture_scores: {
        Args: { p_league: string; p_week?: string }
        Returns: {
          away_goals: number
          fixture_id: string
          home_goals: number
          points: number
          user_id: string
          username: string
        }[]
      }
      league_invitations_sent: {
        Args: { p_league: string }
        Returns: {
          id: string
          invited_at: string
          invitee_username: string
          status: string
        }[]
      }
      league_limits: {
        Args: Record<PropertyKey, never>
        Returns: {
          bonus_max_leagues: number
          captained_used: number
          default_max_members: number
          max_captained: number
          max_memberships: number
          memberships_used: number
        }[]
      }
      league_preview: {
        Args: { p_code: string }
        Returns: {
          captain: string
          expected: number
          members: number
          moved: boolean
          name: string
          origin: string
        }[]
      }
      league_score_breakdown: {
        Args: { p_league: string; p_week?: string }
        Returns: {
          exact: number
          goal_diff: number
          result_only: number
          user_id: string
        }[]
      }
      league_score_fixtures: {
        Args: { p_league: string; p_week?: string }
        Returns: {
          away: string
          away_score: number
          competition: string
          counted: boolean
          fixture_id: string
          home: string
          home_score: number
          kickoff_at: string
          my_away: number
          my_home: number
          my_points: number
          status: string
        }[]
      }
      league_scores_core: {
        Args: { p_league: string; p_week?: string }
        Returns: {
          accuracy: number
          avatar_url: string
          correct: number
          picks_settled: number
          points: number
          ranked: boolean
          user_id: string
          username: string
        }[]
      }
      league_scores_range: {
        Args: { p_from?: string; p_league: string; p_to?: string }
        Returns: {
          accuracy: number
          avatar_url: string
          correct: number
          picks_settled: number
          points: number
          ranked: boolean
          user_id: string
          username: string
        }[]
      }
      league_standings: {
        Args: { p_league: string; p_week?: string }
        Returns: {
          accuracy: number
          avatar_url: string
          correct: number
          picks_settled: number
          points: number
          ranked: boolean
          user_id: string
          username: string
        }[]
      }
      leagues_purge_deleted: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      leave_league: { Args: { p_league: string }; Returns: undefined }
      list_rewards: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          description: string
          id: string
          in_stock: boolean
          kind: string
          points_cost: number
          sponsor: string
          title: string
        }[]
      }
      live_scores_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      log_admin_action: {
        Args: {
          p_action: string
          p_detail: Json
          p_target: string
          p_target_user: string
        }
        Returns: undefined
      }
      log_application_event: {
        Args: {
          p_event: string
          p_properties?: Json
          p_route?: string
          p_session_id?: string
          p_utm_campaign?: string
          p_utm_content?: string
          p_utm_medium?: string
          p_utm_source?: string
          p_utm_term?: string
          p_visitor: string
        }
        Returns: undefined
      }
      log_campaign_event: {
        Args: {
          p_detail?: string
          p_event: string
          p_path?: string
          p_utm_campaign?: string
          p_utm_content?: string
          p_utm_medium?: string
          p_utm_source?: string
          p_utm_term?: string
          p_visitor: string
        }
        Returns: undefined
      }
      log_campaign_event_v2: {
        Args: {
          p_detail?: string
          p_event: string
          p_path?: string
          p_properties?: Json
          p_utm_campaign?: string
          p_utm_content?: string
          p_utm_medium?: string
          p_utm_source?: string
          p_utm_term?: string
          p_visitor: string
        }
        Returns: undefined
      }
      log_partner_action: {
        Args: { p_action: string; p_detail?: Json; p_partner: string }
        Returns: undefined
      }
      market_board: { Args: { p_month?: string }; Returns: Json }
      market_close_week: { Args: { p_start: string }; Returns: Json }
      market_features: { Args: Record<PropertyKey, never>; Returns: Json }
      market_moves: { Args: Record<PropertyKey, never>; Returns: Json }
      market_my_alerts: { Args: Record<PropertyKey, never>; Returns: Json }
      market_my_calls: { Args: { p_fixture_id?: string }; Returns: Json }
      market_my_week: { Args: { p_start: string }; Returns: Json }
      market_save_alerts: {
        Args: { p_enabled: boolean; p_points: number; p_scope: string }
        Returns: undefined
      }
      market_tick: { Args: { p_rows: Json }; Returns: Json }
      market_week: { Args: { p_start?: string }; Returns: Json }
      member_can_transact: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["profiles"]["Row"],
            Database["public"]["Tables"]["profiles"]["ComputedFields"]
          >
        }
        Returns: string
      }
      member_follow_counts: {
        Args: { p_user_id: string }
        Returns: {
          followers: number
          following: number
        }[]
      }
      member_may_redeem: { Args: { p_user: string }; Returns: boolean }
      mfa_ok: { Args: Record<PropertyKey, never>; Returns: boolean }
      mvp_open: { Args: Record<PropertyKey, never>; Returns: boolean }
      mvp_status: { Args: Record<PropertyKey, never>; Returns: Json }
      my_account_state: { Args: Record<PropertyKey, never>; Returns: Json }
      my_ambassador_dashboard: {
        Args: { p_from?: string; p_to?: string }
        Returns: Json
      }
      my_ambassador_payout_minimum: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      my_competition_rank: {
        Args: { p_competition?: string; p_period?: string }
        Returns: {
          accuracy: number
          avatar_url: string
          correct: number
          points: number
          rank: number
          settled: number
          username: string
        }[]
      }
      my_follow_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          follower_id: string
          requested_at: string
          username: string
        }[]
      }
      my_giveaway_referral_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      my_giveaway_win: { Args: Record<PropertyKey, never>; Returns: Json }
      my_league_invitations: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          invited_at: string
          inviter_avatar_url: string
          inviter_username: string
          league_id: string
          league_name: string
          members: number
        }[]
      }
      my_pro_allowance: { Args: Record<PropertyKey, never>; Returns: Json }
      my_puntpoints: { Args: Record<PropertyKey, never>; Returns: number }
      my_referral_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          joined: number
          signed_up: number
        }[]
      }
      my_referral_offer: { Args: { p_offer?: string }; Returns: Json }
      my_referral_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          next_threshold: number
          next_title: string
          pending: number
          qualified: number
          reversed: number
          signed_up: number
          vested: number
        }[]
      }
      my_tipster_support: { Args: Record<PropertyKey, never>; Returns: Json }
      my_wallet: { Args: Record<PropertyKey, never>; Returns: Json }
      my_wallet_history: {
        Args: { p_before?: string; p_limit?: number }
        Returns: {
          amount: number
          at: string
          currency: string
          description: string
          kind: string
        }[]
      }
      next_founding_number: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      notification_next_delivery_at: {
        Args: { p_requested_at?: string; p_user_id: string }
        Returns: string
      }
      odds_market_quotes: {
        Args: { p_fixture_ids: string[] }
        Returns: {
          ask: number
          ask_size: number
          bid: number
          bid_size: number
          fixture_id: string
          observed_at: string
          selection_key: string
        }[]
      }
      odds_unverified_threshold: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      partner_ingest: {
        Args: { p_key_hash: string; p_records: Json }
        Returns: Json
      }
      partner_portal: { Args: { p_from: string; p_to: string }; Returns: Json }
      payments_enabled: { Args: Record<PropertyKey, never>; Returns: boolean }
      pending_result_fixtures: {
        Args: Record<PropertyKey, never>
        Returns: {
          away: string
          fixture_id: string
          home: string
          kickoff_at: string
          pending: number
          status: string
        }[]
      }
      pending_settlement_result_fixtures: {
        Args: Record<PropertyKey, never>
        Returns: {
          away: string
          competition: string
          fixture_id: string
          home: string
          kickoff_at: string
          pending: number
          provider: string
          provider_ref: string
        }[]
      }
      pending_settlements: {
        Args: Record<PropertyKey, never>
        Returns: {
          away_score: number
          home_score: number
          line: number
          market: string
          odds: number
          prediction_id: string
          selection: string
          sport: string
          status: string
        }[]
      }
      pfie_prune_learning_subject_maps: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      pfie_unreconciled_finished_fixtures: {
        Args: { p_limit?: number; p_lookback_days?: number }
        Returns: {
          accepted_publishers: number
          attempts: number
          away: string
          away_score: number
          competition: string
          competition_key: string
          fixture_id: string
          home: string
          home_score: number
          kickoff_at: string
        }[]
      }
      point_rules_public: {
        Args: Record<PropertyKey, never>
        Returns: {
          cap_per_day: number
          cap_per_month: number
          code: string
          points: number
          title: string
        }[]
      }
      popup_event: {
        Args: { p_event: string; p_key: string; p_signed_in?: boolean }
        Returns: undefined
      }
      popup_settings_public: {
        Args: Record<PropertyKey, never>
        Returns: {
          audience: string
          cooldown_hours: number
          delay_seconds: number
          description: string | null
          enabled: boolean
          ends_at: string | null
          exclude_paths: string[]
          frequency: string
          key: string
          label: string
          max_per_day: number
          paths: string[]
          priority: number
          starts_at: string | null
          updated_at: string
          updated_by: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "popup_settings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      practice_award: {
        Args: { p_ref: string; p_rule: string; p_user: string }
        Returns: number
      }
      practice_balance: { Args: Record<PropertyKey, never>; Returns: number }
      practice_can_access: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      practice_crowd: {
        Args: { p_season: string }
        Returns: {
          away: number
          draw: number
          fixture_id: string
          home: number
        }[]
      }
      practice_demo_wallet: { Args: Record<PropertyKey, never>; Returns: Json }
      practice_leaderboard: {
        Args: { p_limit?: number }
        Returns: {
          graduate: boolean
          is_me: boolean
          points: number
          rank: number
          settled: number
          units: number
          username: string
          won: number
        }[]
      }
      practice_post_pick: {
        Args: {
          p_confidence: number
          p_fixture: string
          p_market: string
          p_selection: string
        }
        Returns: {
          confidence: number
          created_at: string
          fixture_id: string
          id: string
          market: string
          odds: number
          result: string | null
          selection: string
          settled_at: string | null
          units: number | null
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "practice_predictions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      practice_redeem_demo: {
        Args: { p_reward: string }
        Returns: {
          created_at: string
          demo_code: string
          id: string
          points: number
          reward_id: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "practice_redemptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      practice_spend_credits: {
        Args: { p_feature: string; p_ref: string }
        Returns: Json
      }
      practice_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          enabled: boolean
          is_founding: boolean
        }[]
      }
      process_tipster_periods: { Args: { p_limit?: number }; Returns: number }
      profile_badges: {
        Args: { p_username: string }
        Returns: {
          badge_key: string
          best_rank: number
          icon: string
          last_awarded_at: string
          tier: string
          times: number
        }[]
      }
      provision_ai_community_member: {
        Args: {
          p_display_name: string
          p_persona_key: string
          p_user_id: string
          p_username: string
        }
        Returns: number
      }
      prune_cron_job_run_details: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      public_league: {
        Args: { p_key: string }
        Returns: {
          competitions: string[]
          ends_at: string
          invite_code: string
          members: number
          name: string
          starts_at: string
        }[]
      }
      public_league_standings: {
        Args: { p_key: string; p_limit?: number; p_week?: string }
        Returns: {
          accuracy: number
          avatar_url: string
          correct: number
          picks_settled: number
          points: number
          rank: number
          username: string
        }[]
      }
      public_pro_badge: { Args: { p_user: string }; Returns: boolean }
      publish_ai_community_post: {
        Args: {
          p_activity_date: string
          p_activity_type: string
          p_body: string
          p_category: string
          p_parent_id?: string
          p_persona_key: string
          p_target_post_id?: string
          p_title: string
        }
        Returns: string
      }
      publish_ai_pick: {
        Args: {
          p_fixture_id: string
          p_market: string
          p_persona_key: string
          p_probability: number
          p_selection: string
        }
        Returns: string
      }
      publish_slip: {
        Args: { p_confidence?: number; p_slip: string }
        Returns: Json
      }
      punt_ai_claim: {
        Args: { p_cache_key: string; p_mode: string; p_user: string }
        Returns: string
      }
      puntpicks_assisted: {
        Args: { p_prediction_ids: string[] }
        Returns: string[]
      }
      puntpicks_deliver: { Args: { p_run: string }; Returns: Json }
      puntpicks_deliver_as: {
        Args: { p_run: string; p_user: string }
        Returns: Json
      }
      puntpoints_balance: { Args: { p_user: string }; Returns: number }
      puntpoints_transferable: { Args: { p_user: string }; Returns: number }
      purge_old_campaign_events: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      quest_auto_done: {
        Args: { p_code: string; p_user: string }
        Returns: boolean
      }
      quest_award: {
        Args: { p_code: string; p_reviewer?: string; p_user: string }
        Returns: number
      }
      quest_claim_device: { Args: { p_code: string }; Returns: number }
      quest_consent: {
        Args: { p_purpose: string; p_user: string }
        Returns: boolean
      }
      quest_evidence_purge: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      quest_member_ok: { Args: { p_user: string }; Returns: boolean }
      quest_start: { Args: { p_code: string }; Returns: undefined }
      quest_submit: {
        Args: { p_code: string; p_evidence: string }
        Returns: string
      }
      quests_sync: { Args: Record<PropertyKey, never>; Returns: number }
      quote_stacked_pick: {
        Args: { p_fixture_id: string; p_legs: Json }
        Returns: Json
      }
      reconcile_verified_standings_deltas: {
        Args: { p_competition_key: string }
        Returns: number
      }
      reconcile_verified_standings_score_corrections: {
        Args: { p_competition_key: string }
        Returns: number
      }
      record_ad_event: {
        Args: {
          p_creative: string
          p_kind: string
          p_partner: string
          p_placement: string
        }
        Returns: undefined
      }
      record_ad_event_v2: {
        Args: {
          p_creative: string
          p_event_key?: string
          p_kind: string
          p_partner: string
          p_placement: string
          p_visitor?: string
        }
        Returns: undefined
      }
      record_ambassador_click: {
        Args: { p_code: string; p_path?: string; p_visitor?: string }
        Returns: string
      }
      record_consent: {
        Args: {
          p_granted: boolean
          p_notice_version: string
          p_purpose: string
          p_source: string
        }
        Returns: undefined
      }
      record_payment_receipt: {
        Args: {
          p_amount_cents: number
          p_credits: number
          p_item: string
          p_paid_at: string
          p_provider_ref: string
          p_ref: string
          p_source: string
          p_user: string
        }
        Returns: string
      }
      record_signup_attribution: {
        Args: { p_first: Json; p_last: Json }
        Returns: undefined
      }
      record_signup_attribution_server: {
        Args: { p_device: string; p_payload: Json; p_user: string }
        Returns: undefined
      }
      record_sync: {
        Args: {
          p_error: string
          p_job: string
          p_meta: Json
          p_ok: boolean
          p_scope: string
        }
        Returns: undefined
      }
      redeem_reward: {
        Args: { p_reward: string }
        Returns: {
          admin_id: string | null
          created_at: string
          id: string
          note: string | null
          points: number
          reward_id: string
          status: string
          updated_at: string
          user_id: string
          voucher_code: string | null
        }
        SetofOptions: {
          from: "*"
          to: "redemptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reference_odds: {
        Args: { p_fixture_ids: string[] }
        Returns: {
          captured_at: string
          fixture_id: string
          market: string
          price: number
          selection: string
        }[]
      }
      referral_offer_announce: { Args: { p_offer: string }; Returns: number }
      referral_offer_count: {
        Args: { p_offer: string; p_user: string }
        Returns: number
      }
      referral_offer_friends: {
        Args: { p_offer: string; p_user: string }
        Returns: {
          friend_id: string
          joined_at: string
          username: string
          via: string
        }[]
      }
      referral_offer_fulfil: { Args: { p_offer?: string }; Returns: number }
      referral_offer_voucher_label: {
        Args: { p_choice: string }
        Returns: string
      }
      regenerate_invite: { Args: { p_league: string }; Returns: string }
      replace_standings: {
        Args: {
          p_competition: string
          p_key: string
          p_rows: Json
          p_season: string
          p_source_domain: string
          p_source_url: string
        }
        Returns: number
      }
      request_responsible_play_reinstatement: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      reserve_ambassador_discount: {
        Args: { p_code: string; p_sub: string; p_user: string }
        Returns: Json
      }
      reserve_synthetic_budget: {
        Args: {
          p_estimated_usd: number
          p_experiment_id: string
          p_operation: string
          p_provider: string
          p_request_key: string
        }
        Returns: boolean
      }
      resolve_marketing_link: {
        Args: { p_code: string }
        Returns: {
          destination: string
          link_id: string
          utm_campaign: string
          utm_content: string
          utm_medium: string
          utm_source: string
          utm_term: string
        }[]
      }
      respond_league_invitation: {
        Args: { p_accept: boolean; p_id: string }
        Returns: string
      }
      revert_puntpoints_reward_cost_promo: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      reward_setting: { Args: { p_key: string }; Returns: boolean }
      rewards_catalogue: {
        Args: Record<PropertyKey, never>
        Returns: {
          available: boolean
          available_from: string
          category: string
          code: string
          description: string
          face_value_cents: number
          fulfilment: string
          funded_by: string
          id: string
          in_stock: boolean
          kind: string
          points_cost: number
          sponsor: string
          sponsor_url: string
          terms: string
          title: string
        }[]
      }
      rewards_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          points_enabled: boolean
          rewards_enabled: boolean
        }[]
      }
      save_fantasy_draft_setup: {
        Args: {
          p_format: string
          p_league: string
          p_order: string[]
          p_pick_seconds: number
          p_scheduled_at: string
          p_sport: string
        }
        Returns: string
      }
      save_fantasy_league_rules: {
        Args: { p_league: string; p_sport: string }
        Returns: Json
      }
      save_score_pick: {
        Args: { p_away: number; p_fixture: string; p_home: number }
        Returns: boolean
      }
      score_mode_open: { Args: Record<PropertyKey, never>; Returns: boolean }
      score_pick_context: {
        Args: { p_fixture: string }
        Returns: {
          league_id: string
          league_name: string
          my_away: number
          my_home: number
        }[]
      }
      score_pick_points: {
        Args: {
          p_away: number
          p_final_away: number
          p_final_home: number
          p_home: number
        }
        Returns: number
      }
      score_picks_due: {
        Args: Record<PropertyKey, never>
        Returns: {
          league_id: string
          league_name: string
          missing: number
        }[]
      }
      season_result_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          competition: string
          results: number
        }[]
      }
      seed_ai_open_duels: { Args: { p_target?: number }; Returns: number }
      set_fantasy_draft_preferences: {
        Args: { p_autopick: boolean; p_draft: string; p_queue?: string[] }
        Returns: undefined
      }
      set_league_scoring_mode: {
        Args: { p_competitions?: string[]; p_league: string; p_mode: string }
        Returns: {
          archived_at: string | null
          competitions: string[] | null
          created_at: string
          deleted_at: string | null
          ends_at: string | null
          expected_members: number | null
          id: string
          invite_code: string
          max_members: number
          moved_at: string | null
          name: string
          origin: string
          owner_id: string
          public_key: string | null
          scoring_mode: string
          season_key: string
          slug: string
          starts_at: string
        }
        SetofOptions: {
          from: "*"
          to: "leagues"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_pro_subscription_status: {
        Args: { p_status: string; p_sub: string }
        Returns: string
      }
      set_team_follow: {
        Args: {
          p_follow: boolean
          p_source?: string
          p_sport: string
          p_team_key: string
          p_team_name: string
        }
        Returns: boolean
      }
      set_tipster_support: {
        Args: { p_on: boolean; p_subscription: string }
        Returns: string
      }
      setting_bool: {
        Args: { p_default: boolean; p_key: string }
        Returns: boolean
      }
      setting_int: {
        Args: { p_default: number; p_key: string }
        Returns: number
      }
      settle_duel: {
        Args: { p_duel: string; p_results: Json; p_void: boolean }
        Returns: string
      }
      settle_pending_stacked_picks: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      settle_stacked_pick_fixture: {
        Args: { p_fixture_id: string }
        Returns: number
      }
      settle_synthetic_budget: {
        Args: {
          p_failed?: boolean
          p_provider_request_id?: string
          p_request_key: string
          p_settled_usd?: number
        }
        Returns: boolean
      }
      settlement_sla: {
        Args: { p_days?: number }
        Returns: {
          away: string
          away_score: number
          competition: string
          first_settled_at: string
          fixture_id: string
          home: string
          home_score: number
          kickoff_at: string
          last_settled_at: string
          picks: number
          settled: number
          status: string
        }[]
      }
      slip_access: { Args: { p_user: string }; Returns: Json }
      slip_detail: { Args: { p_slip: string }; Returns: Json }
      slips_feed: { Args: { p_limit?: number; p_scope: string }; Returns: Json }
      spend_credits: {
        Args: { p_feature: string; p_ref: string }
        Returns: Json
      }
      start_responsible_play_restriction: {
        Args: { p_duration: number; p_kind: string }
        Returns: string
      }
      submit_giveaway_referral_entry: {
        Args: { p_platform: string; p_proof: string }
        Returns: Json
      }
      submit_identity_document: { Args: { p_path: string }; Returns: Json }
      submit_privacy_request: {
        Args: { p_details: string; p_email: string; p_kind: string }
        Returns: string
      }
      support_tipster: {
        Args: { p_auto_renew?: boolean; p_plan: string; p_username: string }
        Returns: string
      }
      sync_my_points: { Args: Record<PropertyKey, never>; Returns: number }
      team_follower_counts: {
        Args: { p_sport?: string }
        Returns: {
          followers: number
          team_key: string
        }[]
      }
      tipster_alert: {
        Args: {
          p_cta: string
          p_email_body: string
          p_email_subject: string
          p_key: string
          p_message: string
          p_title: string
          p_type: string
          p_url: string
          p_user: string
        }
        Returns: string
      }
      tipster_breakdown: {
        Args: { p_tipster: string; p_unlock?: boolean }
        Returns: Json
      }
      tipster_check_hold: {
        Args: { p_amount: number; p_user: string }
        Returns: undefined
      }
      tipster_check_unlock: { Args: { p_user: string }; Returns: string }
      tipster_email_footer: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      tipster_fee_for: {
        Args: { p_amount: number; p_tipster: string }
        Returns: number
      }
      tipster_is_verified: { Args: { p_user: string }; Returns: boolean }
      tipster_notify: {
        Args: {
          p_message: string
          p_title: string
          p_url: string
          p_user: string
        }
        Returns: undefined
      }
      tipster_plan_interval: { Args: { p_plan: string }; Returns: string }
      tipster_resolve_charge: {
        Args: { p_charge: string; p_pay: boolean; p_reason: string }
        Returns: undefined
      }
      tipster_setting_numeric: {
        Args: { p_default: number; p_key: string }
        Returns: number
      }
      tipster_spent_30d: { Args: { p_user: string }; Returns: number }
      tipster_streak: { Args: { p_user: string }; Returns: Json }
      tipster_streak_alert: {
        Args: { p_streak: Json; p_user: string }
        Returns: undefined
      }
      tipster_support_card: { Args: { p_username: string }; Returns: Json }
      tipster_target: { Args: { p_user: string }; Returns: number }
      top_supported_tipsters: { Args: { p_limit?: number }; Returns: Json }
      transfer_puntpoints: {
        Args: { p_note?: string; p_points: number; p_to_username: string }
        Returns: Json
      }
      unlock_match_writeup: { Args: { p_fixture: string }; Returns: Json }
      unlock_past_meetings: {
        Args: { p_fixture: string; p_pair: string }
        Returns: Json
      }
      update_my_username: { Args: { p_username: string }; Returns: string }
      update_tipster_settings: {
        Args: {
          p_accepting: boolean
          p_pitch: string
          p_price_month: number
          p_price_pick: number
          p_price_week: number
        }
        Returns: Json
      }
      username_available: { Args: { p_username: string }; Returns: boolean }
      vest_referrals: { Args: Record<PropertyKey, never>; Returns: number }
      vote_duel: { Args: { p_duel: string; p_side: string }; Returns: Json }
      withdraw_duel: { Args: { p_duel: string }; Returns: string }
      write_chain_head: {
        Args: { p_day: string }
        Returns: {
          head_day: string
          head_hash: string
          head_pick_count: number
        }[]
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
