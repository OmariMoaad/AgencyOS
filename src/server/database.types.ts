
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "advertising_accounts": {
                  Row: {
                    "created_at": string,"external_id": string,"id": string,"name": string,"organization_id": string,"platform": Database["public"]['Enums']["ad_platform"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"external_id": string,"id"?: string,"name": string,"organization_id": string,"platform": Database["public"]['Enums']["ad_platform"]
                  }
                  Update: {
                    "created_at"?: string,"external_id"?: string,"id"?: string,"name"?: string,"organization_id"?: string,"platform"?: Database["public"]['Enums']["ad_platform"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "advertising_accounts_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"alerts": {
                  Row: {
                    "created_at": string,"dedupe_key": string,"explanation": string | null,"explanation_mode": string | null,"handled_by": string | null,"id": string,"last_seen_at": string,"link": string | null,"message": string,"metrics": NonNullable<Json>,"organization_id": string,"resolved_at": string | null,"rule_id": string | null,"severity": string,"status": string,"suggested_actions": (string)[],"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dedupe_key": string,"explanation"?: string | null,"explanation_mode"?: string | null,"handled_by"?: string | null,"id"?: string,"last_seen_at"?: string,"link"?: string | null,"message": string,"metrics"?: NonNullable<Json>,"organization_id": string,"resolved_at"?: string | null,"rule_id"?: string | null,"severity": string,"status"?: string,"suggested_actions"?: (string)[],"title": string
                  }
                  Update: {
                    "created_at"?: string,"dedupe_key"?: string,"explanation"?: string | null,"explanation_mode"?: string | null,"handled_by"?: string | null,"id"?: string,"last_seen_at"?: string,"link"?: string | null,"message"?: string,"metrics"?: NonNullable<Json>,"organization_id"?: string,"resolved_at"?: string | null,"rule_id"?: string | null,"severity"?: string,"status"?: string,"suggested_actions"?: (string)[],"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "alerts_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alerts_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alerts_rule_id_fkey"
      columns: ["rule_id"]
isOneToOne: false
      referencedRelation: "business_rules"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"changes": NonNullable<Json>,"created_at": string,"entity_id": string,"entity_type": string,"id": number,"organization_id": string,"summary": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"changes"?: NonNullable<Json>,"created_at"?: string,"entity_id": string,"entity_type": string,"id"?: never,"organization_id": string,"summary"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"changes"?: NonNullable<Json>,"created_at"?: string,"entity_id"?: string,"entity_type"?: string,"id"?: never,"organization_id"?: string,"summary"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_logs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"business_rules": {
                  Row: {
                    "enabled": boolean,"id": string,"name": string,"organization_id": string,"severity": string,"threshold": number,"type": string,"updated_at": string,"window_days": number
                  }
                  ComputedFields: never
                  Insert: {
                    "enabled"?: boolean,"id"?: string,"name": string,"organization_id": string,"severity": string,"threshold": number,"type": string,"updated_at"?: string,"window_days"?: number
                  }
                  Update: {
                    "enabled"?: boolean,"id"?: string,"name"?: string,"organization_id"?: string,"severity"?: string,"threshold"?: number,"type"?: string,"updated_at"?: string,"window_days"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_rules_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"call_analyses": {
                  Row: {
                    "assessment": NonNullable<Json>,"call_id": string,"created_at": string,"id": string,"measurements": NonNullable<Json>,"mode": string,"model": string | null,"organization_id": string,"overall_score": number,"playbook_sources": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "assessment": NonNullable<Json>,"call_id": string,"created_at"?: string,"id"?: string,"measurements": NonNullable<Json>,"mode": string,"model"?: string | null,"organization_id": string,"overall_score": number,"playbook_sources"?: NonNullable<Json>
                  }
                  Update: {
                    "assessment"?: NonNullable<Json>,"call_id"?: string,"created_at"?: string,"id"?: string,"measurements"?: NonNullable<Json>,"mode"?: string,"model"?: string | null,"organization_id"?: string,"overall_score"?: number,"playbook_sources"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "call_analyses_call_id_fkey"
      columns: ["call_id"]
isOneToOne: false
      referencedRelation: "sales_calls"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "call_analyses_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"campaigns": {
                  Row: {
                    "advertising_account_id": string,"created_at": string,"daily_budget": number,"ended_on": string | null,"external_id": string,"id": string,"name": string,"objective": string,"organization_id": string,"platform": Database["public"]['Enums']["ad_platform"],"started_on": string,"status": Database["public"]['Enums']["campaign_status"],"updated_at": string,"utm_campaign": string
                  }
                  ComputedFields: never
                  Insert: {
                    "advertising_account_id": string,"created_at"?: string,"daily_budget": number,"ended_on"?: string | null,"external_id": string,"id"?: string,"name": string,"objective": string,"organization_id": string,"platform": Database["public"]['Enums']["ad_platform"],"started_on": string,"status"?: Database["public"]['Enums']["campaign_status"],"updated_at"?: string,"utm_campaign": string
                  }
                  Update: {
                    "advertising_account_id"?: string,"created_at"?: string,"daily_budget"?: number,"ended_on"?: string | null,"external_id"?: string,"id"?: string,"name"?: string,"objective"?: string,"organization_id"?: string,"platform"?: Database["public"]['Enums']["ad_platform"],"started_on"?: string,"status"?: Database["public"]['Enums']["campaign_status"],"updated_at"?: string,"utm_campaign"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaigns_advertising_account_id_fkey"
      columns: ["advertising_account_id"]
isOneToOne: false
      referencedRelation: "advertising_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaigns_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"contacts": {
                  Row: {
                    "company": string | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"organization_id": string,"phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company"?: string | null,"created_at"?: string,"email"?: string | null,"full_name": string,"id"?: string,"organization_id": string,"phone"?: string | null
                  }
                  Update: {
                    "company"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"organization_id"?: string,"phone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "contacts_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "created_at": string,"id": string,"kind": string,"organization_id": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": string,"organization_id": string,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: string,"organization_id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"deal_activities": {
                  Row: {
                    "author_id": string | null,"body": string,"completed_at": string | null,"created_at": string,"deal_id": string,"due_at": string | null,"id": string,"organization_id": string,"type": Database["public"]['Enums']["activity_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"completed_at"?: string | null,"created_at"?: string,"deal_id": string,"due_at"?: string | null,"id"?: string,"organization_id": string,"type": Database["public"]['Enums']["activity_type"]
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"completed_at"?: string | null,"created_at"?: string,"deal_id"?: string,"due_at"?: string | null,"id"?: string,"organization_id"?: string,"type"?: Database["public"]['Enums']["activity_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "deal_activities_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deal_activities_deal_id_fkey"
      columns: ["deal_id"]
isOneToOne: false
      referencedRelation: "deals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deal_activities_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"deal_stage_history": {
                  Row: {
                    "changed_at": string,"changed_by": string | null,"deal_id": string,"from_stage": Database["public"]['Enums']["deal_stage"] | null,"id": number,"organization_id": string,"to_stage": Database["public"]['Enums']["deal_stage"]
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"changed_by"?: string | null,"deal_id": string,"from_stage"?: Database["public"]['Enums']["deal_stage"] | null,"id"?: never,"organization_id": string,"to_stage": Database["public"]['Enums']["deal_stage"]
                  }
                  Update: {
                    "changed_at"?: string,"changed_by"?: string | null,"deal_id"?: string,"from_stage"?: Database["public"]['Enums']["deal_stage"] | null,"id"?: never,"organization_id"?: string,"to_stage"?: Database["public"]['Enums']["deal_stage"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "deal_stage_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deal_stage_history_deal_id_fkey"
      columns: ["deal_id"]
isOneToOne: false
      referencedRelation: "deals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deal_stage_history_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"deals": {
                  Row: {
                    "closed_at": string | null,"contact_id": string,"created_at": string,"expected_close_date": string | null,"id": string,"last_activity_at": string,"lead_id": string | null,"lost_reason": string | null,"organization_id": string,"owner_id": string | null,"stage": Database["public"]['Enums']["deal_stage"],"stage_changed_at": string,"title": string,"updated_at": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"contact_id": string,"created_at"?: string,"expected_close_date"?: string | null,"id"?: string,"last_activity_at"?: string,"lead_id"?: string | null,"lost_reason"?: string | null,"organization_id": string,"owner_id"?: string | null,"stage"?: Database["public"]['Enums']["deal_stage"],"stage_changed_at"?: string,"title": string,"updated_at"?: string,"value": number
                  }
                  Update: {
                    "closed_at"?: string | null,"contact_id"?: string,"created_at"?: string,"expected_close_date"?: string | null,"id"?: string,"last_activity_at"?: string,"lead_id"?: string | null,"lost_reason"?: string | null,"organization_id"?: string,"owner_id"?: string | null,"stage"?: Database["public"]['Enums']["deal_stage"],"stage_changed_at"?: string,"title"?: string,"updated_at"?: string,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "deals_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deals_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deals_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deals_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"departments": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"organization_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"organization_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"organization_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"document_chunks": {
                  Row: {
                    "chunk_index": number,"content": string,"document_id": string,"embedding": string,"fts": unknown,"heading": string | null,"id": string,"organization_id": string,"page": number | null,"start_seconds": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "chunk_index": number,"content": string,"document_id": string,"embedding": string,"fts"?: never,"heading"?: string | null,"id"?: string,"organization_id": string,"page"?: number | null,"start_seconds"?: number | null
                  }
                  Update: {
                    "chunk_index"?: number,"content"?: string,"document_id"?: string,"embedding"?: string,"fts"?: never,"heading"?: string | null,"id"?: string,"organization_id"?: string,"page"?: number | null,"start_seconds"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_chunks_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "document_chunks_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "allowed_roles": (string)[] | null,"category": string,"created_at": string,"error": string | null,"external_id": string | null,"id": string,"kind": string,"mime_type": string,"organization_id": string,"source_url": string | null,"status": string,"storage_path": string | null,"title": string,"updated_at": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "allowed_roles"?: (string)[] | null,"category"?: string,"created_at"?: string,"error"?: string | null,"external_id"?: string | null,"id"?: string,"kind"?: string,"mime_type": string,"organization_id": string,"source_url"?: string | null,"status"?: string,"storage_path"?: string | null,"title": string,"updated_at"?: string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "allowed_roles"?: (string)[] | null,"category"?: string,"created_at"?: string,"error"?: string | null,"external_id"?: string | null,"id"?: string,"kind"?: string,"mime_type"?: string,"organization_id"?: string,"source_url"?: string | null,"status"?: string,"storage_path"?: string | null,"title"?: string,"updated_at"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"integrations": {
                  Row: {
                    "enabled": boolean,"id": string,"last_synced_at": string | null,"organization_id": string,"provider": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "enabled"?: boolean,"id"?: string,"last_synced_at"?: string | null,"organization_id": string,"provider": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "enabled"?: boolean,"id"?: string,"last_synced_at"?: string | null,"organization_id"?: string,"provider"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "integrations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "attribution": Database["public"]['Enums']["attribution_status"],"attribution_confidence": number,"attribution_reason": string,"campaign_id": string | null,"click_id": string | null,"click_id_type": string | null,"contact_id": string,"created_at": string,"external_id": string | null,"id": string,"landing_url": string | null,"organization_id": string,"self_reported_source": string | null,"source": string,"utm_campaign": string | null,"utm_content": string | null,"utm_medium": string | null,"utm_source": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attribution"?: Database["public"]['Enums']["attribution_status"],"attribution_confidence"?: number,"attribution_reason"?: string,"campaign_id"?: string | null,"click_id"?: string | null,"click_id_type"?: string | null,"contact_id": string,"created_at"?: string,"external_id"?: string | null,"id"?: string,"landing_url"?: string | null,"organization_id": string,"self_reported_source"?: string | null,"source"?: string,"utm_campaign"?: string | null,"utm_content"?: string | null,"utm_medium"?: string | null,"utm_source"?: string | null
                  }
                  Update: {
                    "attribution"?: Database["public"]['Enums']["attribution_status"],"attribution_confidence"?: number,"attribution_reason"?: string,"campaign_id"?: string | null,"click_id"?: string | null,"click_id_type"?: string | null,"contact_id"?: string,"created_at"?: string,"external_id"?: string | null,"id"?: string,"landing_url"?: string | null,"organization_id"?: string,"self_reported_source"?: string | null,"source"?: string,"utm_campaign"?: string | null,"utm_content"?: string | null,"utm_medium"?: string | null,"utm_source"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"marketing_metrics": {
                  Row: {
                    "campaign_id": string,"clicks": number,"date": string,"impressions": number,"organization_id": string,"platform_conversions": number,"registrations": number,"spend": number,"synced_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"clicks": number,"date": string,"impressions": number,"organization_id": string,"platform_conversions"?: number,"registrations"?: number,"spend": number,"synced_at"?: string
                  }
                  Update: {
                    "campaign_id"?: string,"clicks"?: number,"date"?: string,"impressions"?: number,"organization_id"?: string,"platform_conversions"?: number,"registrations"?: number,"spend"?: number,"synced_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "marketing_metrics_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "marketing_metrics_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "content": string,"conversation_id": string,"created_at": string,"id": string,"metadata": NonNullable<Json>,"role": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"conversation_id": string,"created_at"?: string,"id"?: string,"metadata"?: NonNullable<Json>,"role": string
                  }
                  Update: {
                    "content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"metadata"?: NonNullable<Json>,"role"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"id": string,"link": string | null,"organization_id": string,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"organization_id": string,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"organization_id"?: string,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "created_at": string,"currency": string,"id": string,"monthly_revenue_target": number,"name": string,"target_cpl": number,"target_roas": number,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"currency"?: string,"id"?: string,"monthly_revenue_target"?: number,"name": string,"target_cpl"?: number,"target_roas"?: number,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"currency"?: string,"id"?: string,"monthly_revenue_target"?: number,"name"?: string,"target_cpl"?: number,"target_roas"?: number,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"permissions": {
                  Row: {
                    "description": string,"key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"key": string
                  }
                  Update: {
                    "description"?: string,"key"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"department_id": string | null,"email": string,"full_name": string,"id": string,"is_active": boolean,"job_title": string | null,"organization_id": string,"role_key": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"department_id"?: string | null,"email": string,"full_name": string,"id": string,"is_active"?: boolean,"job_title"?: string | null,"organization_id": string,"role_key"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"department_id"?: string | null,"email"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"job_title"?: string | null,"organization_id"?: string,"role_key"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_role_key_fkey"
      columns: ["role_key"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["key"]
    }
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"id": string,"metrics": NonNullable<Json>,"mode": string,"organization_id": string,"period": string,"period_end": string,"period_start": string,"summary": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"metrics": NonNullable<Json>,"mode": string,"organization_id": string,"period": string,"period_end": string,"period_start": string,"summary": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"metrics"?: NonNullable<Json>,"mode"?: string,"organization_id"?: string,"period"?: string,"period_end"?: string,"period_start"?: string,"summary"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"role_permissions": {
                  Row: {
                    "permission_key": string,"role_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "permission_key": string,"role_key": string
                  }
                  Update: {
                    "permission_key"?: string,"role_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_permissions_permission_key_fkey"
      columns: ["permission_key"]
isOneToOne: false
      referencedRelation: "permissions"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "role_permissions_role_key_fkey"
      columns: ["role_key"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["key"]
    }
                  ]
                },"roles": {
                  Row: {
                    "description": string,"key": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"key": string,"name": string
                  }
                  Update: {
                    "description"?: string,"key"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sales_calls": {
                  Row: {
                    "called_at": string,"closer_id": string,"created_at": string,"deal_id": string | null,"external_id": string | null,"id": string,"organization_id": string,"title": string,"transcript": string
                  }
                  ComputedFields: never
                  Insert: {
                    "called_at"?: string,"closer_id": string,"created_at"?: string,"deal_id"?: string | null,"external_id"?: string | null,"id"?: string,"organization_id": string,"title": string,"transcript": string
                  }
                  Update: {
                    "called_at"?: string,"closer_id"?: string,"created_at"?: string,"deal_id"?: string | null,"external_id"?: string | null,"id"?: string,"organization_id"?: string,"title"?: string,"transcript"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sales_calls_closer_id_fkey"
      columns: ["closer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_calls_deal_id_fkey"
      columns: ["deal_id"]
isOneToOne: false
      referencedRelation: "deals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_calls_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"synchronization_logs": {
                  Row: {
                    "detail": string | null,"finished_at": string,"id": string,"integration_id": string,"mode": string,"organization_id": string,"records": number,"started_at": string,"status": string,"triggered_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "detail"?: string | null,"finished_at"?: string,"id"?: string,"integration_id": string,"mode": string,"organization_id": string,"records"?: number,"started_at"?: string,"status": string,"triggered_by"?: string | null
                  }
                  Update: {
                    "detail"?: string | null,"finished_at"?: string,"id"?: string,"integration_id"?: string,"mode"?: string,"organization_id"?: string,"records"?: number,"started_at"?: string,"status"?: string,"triggered_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "synchronization_logs_integration_id_fkey"
      columns: ["integration_id"]
isOneToOne: false
      referencedRelation: "integrations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "synchronization_logs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "synchronization_logs_triggered_by_fkey"
      columns: ["triggered_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "assignee": string | null,"client": string | null,"created_at": string,"due_date": string | null,"external_id": string,"id": string,"organization_id": string,"source": string,"status": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee"?: string | null,"client"?: string | null,"created_at"?: string,"due_date"?: string | null,"external_id": string,"id"?: string,"organization_id": string,"source": string,"status": string,"title": string
                  }
                  Update: {
                    "assignee"?: string | null,"client"?: string | null,"created_at"?: string,"due_date"?: string | null,"external_id"?: string,"id"?: string,"organization_id"?: string,"source"?: string,"status"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "marketing_performance":
{ Args: { "p_campaign"?: string,"p_from": string,"p_group"?: string,"p_org"?: string,"p_platform"?: Database["public"]['Enums']["ad_platform"],"p_to": string }; Returns: {
              "campaign_id": string,"clicks": number,"day": string,"impressions": number,"leads_measured": number,"leads_modeled": number,"platform_conversions": number,"registrations": number,"revenue_measured": number,"revenue_modeled": number,"sales_measured": number,"sales_modeled": number,"spend": number
            }[]
                           },
"match_chunks":
{ Args: { "p_category"?: string,"p_count"?: number,"p_embedding": string,"p_query": string }; Returns: {
              "chunk_id": string,"chunk_index": number,"content": string,"document_id": string,"heading": string,"keyword_rank": number,"kind": string,"page": number,"similarity": number,"source_url": string,"start_seconds": number,"title": string
            }[]
                           },
"revenue_by_day":
{ Args: { "p_from": string,"p_org"?: string,"p_to": string }; Returns: {
              "day": string,"lost_deals": number,"new_leads": number,"revenue": number,"won_deals": number
            }[]
                           },
"stage_funnel":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "avg_days": number,"open_now": number,"open_value": number,"reached": number,"stage": Database["public"]['Enums']["deal_stage"]
            }[]
                           }
          }
          Enums: {
            "activity_type": "note"|"call"|"email"|"meeting"|"follow_up"|"stage_change","ad_platform": "meta"|"google"|"tiktok"|"email","attribution_status": "measured"|"modeled"|"unattributed","campaign_status": "active"|"paused"|"ended","deal_stage": "new_lead"|"contacted"|"qualified"|"meeting_scheduled"|"proposal_sent"|"negotiation"|"won"|"lost"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "activity_type": ["note", "call", "email", "meeting", "follow_up", "stage_change"],"ad_platform": ["meta", "google", "tiktok", "email"],"attribution_status": ["measured", "modeled", "unattributed"],"campaign_status": ["active", "paused", "ended"],"deal_stage": ["new_lead", "contacted", "qualified", "meeting_scheduled", "proposal_sent", "negotiation", "won", "lost"]
          }
        }
} as const
