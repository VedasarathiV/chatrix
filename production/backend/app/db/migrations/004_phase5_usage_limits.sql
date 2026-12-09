-- Phase 5 Per-User Hosted Limits & Usage-Based Model Allocation
CREATE TABLE IF NOT EXISTS user_daily_usage (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  request_count INT NOT NULL DEFAULT 0,
  tokens_used INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, usage_date)
);

CREATE TABLE IF NOT EXISTS provider_model_usage (
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  request_count BIGINT NOT NULL DEFAULT 0,
  rate_limit_hits BIGINT NOT NULL DEFAULT 0,
  cooldown_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (provider, model)
);

INSERT INTO schema_migrations (version) VALUES ('004_phase5_usage_limits')
ON CONFLICT (version) DO NOTHING;

