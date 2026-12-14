--> statement-breakpoint
CREATE TABLE "manuscript" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "manuscript_section" (
	"id" text PRIMARY KEY NOT NULL,
	"manuscript_id" text NOT NULL,
	"title" text NOT NULL,
	"content" jsonb DEFAULT '{}' NOT NULL,
	"order" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "manuscript_version" (
	"id" text PRIMARY KEY NOT NULL,
	"section_id" text NOT NULL,
	"version" integer NOT NULL,
	"content" jsonb DEFAULT '{}' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "manuscript_citation" (
	"id" text PRIMARY KEY NOT NULL,
	"manuscript_id" text NOT NULL,
	"section_id" text,
	"source_id" text NOT NULL,
	"citation_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "manuscript" ADD CONSTRAINT "manuscript_project_id_research_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."research_project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manuscript" ADD CONSTRAINT "manuscript_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manuscript_section" ADD CONSTRAINT "manuscript_section_manuscript_id_manuscript_id_fk" FOREIGN KEY ("manuscript_id") REFERENCES "public"."manuscript"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manuscript_section" ADD CONSTRAINT "manuscript_section_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manuscript_version" ADD CONSTRAINT "manuscript_version_section_id_manuscript_section_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."manuscript_section"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manuscript_version" ADD CONSTRAINT "manuscript_version_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manuscript_citation" ADD CONSTRAINT "manuscript_citation_manuscript_id_manuscript_id_fk" FOREIGN KEY ("manuscript_id") REFERENCES "public"."manuscript"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manuscript_citation" ADD CONSTRAINT "manuscript_citation_section_id_manuscript_section_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."manuscript_section"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manuscript_citation" ADD CONSTRAINT "manuscript_citation_source_id_evidence_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."evidence_source"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "manuscript_project_idx" ON "manuscript" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "manuscript_section_manuscript_idx" ON "manuscript_section" USING btree ("manuscript_id");--> statement-breakpoint
CREATE INDEX "manuscript_section_order_idx" ON "manuscript_section" USING btree ("manuscript_id","order");--> statement-breakpoint
CREATE INDEX "manuscript_version_section_idx" ON "manuscript_version" USING btree ("section_id");--> statement-breakpoint
CREATE INDEX "manuscript_citation_manuscript_idx" ON "manuscript_citation" USING btree ("manuscript_id");--> statement-breakpoint
CREATE INDEX "manuscript_citation_section_idx" ON "manuscript_citation" USING btree ("section_id");--> statement-breakpoint
CREATE UNIQUE INDEX "manuscript_section_manuscript_order_unique" ON "manuscript_section" USING btree ("manuscript_id","order");
CREATE UNIQUE INDEX "manuscript_version_section_version_unique" ON "manuscript_version" USING btree ("section_id","version");
