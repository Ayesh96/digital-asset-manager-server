CREATE TABLE "founding_members" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"company" text,
	"role" text,
	"bottleneck" text,
	"source" text,
	"subject" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
