-- Kiosk lock held by the server per sign-in: while set, that session may only bill.
ALTER TABLE auth_sessions ADD COLUMN kiosk_ref TEXT CHECK(kiosk_ref IS NULL OR length(kiosk_ref)=64);
