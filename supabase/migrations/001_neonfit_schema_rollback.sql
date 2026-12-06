-- ============================================================================
-- NeonFit Gym Store — Migration 001 (Safe Rollback)
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_rec RECORD;
  v_has_rows BOOLEAN;
  v_tbl TEXT;
  v_col TEXT;
  v_policy TEXT;
  v_acl_stmt TEXT;
  v_orig_rls BOOLEAN;
  v_log_created BOOLEAN := FALSE;
  v_log_orig_rls BOOLEAN := FALSE;
BEGIN
  IF to_regclass('public._neonfit_migration_log') IS NULL THEN
    RAISE EXCEPTION 'ROLLBACK_ABORT: public._neonfit_migration_log not found.' USING ERRCODE = 'P0001';
  END IF;

  SELECT created_by_migration, COALESCE((metadata->>'original_rls_enabled')::BOOLEAN, FALSE)
  INTO v_log_created, v_log_orig_rls
  FROM public._neonfit_migration_log
  WHERE object_type = 'table' AND object_name = '_neonfit_migration_log';

  FOR v_rec IN
    SELECT object_name
    FROM public._neonfit_migration_log
    WHERE object_type = 'table'
      AND created_by_migration = TRUE
      AND object_name IN (
        'payment_reconciliations', 'gateway_sessions', 'payments',
        'order_items', 'orders', 'support_inquiries', 'admin_settings'
      )
  LOOP
    IF to_regclass('public.' || v_rec.object_name) IS NOT NULL THEN
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I)', v_rec.object_name) INTO v_has_rows;
      IF v_has_rows THEN
        RAISE EXCEPTION 'ROLLBACK_ABORT: Table public.% contains data. Archive/clear rows manually before rolling back.', v_rec.object_name
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
  END LOOP;

  FOR v_rec IN
    SELECT object_name FROM public._neonfit_migration_log
    WHERE object_type = 'policy' AND created_by_migration = TRUE
  LOOP
    v_tbl := split_part(v_rec.object_name, '.', 1);
    v_policy := split_part(v_rec.object_name, '.', 2);
    IF to_regclass('public.' || v_tbl) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_policy, v_tbl);
    END IF;
  END LOOP;

  FOR v_rec IN
    SELECT object_name, created_by_migration, original_definition, metadata
    FROM public._neonfit_migration_log
    WHERE object_type = 'function'
  LOOP
    IF v_rec.created_by_migration THEN
      EXECUTE format('DROP FUNCTION IF EXISTS public.%I(%s);', v_rec.object_name, v_rec.metadata->>'ident_args');
    ELSE
      IF v_rec.original_definition IS NULL THEN
        RAISE EXCEPTION 'ROLLBACK_ABORT: Missing original_definition for pre-existing function public.%.', v_rec.object_name
          USING ERRCODE = 'P0001';
      END IF;
      EXECUTE v_rec.original_definition;
      EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC, anon, authenticated, service_role;',
        v_rec.object_name, v_rec.metadata->>'ident_args');
      IF COALESCE((v_rec.metadata->>'has_explicit_acl')::BOOLEAN, FALSE) THEN
        FOR v_acl_stmt IN SELECT jsonb_array_elements_text(v_rec.metadata->'original_acl_statements') LOOP
          EXECUTE v_acl_stmt;
        END LOOP;
      ELSE
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO PUBLIC;',
          v_rec.object_name, v_rec.metadata->>'ident_args');
      END IF;
    END IF;
  END LOOP;

  FOR v_rec IN
    SELECT object_name FROM public._neonfit_migration_log
    WHERE object_type = 'index' AND created_by_migration = TRUE
  LOOP
    EXECUTE format('DROP INDEX IF EXISTS public.%I;', v_rec.object_name);
  END LOOP;

  FOREACH v_tbl IN ARRAY ARRAY[
    'payment_reconciliations', 'gateway_sessions', 'payments',
    'order_items', 'orders', 'support_inquiries', 'admin_settings'
  ] LOOP
    SELECT * INTO v_rec FROM public._neonfit_migration_log
    WHERE object_type = 'table' AND object_name = v_tbl;

    IF FOUND AND v_rec.created_by_migration THEN
      EXECUTE format('DROP TABLE IF EXISTS public.%I;', v_tbl);
    ELSIF FOUND AND NOT v_rec.created_by_migration AND to_regclass('public.' || v_tbl) IS NOT NULL THEN
      v_orig_rls := COALESCE((v_rec.metadata->>'original_rls_enabled')::BOOLEAN, FALSE);
      IF NOT v_orig_rls THEN
        EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY;', v_tbl);
      END IF;
    END IF;
  END LOOP;

  SELECT * INTO v_rec FROM public._neonfit_migration_log
  WHERE object_type = 'sequence' AND object_name = 'neonfit_order_ref_seq';
  IF FOUND AND v_rec.created_by_migration THEN
    DROP SEQUENCE IF EXISTS public.neonfit_order_ref_seq;
  END IF;

  FOR v_rec IN
    SELECT object_name FROM public._neonfit_migration_log
    WHERE object_type = 'column' AND created_by_migration = TRUE
  LOOP
    v_tbl := split_part(v_rec.object_name, '.', 1);
    v_col := split_part(v_rec.object_name, '.', 2);
    IF to_regclass('public.' || v_tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I DROP COLUMN IF EXISTS %I;', v_tbl, v_col);
    END IF;
  END LOOP;

  FOREACH v_tbl IN ARRAY ARRAY['categories', 'products'] LOOP
    SELECT * INTO v_rec FROM public._neonfit_migration_log
    WHERE object_type = 'table' AND object_name = v_tbl;
    IF FOUND AND to_regclass('public.' || v_tbl) IS NOT NULL THEN
      v_orig_rls := COALESCE((v_rec.metadata->>'original_rls_enabled')::BOOLEAN, FALSE);
      IF NOT v_orig_rls THEN
        EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY;', v_tbl);
      END IF;
    END IF;
  END LOOP;

  IF v_log_created THEN
    DROP TABLE IF EXISTS public._neonfit_migration_log;
  ELSIF NOT v_log_orig_rls THEN
    ALTER TABLE public._neonfit_migration_log DISABLE ROW LEVEL SECURITY;
  END IF;
END;
$$;

COMMIT;
