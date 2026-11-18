-- Existing requests remain unchanged. Pending duplicates are checked inside a
-- transaction holding the requesting user's row lock, by exact catalogue IDs
-- or normalised manually entered programme and institution.
DROP INDEX IF EXISTS one_pending_credential_request;
CREATE INDEX IF NOT EXISTS pending_request_lookup
  ON credential_requests(user_id, request_type) WHERE status = 'pending';
