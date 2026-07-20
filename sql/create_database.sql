-- Create the Market Pulse database (optional if using docker-compose,
-- which already sets MYSQL_DATABASE=market_pulse)
--
--   docker exec -it market-pulse-mysql mysql -uroot -pmysecretpassword -e "CREATE DATABASE IF NOT EXISTS market_pulse;"
--
-- Or with a manual container named my-mysql:
--   docker exec -it my-mysql mysql -uroot -pmysecretpassword -e "CREATE DATABASE IF NOT EXISTS market_pulse;"

CREATE DATABASE IF NOT EXISTS market_pulse
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Tables are created automatically by SQLAlchemy on first pipeline run
-- (src.db.init_db). See src/db/models.py for the schema.
