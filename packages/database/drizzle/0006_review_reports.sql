--> statement-breakpoint
CREATE TABLE "review_report" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"manuscript_id" text,
	"section_id" text,
	"severity" text DEFAULT 'minor' NOT NULL,
	"explanation" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"sources" jsonb DEFAULT '[]' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "review_report" ADD CONSTRAINT "review_report_project_id_research_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."research_project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_report" ADD CONSTRAINT "review_report_manuscript_id_manuscript_id_fk" FOREIGN KEY ("manuscript_id") REFERENCES "public"."manuscript"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_report" ADD CONSTRAINT "review_report_section_id_manuscript_section_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."manuscript_section"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "review_report_project_idx" ON "review_report" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "review_report_manuscript_idx" ON "review_report" USING btree ("manuscript_id");--> statement-breakpoint
CREATE INDEX "review_report_section_idx" ON "review_report" USING btree ("section_id");
