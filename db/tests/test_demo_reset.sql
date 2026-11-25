-- PL/SQL tests for demo_pkg.reset_demo ("Prepare demo" button).
-- Run: docker compose exec -T oracle sqlplus -s mesapp/MesApp_2026@//localhost/FREEPDB1 < db/tests/test_demo_reset.sql
-- The reset runs inside a savepoint and is rolled back at the end: the live demo data is not changed.
SET SERVEROUTPUT ON SIZE UNLIMITED
SET FEEDBACK OFF
WHENEVER SQLERROR EXIT FAILURE

DECLARE
  v_id      VARCHAR2(15);
  v_cur     SYS_REFCURSOR;
  v_at      TIMESTAMP;
  v_inc     NUMBER;
  v_open    NUMBER;
  v_lots    NUMBER;
  v_hold    NUMBER;
  v_eq      NUMBER;
  v_n       NUMBER;
  v_max     TIMESTAMP;
  v_before  NUMBER;
  v_pass    PLS_INTEGER := 0;
  v_fail    PLS_INTEGER := 0;

  PROCEDURE ok(p_name VARCHAR2, p_cond BOOLEAN) IS
  BEGIN
    IF p_cond THEN
      v_pass := v_pass + 1;
      DBMS_OUTPUT.PUT_LINE('PASS  ' || p_name);
    ELSE
      v_fail := v_fail + 1;
      DBMS_OUTPUT.PUT_LINE('FAIL  ' || p_name);
    END IF;
  END;

  PROCEDURE expect_error(p_name VARCHAR2, p_code PLS_INTEGER, p_sql VARCHAR2) IS
  BEGIN
    EXECUTE IMMEDIATE p_sql;
    ok(p_name || ' (expected ORA' || p_code || ', got no error)', FALSE);
  EXCEPTION
    WHEN OTHERS THEN
      ok(p_name || ' -> ' || REGEXP_SUBSTR(SQLERRM, '^[^' || CHR(10) || ']+'), SQLCODE = p_code);
  END;
BEGIN
  SAVEPOINT test_start;
  SELECT COUNT(*) INTO v_before FROM incidents;

  SELECT COUNT(*) INTO v_n FROM schema_info WHERE info_key = 'demo_baseline_at';
  ok('baseline timestamp saved', v_n = 1);
  SELECT COUNT(*) INTO v_n FROM bl_incidents;
  ok('baseline has incidents', v_n > 0);

  expect_error('agent cannot reset the demo', -20041,
               'DECLARE c SYS_REFCURSOR; BEGIN demo_pkg.reset_demo(''agent'', c); END;');
  expect_error('user is required', -20006,
               'DECLARE c SYS_REFCURSOR; BEGIN demo_pkg.reset_demo(''  '', c); END;');

  -- something a demo would leave behind
  incident_pkg.create_incident('TEST demo leftover', 'unit test', 3, NULL, NULL, 'MES', 'Lot Management', 'Lot Hold',
                               'WB-01', 'unit_test', 'manual', NULL, v_id);

  demo_pkg.reset_demo('unit_test', v_cur);
  FETCH v_cur INTO v_at, v_inc, v_open, v_lots, v_hold, v_eq;
  CLOSE v_cur;

  SELECT COUNT(*) INTO v_n FROM incidents WHERE incident_id = v_id;
  ok('ticket made after the baseline is gone', v_n = 0);
  SELECT COUNT(*) INTO v_n FROM bl_incidents;
  ok('incident count equals baseline (' || v_inc || ')', v_inc = v_n);
  SELECT COUNT(*) INTO v_n FROM bl_lots;
  ok('lot count equals baseline (' || v_lots || ')', v_lots = v_n);
  ok('open tickets restored (' || v_open || ')', v_open > 0);
  ok('lots on hold restored (' || v_hold || ')', v_hold > 0);
  ok('equipment restored (' || v_eq || ')', v_eq > 0);

  SELECT MAX(created_at) INTO v_max FROM incidents;
  ok('newest ticket moved to about now', v_max > CAST(SYSTIMESTAMP AS TIMESTAMP) - INTERVAL '1' DAY
                                     AND v_max <= CAST(SYSTIMESTAMP AS TIMESTAMP) + INTERVAL '1' MINUTE);
  SELECT COUNT(*) INTO v_n FROM audit_log WHERE what = 'demo_reset' AND who = 'unit_test';
  ok('reset is written to the audit log', v_n = 1);

  ROLLBACK TO test_start;
  SELECT COUNT(*) INTO v_n FROM incidents;
  ok('rollback restores the live data (reset is one transaction)', v_n = v_before);
  ROLLBACK;

  DBMS_OUTPUT.PUT_LINE('----');
  DBMS_OUTPUT.PUT_LINE(v_pass || ' passed, ' || v_fail || ' failed');
  IF v_fail > 0 THEN
    RAISE_APPLICATION_ERROR(-20999, v_fail || ' test(s) failed');
  END IF;
END;
/
EXIT
