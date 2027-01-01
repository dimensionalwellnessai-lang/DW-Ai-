ALTER TABLE life_os_profiles ADD COLUMN IF NOT EXISTS calendar_credential text;
ALTER TABLE life_os_profiles ADD COLUMN IF NOT EXISTS calendar_sync jsonb;
