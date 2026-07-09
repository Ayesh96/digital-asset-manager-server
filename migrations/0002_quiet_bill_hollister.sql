CREATE TABLE "asset_workflow_audit" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"asset_id" varchar NOT NULL,
	"asset_version_id" varchar,
	"from_status" text,
	"to_status" text NOT NULL,
	"changed_by" varchar,
	"changed_at" timestamp DEFAULT now() NOT NULL,
	"reason" text,
	"metadata" jsonb
);
--> statement-breakpoint
ALTER TABLE "asset_workflow_audit" ADD CONSTRAINT "asset_workflow_audit_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_workflow_audit" ADD CONSTRAINT "asset_workflow_audit_asset_version_id_asset_versions_id_fk" FOREIGN KEY ("asset_version_id") REFERENCES "public"."asset_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_workflow_audit" ADD CONSTRAINT "asset_workflow_audit_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;