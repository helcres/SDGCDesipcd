-- SDGC DESIPcD 2026 - Tablas para Gestor de Archivos/Fotos (Google Drive) y Configuracion
-- 100% ASCII puro para evitar errores en el SQL Editor de Supabase Studio.

CREATE TABLE IF NOT EXISTS public.archivos_gestor (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  categoria TEXT NOT NULL DEFAULT 'GENERAL',
  descripcion TEXT DEFAULT '',
  tipo_archivo TEXT NOT NULL DEFAULT 'DOCUMENTO',
  mime_type TEXT DEFAULT 'application/octet-stream',
  tamano BIGINT DEFAULT 0,
  drive_file_id TEXT DEFAULT '',
  view_url TEXT DEFAULT '',
  preview_url TEXT DEFAULT '',
  thumb_url TEXT DEFAULT '',
  download_url TEXT DEFAULT '',
  fecha DATE DEFAULT CURRENT_DATE,
  creado_por TEXT DEFAULT '',
  creado_en TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_archivos_gestor_categoria
  ON public.archivos_gestor (categoria);

ALTER TABLE public.archivos_gestor ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS allow_all_archivos_gestor ON public.archivos_gestor;
CREATE POLICY allow_all_archivos_gestor
  ON public.archivos_gestor
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.config_sistema (
  id BIGSERIAL PRIMARY KEY,
  clave TEXT UNIQUE NOT NULL,
  valor TEXT DEFAULT '',
  modificado_por TEXT DEFAULT '',
  modificado_en TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.config_sistema ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS allow_all_config_sistema ON public.config_sistema;
CREATE POLICY allow_all_config_sistema
  ON public.config_sistema
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
