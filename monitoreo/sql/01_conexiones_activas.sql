WITH limite AS (
    SELECT setting::int AS max_connections
    FROM pg_settings
    WHERE name = 'max_connections'
),
resumen AS (
    SELECT
        count(*) AS total_conexiones,
        count(*) FILTER (WHERE state = 'active') AS activas,
        count(*) FILTER (WHERE state = 'idle') AS inactivas_idle,
        count(*) FILTER (WHERE state = 'idle in transaction') AS idle_in_transaction,
        count(*) FILTER (WHERE state = 'idle in transaction (aborted)') AS idle_aborted,
        count(*) FILTER (WHERE wait_event_type IS NOT NULL
                           AND state = 'active') AS esperando_recurso
    FROM pg_stat_activity
    WHERE datname = current_database()
)
SELECT
    now() AS time,
    current_database() AS base_datos,
    r.total_conexiones,
    l.max_connections,
    round((r.total_conexiones::numeric / l.max_connections) * 100, 2) AS pct_uso_conexiones,
    r.activas,
    r.inactivas_idle,
    r.idle_in_transaction,
    r.idle_aborted,
    r.esperando_recurso
FROM resumen r
CROSS JOIN limite l;
