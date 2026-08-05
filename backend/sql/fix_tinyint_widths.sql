-- Patches an EXISTING connectly database in place: removes the deprecated
-- display-width from TINYINT(1) columns without dropping any data.
-- Safe to run multiple times.

USE connectly;

ALTER TABLE users
  MODIFY is_verified    TINYINT NOT NULL DEFAULT 0,
  MODIFY two_fa_enabled TINYINT NOT NULL DEFAULT 0;

ALTER TABLE refresh_tokens
  MODIFY revoked TINYINT NOT NULL DEFAULT 0;

ALTER TABLE auth_codes
  MODIFY consumed TINYINT NOT NULL DEFAULT 0;

ALTER TABLE meetings
  MODIFY recording TINYINT NOT NULL DEFAULT 0;

ALTER TABLE meeting_participants
  MODIFY co_host     TINYINT NOT NULL DEFAULT 0,
  MODIFY perm_mic    TINYINT NOT NULL DEFAULT 1,
  MODIFY perm_video  TINYINT NOT NULL DEFAULT 1,
  MODIFY perm_chat   TINYINT NOT NULL DEFAULT 1,
  MODIFY perm_screen TINYINT NOT NULL DEFAULT 0;

ALTER TABLE messages
  MODIFY is_read   TINYINT NOT NULL DEFAULT 0,
  MODIFY is_pinned TINYINT NOT NULL DEFAULT 0;

ALTER TABLE notifications
  MODIFY is_read TINYINT NOT NULL DEFAULT 0;
