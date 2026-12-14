-- Execute com a identidade administrativa após aplicar as migrações.
BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'urbs_runtime') THEN
        CREATE ROLE urbs_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO urbs_runtime;
GRANT SELECT, INSERT, UPDATE (disponivel_em) ON public.capturas TO urbs_runtime;
GRANT SELECT, INSERT, UPDATE ON public.analise_tentativas, public.resultados_atuais TO urbs_runtime;
GRANT SELECT (email), INSERT ON public.solicitacoes_acesso TO urbs_runtime;

REVOKE ALL PRIVILEGES ON TABLE
    public.capturas, public.analise_tentativas, public.resultados_atuais, public.solicitacoes_acesso
    FROM PUBLIC;

DO $$
DECLARE
    papel name;
BEGIN
    FOR papel IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') LOOP
        EXECUTE format(
            'REVOKE ALL PRIVILEGES ON TABLE
             public.capturas, public.analise_tentativas, public.resultados_atuais,
             public.solicitacoes_acesso FROM %I',
            papel
        );
    END LOOP;
END
$$;

DROP POLICY IF EXISTS urbs_runtime_capturas ON public.capturas;
CREATE POLICY urbs_runtime_capturas ON public.capturas TO urbs_runtime
    USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS urbs_runtime_tentativas ON public.analise_tentativas;
CREATE POLICY urbs_runtime_tentativas ON public.analise_tentativas TO urbs_runtime
    USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS urbs_runtime_resultados ON public.resultados_atuais;
CREATE POLICY urbs_runtime_resultados ON public.resultados_atuais TO urbs_runtime
    USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS urbs_runtime_solicitacoes ON public.solicitacoes_acesso;
CREATE POLICY urbs_runtime_solicitacoes ON public.solicitacoes_acesso TO urbs_runtime
    USING (true) WITH CHECK (true);

COMMIT;
