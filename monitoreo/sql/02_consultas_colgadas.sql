SELECT
    pid,
    usename AS usuario,
    coalesce(application_name, '(sin nombre)') AS aplicacion,
    client_addr::text AS ip_cliente,
    state AS estado,
    wait_event_type,
    wait_event,
    round(extract(epoch FROM (now() - query_start))::numeric, 2) AS duracion_segundos,
    round(extract(epoch FROM (now() - xact_start))::numeric, 2) AS transaccion_segundos,
    left(regexp_replace(query, '\s+', ' ', 'g'), 200) AS consulta
FROM pg_stat_activity
WHERE datname = current_database()
  AND pid <> pg_backend_pid()
  AND state IN ('active', 'idle in transaction', 'idle in transaction (aborted)')
  AND (now() - query_start) > interval '5 seconds'
ORDER BY duracion_segundos DESC;
