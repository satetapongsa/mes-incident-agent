-- 06_demo.sql : "Prepare demo" support. Keeps a copy (baseline) of the seeded data and restores it on request,
-- so a demo can be repeated without `docker compose down -v` and a new Oracle boot.
--
-- Runs after 05_seed.sql on first boot. It can also be run by hand on an existing volume
-- (as mesapp; the first two lines then fail harmlessly): the baseline becomes the data as it is at that moment.
--
-- Error codes: -20040 no baseline saved   -20041 agent cannot reset the demo   (-20006 user missing)
ALTER SESSION SET CONTAINER = FREEPDB1;
ALTER SESSION SET CURRENT_SCHEMA = MESAPP;
SET DEFINE OFF
SET SQLBLANKLINES ON

------------------------------------------------------------------
-- Baseline tables: same columns as the live tables, no constraints
------------------------------------------------------------------
DROP TABLE IF EXISTS bl_equipment PURGE;
DROP TABLE IF EXISTS bl_lots PURGE;
DROP TABLE IF EXISTS bl_lot_history PURGE;
DROP TABLE IF EXISTS bl_user_roles PURGE;
DROP TABLE IF EXISTS bl_db_sessions PURGE;
DROP TABLE IF EXISTS bl_incidents PURGE;
DROP TABLE IF EXISTS bl_worklogs PURGE;
DROP TABLE IF EXISTS bl_agent_runs PURGE;
DROP TABLE IF EXISTS bl_agent_steps PURGE;
DROP TABLE IF EXISTS bl_action_requests PURGE;
DROP TABLE IF EXISTS bl_audit_log PURGE;

CREATE TABLE bl_equipment       AS SELECT * FROM equipment       WHERE 1 = 0;
CREATE TABLE bl_lots            AS SELECT * FROM lots            WHERE 1 = 0;
CREATE TABLE bl_lot_history     AS SELECT * FROM lot_history     WHERE 1 = 0;
CREATE TABLE bl_user_roles      AS SELECT * FROM user_roles      WHERE 1 = 0;
CREATE TABLE bl_db_sessions     AS SELECT * FROM db_sessions     WHERE 1 = 0;
CREATE TABLE bl_incidents       AS SELECT * FROM incidents       WHERE 1 = 0;
CREATE TABLE bl_worklogs        AS SELECT * FROM worklogs        WHERE 1 = 0;
CREATE TABLE bl_agent_runs      AS SELECT * FROM agent_runs      WHERE 1 = 0;
CREATE TABLE bl_agent_steps     AS SELECT * FROM agent_steps     WHERE 1 = 0;
CREATE TABLE bl_action_requests AS SELECT * FROM action_requests WHERE 1 = 0;
CREATE TABLE bl_audit_log       AS SELECT * FROM audit_log       WHERE 1 = 0;

------------------------------------------------------------------
-- demo_pkg
------------------------------------------------------------------
CREATE OR REPLACE PACKAGE demo_pkg AS
  -- Copy the live data into the bl_* tables and remember when (no commit: the caller commits).
  PROCEDURE save_baseline;
  -- Replace all ticket, agent, approval, audit and MES data with the baseline, timestamps moved to "now".
  -- One transaction: the API call commits it, a test can roll it back.
  PROCEDURE reset_demo(p_user IN VARCHAR2, p_cur OUT SYS_REFCURSOR);
  PROCEDURE baseline_info(p_cur OUT SYS_REFCURSOR);
END demo_pkg;
/

