DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'cashier_tickets'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE cashier_tickets;
  END IF;
END;
$$;
