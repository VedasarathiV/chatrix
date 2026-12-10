-- 005: public share links for conversations.
CREATE TABLE IF NOT EXISTS conversation_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_shares_conversation ON conversation_shares(conversation_id);
CREATE INDEX IF NOT EXISTS idx_shares_token ON conversation_shares(token);

INSERT INTO schema_migrations (version) VALUES ('005_chat_options_shares')
ON CONFLICT (version) DO NOTHING;
