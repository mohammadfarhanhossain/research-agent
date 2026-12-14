--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS "vector";--> statement-breakpoint
CREATE TABLE "evidence_source" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"paper_id" text,
	"title" text NOT NULL,
	"url" text,
	"type" text DEFAULT 'paper' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "evidence_claim" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"section" text,
	"statement" text NOT NULL,
	"status" text DEFAULT 'unverified' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "evidence_claim_source" (
	"claim_id" text NOT NULL,
	"source_id" text NOT NULL,
	"quote" text
);--> statement-breakpoint
CREATE TABLE "evidence_chunk" (
	"id" text PRIMARY KEY NOT NULL,
	"source_id" text NOT NULL,
	"content" text NOT NULL,
	"chunk_index" integer NOT NULL,
	"page_number" integer,
	"embedding" vector(1536)
);--> statement-breakpoint
ALTER TABLE "evidence_source" ADD CONSTRAINT "evidence_source_project_id_research_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."research_project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_source" ADD CONSTRAINT "evidence_source_paper_id_paper_id_fk" FOREIGN KEY ("paper_id") REFERENCES "public"."paper"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_claim" ADD CONSTRAINT "evidence_claim_project_id_research_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."research_project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_claim_source" ADD CONSTRAINT "evidence_claim_source_claim_id_evidence_claim_id_fk" FOREIGN KEY ("claim_id") REFERENCES "public"."evidence_claim"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_claim_source" ADD CONSTRAINT "evidence_claim_source_source_id_evidence_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."evidence_source"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_chunk" ADD CONSTRAINT "evidence_chunk_source_id_evidence_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."evidence_source"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "evidence_source_project_idx" ON "evidence_source" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "evidence_claim_project_idx" ON "evidence_claim" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "evidence_claim_source_claim_idx" ON "evidence_claim_source" USING btree ("claim_id");--> statement-breakpoint
CREATE INDEX "evidence_claim_source_source_idx" ON "evidence_claim_source" USING btree ("source_id");--> statement-breakpoint
CREATE INDEX "evidence_chunk_source_idx" ON "evidence_chunk" USING btree ("source_id");--> statement-breakpoint
CREATE UNIQUE INDEX "evidence_claim_source_unique" ON "evidence_claim_source" USING btree ("claim_id","source_id");