CREATE OR REPLACE PACKAGE BODY demo_pkg AS
  c_key CONSTANT VARCHAR2(30) := 'demo_baseline_at';
  c_fmt CONSTANT VARCHAR2(40) := 'YYYY-MM-DD HH24:MI:SS.FF6';

  -- Children first, so foreign keys are never violated
  PROCEDURE delete_live IS
  BEGIN
    DELETE FROM agent_steps;
    DELETE FROM action_requests;
    DELETE FROM agent_runs;
    DELETE FROM worklogs;
    DELETE FROM incidents;
    DELETE FROM lot_history;
    DELETE FROM lots;
    DELETE FROM user_roles;
    DELETE FROM db_sessions;
    DELETE FROM equipment;
    DELETE FROM audit_log;
  END delete_live;

  PROCEDURE save_baseline IS
  BEGIN
    DELETE FROM bl_agent_steps;
    DELETE FROM bl_action_requests;
    DELETE FROM bl_agent_runs;
    DELETE FROM bl_worklogs;
    DELETE FROM bl_incidents;
    DELETE FROM bl_lot_history;
    DELETE FROM bl_lots;
    DELETE FROM bl_user_roles;
    DELETE FROM bl_db_sessions;
    DELETE FROM bl_equipment;
    DELETE FROM bl_audit_log;

    INSERT INTO bl_equipment       SELECT * FROM equipment;
    INSERT INTO bl_lots            SELECT * FROM lots;
    INSERT INTO bl_lot_history     SELECT * FROM lot_history;
    INSERT INTO bl_user_roles      SELECT * FROM user_roles;
    INSERT INTO bl_db_sessions     SELECT * FROM db_sessions;
    INSERT INTO bl_incidents       SELECT * FROM incidents;
    INSERT INTO bl_worklogs        SELECT * FROM worklogs;
    INSERT INTO bl_agent_runs      SELECT * FROM agent_runs;
    INSERT INTO bl_agent_steps     SELECT * FROM agent_steps;
    INSERT INTO bl_action_requests SELECT * FROM action_requests;
    INSERT INTO bl_audit_log       SELECT * FROM audit_log;

    -- Same clock as the column defaults (SYSTIMESTAMP stored in a TIMESTAMP column)
    MERGE INTO schema_info s
    USING (SELECT c_key AS k, TO_CHAR(CAST(SYSTIMESTAMP AS TIMESTAMP), c_fmt) AS v FROM dual) x
       ON (s.info_key = x.k)
     WHEN MATCHED THEN UPDATE SET s.info_value = x.v, s.updated_at = SYSTIMESTAMP
     WHEN NOT MATCHED THEN INSERT (info_key, info_value) VALUES (x.k, x.v);
  END save_baseline;

  PROCEDURE reset_demo(p_user IN VARCHAR2, p_cur OUT SYS_REFCURSOR) IS
    v_user   VARCHAR2(60) := SUBSTR(TRIM(p_user), 1, 60);
    v_at     VARCHAR2(200);
    v_base   TIMESTAMP;
    v_shift  INTERVAL DAY(9) TO SECOND(6);
    v_n      NUMBER;
  BEGIN
    IF v_user IS NULL THEN
      RAISE_APPLICATION_ERROR(-20006, 'User is required to reset the demo');
    END IF;
    IF LOWER(v_user) = 'agent' THEN
      RAISE_APPLICATION_ERROR(-20041, 'The agent cannot reset the demo');
    END IF;
    BEGIN
      SELECT info_value INTO v_at FROM schema_info WHERE info_key = c_key;
    EXCEPTION
      WHEN NO_DATA_FOUND THEN
        RAISE_APPLICATION_ERROR(-20040, 'No demo baseline saved yet - run db/init/06_demo.sql');
    END;
    v_base  := TO_TIMESTAMP(v_at, c_fmt);
    v_shift := CAST(SYSTIMESTAMP AS TIMESTAMP) - v_base;

    delete_live;

    -- Parents first. Ids are copied as they were; sequences and identity columns are already past them,
    -- so new tickets, lots and rows keep getting fresh numbers.
    INSERT INTO equipment       SELECT * FROM bl_equipment;
    INSERT INTO lots            SELECT * FROM bl_lots;
    INSERT INTO lot_history     SELECT * FROM bl_lot_history;
    INSERT INTO user_roles      SELECT * FROM bl_user_roles;
    INSERT INTO db_sessions     SELECT * FROM bl_db_sessions;
    INSERT INTO incidents       SELECT * FROM bl_incidents;
    INSERT INTO worklogs        SELECT * FROM bl_worklogs;
    INSERT INTO agent_runs      SELECT * FROM bl_agent_runs;
    INSERT INTO agent_steps     SELECT * FROM bl_agent_steps;
    INSERT INTO action_requests SELECT * FROM bl_action_requests;
    INSERT INTO audit_log       SELECT * FROM bl_audit_log;

    -- Move every timestamp forward so "last 30 days", ages and heartbeats look as they did right after the seed
    UPDATE incidents       SET created_at = created_at + v_shift, updated_at = updated_at + v_shift,
                               resolved_at = resolved_at + v_shift;
    UPDATE worklogs        SET created_at = created_at + v_shift;
    UPDATE equipment       SET last_heartbeat = last_heartbeat + v_shift, updated_at = updated_at + v_shift;
    UPDATE lots            SET updated_at = updated_at + v_shift;
    UPDATE lot_history     SET created_at = created_at + v_shift;
    UPDATE user_roles      SET granted_at = granted_at + v_shift;
    UPDATE db_sessions     SET started_at = started_at + v_shift;
    UPDATE agent_runs      SET started_at = started_at + v_shift, finished_at = finished_at + v_shift;
    UPDATE agent_steps     SET created_at = created_at + v_shift;
    UPDATE action_requests SET created_at = created_at + v_shift, decided_at = decided_at + v_shift,
                               executed_at = executed_at + v_shift;
    UPDATE audit_log       SET at_time = at_time + v_shift;

    SELECT COUNT(*) INTO v_n FROM incidents;
    audit_pkg.add_entry(v_user, 'demo_reset', 'all demo data',
                        'baseline ' || v_at, v_n || ' incidents restored');

    OPEN p_cur FOR
      SELECT v_base AS baseline_at,
             (SELECT COUNT(*) FROM incidents) AS incidents,
             (SELECT COUNT(*) FROM incidents WHERE status NOT IN ('Resolved', 'Closed')) AS open_incidents,
             (SELECT COUNT(*) FROM lots) AS lots,
             (SELECT COUNT(*) FROM lots WHERE status = 'Hold') AS lots_on_hold,
             (SELECT COUNT(*) FROM equipment) AS equipment
        FROM dual;
  END reset_demo;

  PROCEDURE baseline_info(p_cur OUT SYS_REFCURSOR) IS
  BEGIN
    OPEN p_cur FOR
      SELECT (SELECT TO_TIMESTAMP(info_value, c_fmt) FROM schema_info WHERE info_key = c_key) AS baseline_at,
             (SELECT COUNT(*) FROM bl_incidents) AS incidents,
             (SELECT COUNT(*) FROM bl_lots) AS lots
        FROM dual;
  END baseline_info;
END demo_pkg;
/

SHOW ERRORS

-- Take the baseline now (first boot: right after the seed)
BEGIN
  demo_pkg.save_baseline;
  COMMIT;
END;
/

SELECT 'demo baseline=' || info_value AS demo_check FROM schema_info WHERE info_key = 'demo_baseline_at';
