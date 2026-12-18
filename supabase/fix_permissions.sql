-- Libera acesso da API (role authenticated) às tabelas e sequências do schema public
-- A segurança por usuário continua garantida pelas políticas RLS (sama.beachsports@gmail.com)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
