-- Idempotency keys for broadcasts triggered by scheduled events.
CREATE TABLE push_dispatches (
  dispatch_key TEXT PRIMARY KEY NOT NULL,
  dispatched_at INTEGER NOT NULL
);
