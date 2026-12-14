CREATE TABLE "paper" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"title" text NOT NULL,
	"authors" text[] NOT NULL DEFAULT '{}',
	"year" text,
	"venue" text,
	"doi" text,
	"arxiv_id" text,
	"abstract" text,
	"pdf_url" text,
	"status" text DEFAULT 'ingested' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "paper_file" (
	"id" text PRIMARY KEY NOT NULL,
	"paper_id" text NOT NULL,
	"storage_key" text NOT NULL,
	"size" integer NOT NULL,
	"mime" text NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_extraction" (
	"id" text PRIMARY KEY NOT NULL,
	"paper_id" text NOT NULL UNIQUE,
	"status" text DEFAULT 'pending' NOT NULL,
	"text" text,
	"page_count" integer,
	"extracted_at" timestamp with time zone,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "paper" ADD CONSTRAINT "paper_project_id_research_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."research_project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper" ADD CONSTRAINT "paper_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper_file" ADD CONSTRAINT "paper_file_paper_id_paper_id_fk" FOREIGN KEY ("paper_id") REFERENCES "public"."paper"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_extraction" ADD CONSTRAINT "document_extraction_paper_id_paper_id_fk" FOREIGN KEY ("paper_id") REFERENCES "public"."paper"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "paper_project_idx" ON "paper" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "paper_file_paper_idx" ON "paper_file" USING btree ("paper_id");--> statement-breakpoint
CREATE INDEX "document_extraction_paper_idx" ON "document_extraction" USING btree ("paper_id");
