-- A provider identifier is only authoritative within the owner's finance records.
CREATE UNIQUE INDEX IF NOT EXISTS transactions_owner_plaid_txn_idx
  ON transactions (user_id, plaid_transaction_id);
DROP INDEX IF EXISTS transactions_plaid_txn_idx;
