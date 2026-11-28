CREATE TABLE "money_wishes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"price" bigint NOT NULL,
	"link" text,
	"note" text,
	"position" integer DEFAULT 0 NOT NULL,
	"bought_on" date,
	"paid" bigint,
	"let_go_at" timestamp with time zone,
	"let_go_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "money_wish_price" CHECK ("money_wishes"."price" > 0),
	CONSTRAINT "money_wish_paid" CHECK ("money_wishes"."paid" is null or "money_wishes"."paid" > 0)
);
