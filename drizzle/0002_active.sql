CREATE UNIQUE INDEX one_active ON games(player, day) WHERE outcome IS NULL;
