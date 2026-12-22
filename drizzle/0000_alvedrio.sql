CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, role TEXT NOT NULL CHECK(role IN ('client','author','admin')), password TEXT, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE categories (id INTEGER PRIMARY KEY, name TEXT NOT NULL, subcategories TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE products (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT NOT NULL, category_id INTEGER NOT NULL REFERENCES categories(id), subcategory TEXT NOT NULL, author_id INTEGER NOT NULL REFERENCES users(id), price INTEGER NOT NULL, access TEXT NOT NULL CHECK(access IN ('free','single','subscription')), level INTEGER NOT NULL DEFAULT 1, license TEXT NOT NULL, royalty INTEGER NOT NULL DEFAULT 70, cover INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'published', created_at TEXT NOT NULL, bundle TEXT NOT NULL DEFAULT '[]', download_limit INTEGER NOT NULL DEFAULT 20);
--> statement-breakpoint
CREATE TABLE versions (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL REFERENCES products(id), version TEXT NOT NULL, object_key TEXT NOT NULL, filename TEXT NOT NULL, mime TEXT NOT NULL, notes TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(product_id,version));
--> statement-breakpoint
CREATE TABLE plans (id INTEGER PRIMARY KEY, name TEXT NOT NULL, level INTEGER NOT NULL, monthly INTEGER NOT NULL, annual INTEGER NOT NULL, trial_days INTEGER NOT NULL, description TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE subscriptions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id), plan_id INTEGER NOT NULL REFERENCES plans(id), cycle TEXT NOT NULL, status TEXT NOT NULL, start INTEGER NOT NULL, end INTEGER NOT NULL, cancel_at_end INTEGER NOT NULL DEFAULT 0, trial_used INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE coupons (code TEXT PRIMARY KEY, percent INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1);
--> statement-breakpoint
CREATE TABLE orders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id), total INTEGER NOT NULL, status TEXT NOT NULL, method TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'product', created_at TEXT NOT NULL, idempotency TEXT NOT NULL UNIQUE, coupon TEXT);
--> statement-breakpoint
CREATE TABLE order_items (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER REFERENCES products(id), title TEXT NOT NULL, author_id INTEGER, amount INTEGER NOT NULL, royalty INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, event_key TEXT NOT NULL UNIQUE, order_id INTEGER REFERENCES orders(id), author_id INTEGER, amount INTEGER NOT NULL, kind TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE favorites (user_id INTEGER NOT NULL, product_id INTEGER NOT NULL, PRIMARY KEY(user_id,product_id));
--> statement-breakpoint
CREATE TABLE activity (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, product_id INTEGER, kind TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, product_id INTEGER NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), body TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(user_id,product_id));
--> statement-breakpoint
CREATE TABLE downloads (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, product_id INTEGER NOT NULL, version_id INTEGER NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE download_tokens (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, product_id INTEGER NOT NULL, version_id INTEGER NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, message TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE audit (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, action TEXT NOT NULL, detail TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE payouts (id INTEGER PRIMARY KEY AUTOINCREMENT, author_id INTEGER NOT NULL, amount INTEGER NOT NULL, created_at TEXT NOT NULL, status TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX orders_user ON orders(user_id,status);
--> statement-breakpoint
CREATE INDEX ledger_author ON ledger(author_id,created_at);
--> statement-breakpoint
CREATE INDEX activity_user ON activity(user_id,kind);
--> statement-breakpoint
CREATE INDEX downloads_user ON downloads(user_id,product_id);
--> statement-breakpoint
ALTER TABLE subscriptions ADD COLUMN last_order_id INTEGER REFERENCES orders(id);
--> statement-breakpoint
CREATE TABLE subscription_events (key TEXT PRIMARY KEY, applied INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
ALTER TABLE products ADD COLUMN cover_key TEXT;
--> statement-breakpoint
ALTER TABLE notifications ADD COLUMN event_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX notifications_event ON notifications(event_key);
--> statement-breakpoint
ALTER TABLE activity ADD COLUMN order_id INTEGER;
--> statement-breakpoint
CREATE UNIQUE INDEX activity_conversion ON activity(order_id,product_id) WHERE kind='recommendation_conversion';
