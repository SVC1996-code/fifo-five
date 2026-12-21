CREATE TABLE games (
  id TEXT NOT NULL PRIMARY KEY,
  player TEXT NOT NULL REFERENCES players(id),
  day TEXT NOT NULL,
  attempt INTEGER NOT NULL CHECK (attempt BETWEEN 1 AND 3),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('正常','困难')),
  moves TEXT NOT NULL,
  outcome TEXT CHECK (outcome IN ('win','draw','loss','resigned')),
  UNIQUE (player, day, attempt)
) STRICT;
