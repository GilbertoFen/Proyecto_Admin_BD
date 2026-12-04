WITH db_total AS (
    SELECT pg_database_size(current_database()) AS db_bytes
)
SELECT
    c.relname AS tabla,
    s.n_live_tup AS filas_estimadas,
    round(pg_table_size(c.oid)::numeric / (1024 * 1024), 2) AS datos_mb,
    round(pg_indexes_size(c.oid)::numeric / (1024 * 1024), 2) AS indices_mb,
    round(pg_total_relation_size(c.oid)::numeric / (1024 * 1024), 2) AS total_mb,
    pg_size_pretty(pg_total_relation_size(c.oid)) AS total_legible,
    round((pg_total_relation_size(c.oid)::numeric / d.db_bytes) * 100, 2) AS pct_de_la_bd,
    pg_size_pretty(d.db_bytes) AS tamano_total_bd
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
CROSS JOIN db_total d
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
ORDER BY pg_total_relation_size(c.oid) DESC;
