-- Expand box_vault_files to support Active Reading Satchel, Field Report Chronicles, and Shared Friendship Almanacs

ALTER TABLE box_vault_files
  DROP CONSTRAINT IF EXISTS box_vault_files_folder_check;

ALTER TABLE box_vault_files
  ADD CONSTRAINT box_vault_files_folder_check
  CHECK (folder IN ('Diaries', 'Photos', 'Mailbox', 'Reading', 'Chronicles', 'Shared'));

ALTER TABLE box_vault_files
  DROP CONSTRAINT IF EXISTS box_vault_files_source_type_check;

ALTER TABLE box_vault_files
  ADD CONSTRAINT box_vault_files_source_type_check
  CHECK (source_type IN ('diary', 'photo', 'caretaker_letter', 'companion_reply', 'reading_note', 'field_report', 'shared_almanac'));
