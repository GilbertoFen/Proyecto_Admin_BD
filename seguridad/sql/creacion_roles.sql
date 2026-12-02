REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON DATABASE meliodas FROM PUBLIC;

CREATE ROLE readonly;
CREATE ROLE readwrite;

-- Permisos para el rol: readonly
GRANT CONNECT ON DATABASE meliodas TO readonly;
GRANT USAGE ON SCHEMA public TO readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO readonly;

-- Permisos para el rol: readwrite
GRANT CONNECT ON DATABASE meliodas TO readwrite;
GRANT USAGE, CREATE ON SCHEMA public TO readwrite;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO readwrite;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO readwrite;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO readwrite;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO readwrite;


CREATE USER etl_reader WITH PASSWORD 'password_readonly';
CREATE USER grafana_reader WITH PASSWORD 'password_grafana';
CREATE USER app_meliodas WITH PASSWORD 'password_dev';

GRANT readonly TO etl_reader;
GRANT readonly TO grafana_reader;
GRANT readwrite TO app_meliodas;
