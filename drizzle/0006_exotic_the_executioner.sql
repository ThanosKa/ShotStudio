CREATE TYPE "public"."generation_device" AS ENUM('iphone', 'ipad');--> statement-breakpoint
ALTER TABLE "generations" ADD COLUMN "device" "generation_device" DEFAULT 'iphone' NOT NULL;