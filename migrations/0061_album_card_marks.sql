-- Marks the player puts on a card of the album: locked (its spare copies cannot be sold or traded) and
-- favorite (a shortcut to find it). Existing cards start unmarked.
ALTER TABLE user_stickers ADD COLUMN locked INTEGER NOT NULL DEFAULT 0 CHECK (locked IN (0, 1));
ALTER TABLE user_stickers ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1));
