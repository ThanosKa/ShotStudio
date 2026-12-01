CREATE TYPE "public"."generation_language" AS ENUM('en', 'el', 'de', 'es');--> statement-breakpoint
ALTER TABLE "generations" ADD COLUMN "language" "generation_language" DEFAULT 'en' NOT NULL;