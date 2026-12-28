CREATE TABLE IF NOT EXISTS public.paypal_pending_orders (
  paypal_order_id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL,
  account_id BIGINT NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  app_base_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed', 'cancelled', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS paypal_pending_orders_order_code_idx
  ON public.paypal_pending_orders(order_code);

CREATE INDEX IF NOT EXISTS paypal_pending_orders_account_id_idx
  ON public.paypal_pending_orders(account_id);

-- The Node.js backend uses the service-role/secret key.
-- Keep this table backend-only; do not expose it through browser/API RLS policies.
ALTER TABLE public.paypal_pending_orders DISABLE ROW LEVEL SECURITY;
