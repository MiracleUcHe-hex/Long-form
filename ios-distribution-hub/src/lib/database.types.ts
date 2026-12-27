
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "app_versions": {
                  Row: {
                    "application_id": string,"build_number": string,"created_at": string,"device_families": (string)[],"file_size": number,"id": string,"minimum_os_version": string | null,"organization_id": string,"required_capabilities": (string)[],"sdk_version": string | null,"sha256": string,"signing": NonNullable<Json>,"storage_path": string,"updated_at": string,"uploaded_by": string | null,"version": string,"warnings": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"build_number": string,"created_at"?: string,"device_families"?: (string)[],"file_size": number,"id"?: string,"minimum_os_version"?: string | null,"organization_id": string,"required_capabilities"?: (string)[],"sdk_version"?: string | null,"sha256": string,"signing"?: NonNullable<Json>,"storage_path": string,"updated_at"?: string,"uploaded_by"?: string | null,"version": string,"warnings"?: (string)[]
                  }
                  Update: {
                    "application_id"?: string,"build_number"?: string,"created_at"?: string,"device_families"?: (string)[],"file_size"?: number,"id"?: string,"minimum_os_version"?: string | null,"organization_id"?: string,"required_capabilities"?: (string)[],"sdk_version"?: string | null,"sha256"?: string,"signing"?: NonNullable<Json>,"storage_path"?: string,"updated_at"?: string,"uploaded_by"?: string | null,"version"?: string,"warnings"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "app_versions_application_fkey"
      columns: ["application_id","organization_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "app_versions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "app_versions_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"apple_integration_credentials": {
                  Row: {
                    "created_at": string,"encrypted_private_key": string,"integration_id": string,"organization_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"encrypted_private_key": string,"integration_id": string,"organization_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"encrypted_private_key"?: string,"integration_id"?: string,"organization_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "apple_integration_credentials_integration_id_fkey"
      columns: ["integration_id"]
isOneToOne: true
      referencedRelation: "apple_integrations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "apple_integration_credentials_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"apple_integrations": {
                  Row: {
                    "app_count": number | null,"capabilities": NonNullable<Json>,"connected_at": string | null,"connected_by": string | null,"created_at": string,"id": string,"issuer_id": string | null,"key_id": string | null,"last_error": string | null,"last_synced_at": string | null,"organization_id": string,"provider": string,"status": Database["public"]['Enums']["integration_status"],"team_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_count"?: number | null,"capabilities"?: NonNullable<Json>,"connected_at"?: string | null,"connected_by"?: string | null,"created_at"?: string,"id"?: string,"issuer_id"?: string | null,"key_id"?: string | null,"last_error"?: string | null,"last_synced_at"?: string | null,"organization_id": string,"provider"?: string,"status"?: Database["public"]['Enums']["integration_status"],"team_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "app_count"?: number | null,"capabilities"?: NonNullable<Json>,"connected_at"?: string | null,"connected_by"?: string | null,"created_at"?: string,"id"?: string,"issuer_id"?: string | null,"key_id"?: string | null,"last_error"?: string | null,"last_synced_at"?: string | null,"organization_id"?: string,"provider"?: string,"status"?: Database["public"]['Enums']["integration_status"],"team_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "apple_integrations_connected_by_fkey"
      columns: ["connected_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "apple_integrations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"applications": {
                  Row: {
                    "apple_app_id": string | null,"bundle_identifier": string,"created_at": string,"created_by": string | null,"current_version_id": string | null,"icon_path": string | null,"id": string,"name": string,"organization_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "apple_app_id"?: string | null,"bundle_identifier": string,"created_at"?: string,"created_by"?: string | null,"current_version_id"?: string | null,"icon_path"?: string | null,"id"?: string,"name": string,"organization_id": string,"updated_at"?: string
                  }
                  Update: {
                    "apple_app_id"?: string | null,"bundle_identifier"?: string,"created_at"?: string,"created_by"?: string | null,"current_version_id"?: string | null,"icon_path"?: string | null,"id"?: string,"name"?: string,"organization_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "applications_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_current_version_fkey"
      columns: ["current_version_id"]
isOneToOne: false
      referencedRelation: "app_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": string,"ip_address": string | null,"is_admin_action": boolean,"metadata": NonNullable<Json>,"organization_id": string | null,"target_id": string | null,"target_type": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: string,"ip_address"?: string | null,"is_admin_action"?: boolean,"metadata"?: NonNullable<Json>,"organization_id"?: string | null,"target_id"?: string | null,"target_type"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: string,"ip_address"?: string | null,"is_admin_action"?: boolean,"metadata"?: NonNullable<Json>,"organization_id"?: string | null,"target_id"?: string | null,"target_type"?: string | null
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
                },"distribution_events": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"distribution_record_id": string,"from_status": Database["public"]['Enums']["distribution_status"] | null,"id": string,"message": string | null,"organization_id": string,"source": Database["public"]['Enums']["event_source"],"to_status": Database["public"]['Enums']["distribution_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"distribution_record_id": string,"from_status"?: Database["public"]['Enums']["distribution_status"] | null,"id"?: string,"message"?: string | null,"organization_id": string,"source": Database["public"]['Enums']["event_source"],"to_status": Database["public"]['Enums']["distribution_status"]
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"distribution_record_id"?: string,"from_status"?: Database["public"]['Enums']["distribution_status"] | null,"id"?: string,"message"?: string | null,"organization_id"?: string,"source"?: Database["public"]['Enums']["event_source"],"to_status"?: Database["public"]['Enums']["distribution_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "distribution_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "distribution_events_distribution_record_id_fkey"
      columns: ["distribution_record_id"]
isOneToOne: false
      referencedRelation: "distribution_records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "distribution_events_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"distribution_records": {
                  Row: {
                    "app_version_id": string | null,"apple_build_upload_id": string | null,"apple_confirmed_at": string | null,"apple_state": string | null,"application_id": string,"created_at": string,"created_by": string | null,"delivered_at": string | null,"error_message": string | null,"id": string,"method": Database["public"]['Enums']["distribution_method"],"notes": string | null,"organization_id": string,"recipient_abm_id": string | null,"recipient_name": string | null,"release_date": string | null,"status": Database["public"]['Enums']["distribution_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_version_id"?: string | null,"apple_build_upload_id"?: string | null,"apple_confirmed_at"?: string | null,"apple_state"?: string | null,"application_id": string,"created_at"?: string,"created_by"?: string | null,"delivered_at"?: string | null,"error_message"?: string | null,"id"?: string,"method": Database["public"]['Enums']["distribution_method"],"notes"?: string | null,"organization_id": string,"recipient_abm_id"?: string | null,"recipient_name"?: string | null,"release_date"?: string | null,"status"?: Database["public"]['Enums']["distribution_status"],"updated_at"?: string
                  }
                  Update: {
                    "app_version_id"?: string | null,"apple_build_upload_id"?: string | null,"apple_confirmed_at"?: string | null,"apple_state"?: string | null,"application_id"?: string,"created_at"?: string,"created_by"?: string | null,"delivered_at"?: string | null,"error_message"?: string | null,"id"?: string,"method"?: Database["public"]['Enums']["distribution_method"],"notes"?: string | null,"organization_id"?: string,"recipient_abm_id"?: string | null,"recipient_name"?: string | null,"release_date"?: string | null,"status"?: Database["public"]['Enums']["distribution_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "distribution_records_application_fkey"
      columns: ["application_id","organization_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "distribution_records_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "distribution_records_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "distribution_records_version_fkey"
      columns: ["app_version_id","application_id","organization_id"]
isOneToOne: false
      referencedRelation: "app_versions"
      referencedColumns: ["id","application_id","organization_id"]
    }
                  ]
                },"ipa_uploads": {
                  Row: {
                    "app_version_id": string | null,"application_id": string | null,"completed_at": string | null,"created_at": string,"distribution_record_id": string | null,"error_code": string | null,"error_message": string | null,"file_deleted_at": string | null,"file_name": string,"file_size": number,"id": string,"organization_id": string,"sha256": string | null,"status": Database["public"]['Enums']["upload_status"],"storage_path": string,"updated_at": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "app_version_id"?: string | null,"application_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"distribution_record_id"?: string | null,"error_code"?: string | null,"error_message"?: string | null,"file_deleted_at"?: string | null,"file_name": string,"file_size": number,"id"?: string,"organization_id": string,"sha256"?: string | null,"status"?: Database["public"]['Enums']["upload_status"],"storage_path": string,"updated_at"?: string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "app_version_id"?: string | null,"application_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"distribution_record_id"?: string | null,"error_code"?: string | null,"error_message"?: string | null,"file_deleted_at"?: string | null,"file_name"?: string,"file_size"?: number,"id"?: string,"organization_id"?: string,"sha256"?: string | null,"status"?: Database["public"]['Enums']["upload_status"],"storage_path"?: string,"updated_at"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ipa_uploads_app_version_id_fkey"
      columns: ["app_version_id"]
isOneToOne: false
      referencedRelation: "app_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ipa_uploads_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ipa_uploads_distribution_record_id_fkey"
      columns: ["distribution_record_id"]
isOneToOne: false
      referencedRelation: "distribution_records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ipa_uploads_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ipa_uploads_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"link": string | null,"organization_id": string | null,"read_at": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"id"?: string,"link"?: string | null,"organization_id"?: string | null,"read_at"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"link"?: string | null,"organization_id"?: string | null,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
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
                },"organization_documents": {
                  Row: {
                    "content_type": string,"created_at": string,"file_name": string,"id": string,"organization_id": string,"size_bytes": number,"storage_path": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "content_type": string,"created_at"?: string,"file_name": string,"id"?: string,"organization_id": string,"size_bytes": number,"storage_path": string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "content_type"?: string,"created_at"?: string,"file_name"?: string,"id"?: string,"organization_id"?: string,"size_bytes"?: number,"storage_path"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_documents_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organization_documents_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_invitations": {
                  Row: {
                    "created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"organization_id": string,"permissions": (Database["public"]['Enums']["org_permission"])[],"role": Database["public"]['Enums']["org_role"],"status": Database["public"]['Enums']["invitation_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"organization_id": string,"permissions"?: (Database["public"]['Enums']["org_permission"])[],"role"?: Database["public"]['Enums']["org_role"],"status"?: Database["public"]['Enums']["invitation_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"organization_id"?: string,"permissions"?: (Database["public"]['Enums']["org_permission"])[],"role"?: Database["public"]['Enums']["org_role"],"status"?: Database["public"]['Enums']["invitation_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_invitations_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organization_invitations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_members": {
                  Row: {
                    "created_at": string,"id": string,"organization_id": string,"permissions": (Database["public"]['Enums']["org_permission"])[],"role": Database["public"]['Enums']["org_role"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"organization_id": string,"permissions"?: (Database["public"]['Enums']["org_permission"])[],"role"?: Database["public"]['Enums']["org_role"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"organization_id"?: string,"permissions"?: (Database["public"]['Enums']["org_permission"])[],"role"?: Database["public"]['Enums']["org_role"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_members_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organization_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "contact_email": string | null,"country": string | null,"created_at": string,"created_by": string | null,"description": string | null,"duns_number": string | null,"id": string,"legal_name": string | null,"name": string,"registration_number": string | null,"suspended_at": string | null,"suspension_reason": string | null,"updated_at": string,"verification_note": string | null,"verification_status": Database["public"]['Enums']["verification_status"],"verified_at": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_email"?: string | null,"country"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"duns_number"?: string | null,"id"?: string,"legal_name"?: string | null,"name": string,"registration_number"?: string | null,"suspended_at"?: string | null,"suspension_reason"?: string | null,"updated_at"?: string,"verification_note"?: string | null,"verification_status"?: Database["public"]['Enums']["verification_status"],"verified_at"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "contact_email"?: string | null,"country"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"duns_number"?: string | null,"id"?: string,"legal_name"?: string | null,"name"?: string,"registration_number"?: string | null,"suspended_at"?: string | null,"suspension_reason"?: string | null,"updated_at"?: string,"verification_note"?: string | null,"verification_status"?: Database["public"]['Enums']["verification_status"],"verified_at"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "organizations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_minor": number,"channel": string | null,"created_at": string,"currency": string,"failure_reason": string | null,"id": string,"initiated_by": string | null,"organization_id": string,"paid_at": string | null,"plan_id": string,"provider_transaction_id": string | null,"reference": string,"status": Database["public"]['Enums']["payment_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_minor": number,"channel"?: string | null,"created_at"?: string,"currency": string,"failure_reason"?: string | null,"id"?: string,"initiated_by"?: string | null,"organization_id": string,"paid_at"?: string | null,"plan_id": string,"provider_transaction_id"?: string | null,"reference": string,"status"?: Database["public"]['Enums']["payment_status"],"updated_at"?: string
                  }
                  Update: {
                    "amount_minor"?: number,"channel"?: string | null,"created_at"?: string,"currency"?: string,"failure_reason"?: string | null,"id"?: string,"initiated_by"?: string | null,"organization_id"?: string,"paid_at"?: string | null,"plan_id"?: string,"provider_transaction_id"?: string | null,"reference"?: string,"status"?: Database["public"]['Enums']["payment_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_initiated_by_fkey"
      columns: ["initiated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "billing_interval": Database["public"]['Enums']["billing_interval"],"code": string,"created_at": string,"currency": string,"description": string,"features": (string)[],"id": string,"is_active": boolean,"max_applications": number,"max_members": number,"max_storage_bytes": number,"max_upload_bytes": number,"name": string,"paystack_plan_code": string | null,"price_minor": number,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_interval"?: Database["public"]['Enums']["billing_interval"],"code": string,"created_at"?: string,"currency"?: string,"description"?: string,"features"?: (string)[],"id"?: string,"is_active"?: boolean,"max_applications": number,"max_members": number,"max_storage_bytes": number,"max_upload_bytes": number,"name": string,"paystack_plan_code"?: string | null,"price_minor"?: number,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "billing_interval"?: Database["public"]['Enums']["billing_interval"],"code"?: string,"created_at"?: string,"currency"?: string,"description"?: string,"features"?: (string)[],"id"?: string,"is_active"?: boolean,"max_applications"?: number,"max_members"?: number,"max_storage_bytes"?: number,"max_upload_bytes"?: number,"name"?: string,"paystack_plan_code"?: string | null,"price_minor"?: number,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"processing_jobs": {
                  Row: {
                    "attempts": number,"created_at": string,"created_by": string | null,"distribution_record_id": string | null,"error_code": string | null,"finished_at": string | null,"id": string,"ipa_upload_id": string | null,"last_error": string | null,"locked_at": string | null,"locked_by": string | null,"max_attempts": number,"organization_id": string,"run_at": string,"started_at": string | null,"status": Database["public"]['Enums']["job_status"],"type": Database["public"]['Enums']["job_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"created_by"?: string | null,"distribution_record_id"?: string | null,"error_code"?: string | null,"finished_at"?: string | null,"id"?: string,"ipa_upload_id"?: string | null,"last_error"?: string | null,"locked_at"?: string | null,"locked_by"?: string | null,"max_attempts"?: number,"organization_id": string,"run_at"?: string,"started_at"?: string | null,"status"?: Database["public"]['Enums']["job_status"],"type": Database["public"]['Enums']["job_type"],"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"created_by"?: string | null,"distribution_record_id"?: string | null,"error_code"?: string | null,"finished_at"?: string | null,"id"?: string,"ipa_upload_id"?: string | null,"last_error"?: string | null,"locked_at"?: string | null,"locked_by"?: string | null,"max_attempts"?: number,"organization_id"?: string,"run_at"?: string,"started_at"?: string | null,"status"?: Database["public"]['Enums']["job_status"],"type"?: Database["public"]['Enums']["job_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "processing_jobs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "processing_jobs_distribution_record_id_fkey"
      columns: ["distribution_record_id"]
isOneToOne: false
      referencedRelation: "distribution_records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "processing_jobs_ipa_upload_id_fkey"
      columns: ["ipa_upload_id"]
isOneToOne: false
      referencedRelation: "ipa_uploads"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "processing_jobs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string,"id": string,"platform_role": Database["public"]['Enums']["platform_role"],"suspended_at": string | null,"suspension_reason": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"full_name"?: string,"id": string,"platform_role"?: Database["public"]['Enums']["platform_role"],"suspended_at"?: string | null,"suspension_reason"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"platform_role"?: Database["public"]['Enums']["platform_role"],"suspended_at"?: string | null,"suspension_reason"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start"?: string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "cancelled_at": string | null,"created_at": string,"current_period_end": string | null,"current_period_start": string | null,"id": string,"organization_id": string,"paystack_customer_code": string | null,"paystack_subscription_code": string | null,"plan_id": string,"status": Database["public"]['Enums']["subscription_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"created_at"?: string,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"organization_id": string,"paystack_customer_code"?: string | null,"paystack_subscription_code"?: string | null,"plan_id": string,"status"?: Database["public"]['Enums']["subscription_status"],"updated_at"?: string
                  }
                  Update: {
                    "cancelled_at"?: string | null,"created_at"?: string,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"organization_id"?: string,"paystack_customer_code"?: string | null,"paystack_subscription_code"?: string | null,"plan_id"?: string,"status"?: Database["public"]['Enums']["subscription_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    }
                  ]
                },"webhook_events": {
                  Row: {
                    "created_at": string,"error": string | null,"event_key": string,"event_type": string,"id": string,"payload": NonNullable<Json>,"processed_at": string | null,"provider": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"event_key": string,"event_type": string,"id"?: string,"payload": NonNullable<Json>,"processed_at"?: string | null,"provider": string
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"event_key"?: string,"event_type"?: string,"id"?: string,"payload"?: NonNullable<Json>,"processed_at"?: string | null,"provider"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_invitation": string,"p_user": string }; Returns: string
                           },
"admin_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_retry_job":
{ Args: { "p_admin": string,"p_ip": string,"p_job": string }; Returns: undefined
                           },
"admin_review_verification":
{ Args: { "p_admin": string,"p_approve": boolean,"p_ip": string,"p_note": string,"p_org": string }; Returns: undefined
                           },
"admin_save_plan":
{ Args: { "p_admin": string,"p_data": Json,"p_ip": string,"p_plan": string }; Returns: string
                           },
"admin_set_org_suspension":
{ Args: { "p_admin": string,"p_ip": string,"p_org": string,"p_reason": string,"p_suspend": boolean }; Returns: undefined
                           },
"admin_set_subscription":
{ Args: { "p_admin": string,"p_ip": string,"p_org": string,"p_plan": string,"p_until": string }; Returns: undefined
                           },
"admin_set_user_suspension":
{ Args: { "p_admin": string,"p_ip": string,"p_reason": string,"p_suspend": boolean,"p_user": string }; Returns: undefined
                           },
"apply_successful_payment":
{ Args: { "p_amount": number,"p_channel": string,"p_currency": string,"p_customer_code": string,"p_paid_at": string,"p_reference": string,"p_transaction_id": string }; Returns: Json
                           },
"attach_version":
{ Args: { "p_actor": string,"p_org": string,"p_record": string,"p_source": Database["public"]['Enums']["event_source"],"p_version": string }; Returns: undefined
                           },
"claim_job":
{ Args: { "p_worker": string }; Returns: {
              "attempts": number,
"created_at": string,
"created_by": string | null,
"distribution_record_id": string | null,
"error_code": string | null,
"finished_at": string | null,
"id": string,
"ipa_upload_id": string | null,
"last_error": string | null,
"locked_at": string | null,
"locked_by": string | null,
"max_attempts": number,
"organization_id": string,
"run_at": string,
"started_at": string | null,
"status": Database["public"]['Enums']["job_status"],
"type": Database["public"]['Enums']["job_type"],
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "processing_jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"complete_ipa_processing":
{ Args: { "p_job": string,"p_meta": Json }; Returns: string
                           },
"create_distribution_record":
{ Args: { "p_actor": string,"p_application": string,"p_method": Database["public"]['Enums']["distribution_method"],"p_notes": string,"p_org": string,"p_recipient_abm_id": string,"p_recipient_name": string,"p_version": string }; Returns: string
                           },
"create_ipa_upload":
{ Args: { "p_actor": string,"p_application"?: string,"p_file_name": string,"p_file_size": number,"p_org": string,"p_record"?: string,"p_server_max": number }; Returns: {
              "app_version_id": string | null,
"application_id": string | null,
"completed_at": string | null,
"created_at": string,
"distribution_record_id": string | null,
"error_code": string | null,
"error_message": string | null,
"file_deleted_at": string | null,
"file_name": string,
"file_size": number,
"id": string,
"organization_id": string,
"sha256": string | null,
"status": Database["public"]['Enums']["upload_status"],
"storage_path": string,
"updated_at": string,
"uploaded_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "ipa_uploads"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_organization":
{ Args: { "p_details"?: Json,"p_name": string,"p_user": string }; Returns: string
                           },
"delete_app_version":
{ Args: { "p_actor": string,"p_org": string,"p_version": string }; Returns: string
                           },
"delete_application":
{ Args: { "p_actor": string,"p_application": string,"p_org": string }; Returns: (string)[]
                           },
"effective_plan":
{ Args: { "p_org": string }; Returns: {
              "billing_interval": Database["public"]['Enums']["billing_interval"],
"code": string,
"created_at": string,
"currency": string,
"description": string,
"features": (string)[],
"id": string,
"is_active": boolean,
"max_applications": number,
"max_members": number,
"max_storage_bytes": number,
"max_upload_bytes": number,
"name": string,
"paystack_plan_code": string | null,
"price_minor": number,
"sort_order": number,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "plans"
        isOneToOne: false
        isSetofReturn: true
      } },
"fail_job":
{ Args: { "p_code": string,"p_error": string,"p_job": string,"p_retryable": boolean }; Returns: boolean
                           },
"finish_ipa_upload":
{ Args: { "p_actor": string,"p_upload": string }; Returns: string
                           },
"finish_job":
{ Args: { "p_job": string }; Returns: undefined
                           },
"hit_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"link_paystack_subscription":
{ Args: { "p_customer": string,"p_next": string,"p_plan_code": string,"p_subscription": string }; Returns: boolean
                           },
"notify_organization":
{ Args: { "p_body": string,"p_link": string,"p_org": string,"p_permission"?: Database["public"]['Enums']["org_permission"],"p_title": string,"p_type": string }; Returns: undefined
                           },
"organization_storage_bytes":
{ Args: { "p_org": string }; Returns: number
                           },
"queue_build_delivery":
{ Args: { "p_actor": string,"p_org": string,"p_record": string }; Returns: string
                           },
"record_renewal":
{ Args: { "p_amount": number,"p_currency": string,"p_next": string,"p_paid_at": string,"p_reference": string,"p_subscription": string }; Returns: boolean
                           },
"set_distribution_status":
{ Args: { "p_actor"?: string,"p_apple_state"?: string,"p_error"?: string,"p_message"?: string,"p_record": string,"p_release_date"?: string,"p_source": Database["public"]['Enums']["event_source"],"p_status": Database["public"]['Enums']["distribution_status"] }; Returns: boolean
                           },
"set_subscription_status":
{ Args: { "p_actor"?: string,"p_message"?: string,"p_org": string,"p_status": Database["public"]['Enums']["subscription_status"] }; Returns: undefined
                           },
"write_audit":
{ Args: { "p_action": string,"p_actor": string,"p_admin"?: boolean,"p_ip"?: string,"p_metadata"?: Json,"p_org": string,"p_target_id": string,"p_target_type": string }; Returns: undefined
                           }
          }
          Enums: {
            "billing_interval": "monthly"|"annually","distribution_method": "app_store"|"custom_app"|"testflight","distribution_status": "draft"|"uploaded"|"validating"|"ready_for_submission"|"submitted"|"in_review"|"approved"|"available"|"rejected"|"failed","event_source": "user"|"system"|"apple","integration_status": "connected"|"error"|"disconnected","invitation_status": "pending"|"accepted"|"revoked","job_status": "queued"|"running"|"succeeded"|"failed","job_type": "ipa_validation"|"apple_sync"|"apple_build_upload","org_permission": "apps.upload"|"apps.manage"|"apps.download"|"distribution.manage"|"integrations.manage"|"members.manage"|"billing.manage"|"activity.view","org_role": "owner"|"member","payment_status": "pending"|"success"|"failed","platform_role": "user"|"super_admin","subscription_status": "active"|"non_renewing"|"past_due"|"cancelled","upload_status": "pending"|"uploaded"|"validating"|"completed"|"failed"|"cancelled","verification_status": "unverified"|"pending"|"verified"|"rejected"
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
  "public": {
          Enums: {
            "billing_interval": ["monthly", "annually"],"distribution_method": ["app_store", "custom_app", "testflight"],"distribution_status": ["draft", "uploaded", "validating", "ready_for_submission", "submitted", "in_review", "approved", "available", "rejected", "failed"],"event_source": ["user", "system", "apple"],"integration_status": ["connected", "error", "disconnected"],"invitation_status": ["pending", "accepted", "revoked"],"job_status": ["queued", "running", "succeeded", "failed"],"job_type": ["ipa_validation", "apple_sync", "apple_build_upload"],"org_permission": ["apps.upload", "apps.manage", "apps.download", "distribution.manage", "integrations.manage", "members.manage", "billing.manage", "activity.view"],"org_role": ["owner", "member"],"payment_status": ["pending", "success", "failed"],"platform_role": ["user", "super_admin"],"subscription_status": ["active", "non_renewing", "past_due", "cancelled"],"upload_status": ["pending", "uploaded", "validating", "completed", "failed", "cancelled"],"verification_status": ["unverified", "pending", "verified", "rejected"]
          }
        }
} as const
