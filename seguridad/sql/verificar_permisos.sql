SELECT
    u.rolname  AS usuario_o_rol,
    u.rolcanlogin AS puede_iniciar_sesion,
    coalesce(string_agg(g.rolname, ', ' ORDER BY g.rolname), '(ninguno)') AS roles_asignados
FROM pg_roles u
LEFT JOIN pg_auth_members m ON m.member = u.oid
LEFT JOIN pg_roles g ON g.oid = m.roleid
WHERE u.rolname IN ('readonly', 'readwrite', 'etl_reader', 'grafana_reader', 'app_meliodas')
GROUP BY u.rolname, u.rolcanlogin
ORDER BY u.rolcanlogin ASC, u.rolname ASC;

