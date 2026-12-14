-- Thumbs up now asks for an email: one per person, never shown publicly.
-- New rows use visitor = 'email:' + sha256(normalised email), so the existing
-- UNIQUE(visitor) constraint keeps it to one thumbs up per address.
ALTER TABLE thumbsup ADD COLUMN email TEXT;
