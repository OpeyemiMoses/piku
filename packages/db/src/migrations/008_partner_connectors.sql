-- Expand connector_call_records.task_type to audit all Fly.io Hack-mas partner connectors
-- (OpenRouter, Pinecone, Deepgram, Box, and WorkOS) cleanly in PostgreSQL & PGlite.
ALTER TABLE connector_call_records
  DROP CONSTRAINT IF EXISTS connector_call_records_task_type_check;

ALTER TABLE connector_call_records
  ADD CONSTRAINT connector_call_records_task_type_check
  CHECK (
    task_type IN (
      'diary',
      'conversation',
      'memory_embed',
      'memory_upsert',
      'memory_search',
      'voice_stt',
      'voice_tts',
      'vault_sync',
      'vault_read',
      'auth_audit'
    )
  );
