CREATE TABLE "admin_audit_logs" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_id" varchar NOT NULL,
	"action" varchar NOT NULL,
	"target_type" varchar NOT NULL,
	"target_id" varchar,
	"details" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_sessions" (
	"sid" varchar PRIMARY KEY NOT NULL,
	"admin_user_id" varchar NOT NULL,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_users" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar NOT NULL,
	"name" varchar NOT NULL,
	"role" varchar DEFAULT 'read_only' NOT NULL,
	"password_hash" varchar NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"sid" varchar PRIMARY KEY NOT NULL,
	"sess" jsonb NOT NULL,
	"expire" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar,
	"first_name" varchar,
	"last_name" varchar,
	"profile_image_url" varchar,
	"auth_provider" varchar DEFAULT 'local' NOT NULL,
	"password_salt" varchar,
	"password_hash" varchar,
	"status" varchar DEFAULT 'active' NOT NULL,
	"pause_reason" varchar,
	"paused_at" timestamp with time zone,
	"deleted_reason" varchar,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar,
	"name" text NOT NULL,
	"sku" text NOT NULL,
	"barcode" text,
	"category" text NOT NULL,
	"brand" text,
	"sale_price" numeric(12, 2) NOT NULL,
	"margin" numeric(5, 2) NOT NULL,
	"stock_level" integer DEFAULT 0 NOT NULL,
	"max_stock" integer DEFAULT 100 NOT NULL,
	"status" text DEFAULT 'in_stock' NOT NULL,
	"salesman_name" text,
	"is_amanat" boolean DEFAULT false NOT NULL,
	"is_returnable" boolean DEFAULT false NOT NULL,
	"deadline" text,
	"attributes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bill_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"bill_id" integer NOT NULL,
	"product_id" integer,
	"product_name" text NOT NULL,
	"quantity" numeric(10, 2) DEFAULT '1' NOT NULL,
	"unit_price" numeric(12, 2) DEFAULT '0' NOT NULL,
	"line_total" numeric(12, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bills" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar,
	"bill_number" text NOT NULL,
	"supplier_name" text NOT NULL,
	"bill_date" timestamp DEFAULT now() NOT NULL,
	"source_file_name" text,
	"total" numeric(12, 2) DEFAULT '0' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar,
	"name" text NOT NULL,
	"contact_email" text,
	"total_purchases" numeric(12, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sale_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"sale_id" integer NOT NULL,
	"product_id" integer,
	"product_name" text NOT NULL,
	"quantity" numeric(10, 2) DEFAULT '1' NOT NULL,
	"unit_price" numeric(12, 2) DEFAULT '0' NOT NULL,
	"line_total" numeric(12, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sales" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar,
	"invoice_id" text NOT NULL,
	"customer_id" integer,
	"customer_name" text NOT NULL,
	"salesman_id" integer,
	"salesman_name" text,
	"salesman_initials" text,
	"payment_method" text DEFAULT 'cash' NOT NULL,
	"discount" numeric(10, 2) DEFAULT '0' NOT NULL,
	"product_name" text,
	"status" text DEFAULT 'settled' NOT NULL,
	"total" numeric(12, 2) NOT NULL,
	"zakat_amount" numeric(10, 2) DEFAULT '0' NOT NULL,
	"is_compliant" boolean DEFAULT true NOT NULL,
	"sale_date" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sales_invoice_id_unique" UNIQUE("invoice_id")
);
--> statement-breakpoint
CREATE TABLE "salesmen" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar,
	"name" text NOT NULL,
	"initials" text NOT NULL,
	"email" text,
	"profile_image_url" text,
	"target" numeric(12, 2) DEFAULT '0' NOT NULL,
	"commission_rate" numeric(5, 2) DEFAULT '0' NOT NULL,
	"total_sales" numeric(12, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supplier_returns" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar,
	"supplier_id" integer NOT NULL,
	"supplier_name" text NOT NULL,
	"product_name" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"due_date" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "suppliers" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar,
	"name" text NOT NULL,
	"company_name" text,
	"contact_email" text,
	"total_balance" numeric(12, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "zakat_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar,
	"inventory_value" numeric(12, 2) NOT NULL,
	"cash_on_hand" numeric(12, 2) NOT NULL,
	"debts" numeric(12, 2) NOT NULL,
	"calculated_zakat" numeric(10, 2) NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"calculated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar,
	"action" text NOT NULL,
	"description" text NOT NULL,
	"performed_by" text NOT NULL,
	"location" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar,
	"shop_name" text DEFAULT 'My Shop' NOT NULL,
	"contact_email" text DEFAULT 'shop@example.com' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"base_currency" text DEFAULT 'PKR' NOT NULL,
	"timezone" text DEFAULT '(GMT+05:00) Karachi' NOT NULL,
	"vat_rate" numeric(5, 2) DEFAULT '0' NOT NULL,
	"nisab_threshold" numeric(10, 2) DEFAULT '135000' NOT NULL,
	"amanat_reserve_percent" numeric(5, 2) DEFAULT '10' NOT NULL,
	"islamic_mode_enabled" boolean DEFAULT true NOT NULL,
	"email_notifications" boolean DEFAULT true NOT NULL,
	"push_notifications" boolean DEFAULT true NOT NULL,
	"sms_alerts" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "businesses" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"business_name" text NOT NULL,
	"business_type" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"phone" text,
	"address" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"country" text DEFAULT 'Pakistan' NOT NULL,
	"base_currency" text DEFAULT 'PKR' NOT NULL,
	"timezone" text DEFAULT '(GMT+05:00) Karachi' NOT NULL,
	"vat_rate" numeric(5, 2) DEFAULT '0' NOT NULL,
	"islamic_mode_enabled" boolean DEFAULT true NOT NULL,
	"onboarding_completed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "businesses_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "custom_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"icon" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"amount" numeric(10, 2) DEFAULT '10000' NOT NULL,
	"currency" text DEFAULT 'PKR' NOT NULL,
	"method" text NOT NULL,
	"transaction_ref" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"admin_note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"reviewed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"status" text DEFAULT 'trial' NOT NULL,
	"trial_start_at" timestamp DEFAULT now() NOT NULL,
	"trial_end_at" timestamp NOT NULL,
	"paid_until" timestamp,
	"plan_price" numeric(10, 2) DEFAULT '10000' NOT NULL,
	"plan_currency" text DEFAULT 'PKR' NOT NULL,
	"payment_method" text,
	"last_payment_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "subscriptions_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE INDEX "IDX_audit_logs_admin_id" ON "admin_audit_logs" USING btree ("admin_id");--> statement-breakpoint
CREATE INDEX "IDX_audit_logs_created_at" ON "admin_audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "IDX_admin_session_expires" ON "admin_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "IDX_session_expire" ON "sessions" USING btree ("expire");--> statement-breakpoint
CREATE INDEX "IDX_users_status" ON "users" USING btree ("status");--> statement-breakpoint
CREATE INDEX "IDX_products_user_id" ON "products" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_products_category" ON "products" USING btree ("category");--> statement-breakpoint
CREATE INDEX "IDX_products_status" ON "products" USING btree ("status");--> statement-breakpoint
CREATE INDEX "IDX_bill_items_bill_id" ON "bill_items" USING btree ("bill_id");--> statement-breakpoint
CREATE INDEX "IDX_bills_user_id" ON "bills" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_customers_user_id" ON "customers" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_sale_items_sale_id" ON "sale_items" USING btree ("sale_id");--> statement-breakpoint
CREATE INDEX "IDX_sales_user_id" ON "sales" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_sales_salesman_id" ON "sales" USING btree ("salesman_id");--> statement-breakpoint
CREATE INDEX "IDX_sales_status" ON "sales" USING btree ("status");--> statement-breakpoint
CREATE INDEX "IDX_sales_sale_date" ON "sales" USING btree ("sale_date");--> statement-breakpoint
CREATE INDEX "IDX_salesmen_user_id" ON "salesmen" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_supplier_returns_user_id" ON "supplier_returns" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_supplier_returns_supplier_id" ON "supplier_returns" USING btree ("supplier_id");--> statement-breakpoint
CREATE INDEX "IDX_suppliers_user_id" ON "suppliers" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_zakat_records_user_id" ON "zakat_records" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_audit_log_user_id" ON "audit_log" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_audit_log_created_at" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "IDX_shop_settings_user_id" ON "shop_settings" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_custom_categories_user_id" ON "custom_categories" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_payment_requests_user_id" ON "payment_requests" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "IDX_payment_requests_status" ON "payment_requests" USING btree ("status");