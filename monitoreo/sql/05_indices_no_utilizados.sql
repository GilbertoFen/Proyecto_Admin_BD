SELECT
    s.relname AS tabla,
    s.indexrelname AS indice,
    i.indisprimary AS es_pk,
    i.indisunique AS es_unique,
    s.idx_scan AS veces_usado,
    s.idx_tup_read AS entradas_leidas,
    round(pg_relation_size(s.indexrelid)::numeric / (1024 * 1024), 2) AS tamano_mb,
    pg_size_pretty(pg_relation_size(s.indexrelid)) AS tamano_legible
FROM pg_stat_user_indexes s
JOIN pg_index i ON i.indexrelid = s.indexrelid
WHERE s.schemaname = 'public'
ORDER BY s.idx_scan ASC, pg_relation_size(s.indexrelid) DESC;
