SELECT
    relname AS tabla,
    n_live_tup AS filas_vivas,
    seq_scan AS escaneos_secuenciales,
    seq_tup_read AS filas_por_seq_scan,
    coalesce(idx_scan, 0) AS escaneos_por_indice,
    coalesce(idx_tup_fetch, 0) AS filas_por_indice,
    CASE
        WHEN (seq_scan + coalesce(idx_scan, 0)) = 0 THEN 100.00
        ELSE round((coalesce(idx_scan, 0)::numeric / (seq_scan + coalesce(idx_scan, 0))) * 100, 2)
    END AS pct_uso_indices
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY seq_tup_read DESC, seq_scan DESC;
