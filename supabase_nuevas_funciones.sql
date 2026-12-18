-- ===========================================================================
-- NUEVAS FUNCIONES: OFICIOS, PDFs CLASIFICADOS, JORNADAS (UPP/PIE/AMP/EPIs)
-- Pegar completo en Supabase -> SQL Editor -> New query -> Run
-- ===========================================================================

-- 1. Columnas PDF en Clasificados y Calificados
ALTER TABLE public.clasificados
  ADD COLUMN IF NOT EXISTS pdf_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS pdf_nombre TEXT DEFAULT '';

-- 2. Tabla de Oficios
CREATE TABLE IF NOT EXISTS public.oficios (
  id             BIGSERIAL PRIMARY KEY,
  codigo         TEXT NOT NULL DEFAULT '',
  fecha          DATE,
  tipo           TEXT NOT NULL DEFAULT 'ENVIADO',
  destinatario   TEXT DEFAULT '',
  asunto         TEXT DEFAULT '',
  observacion    TEXT DEFAULT '',
  pdf_url        TEXT DEFAULT '',
  pdf_nombre     TEXT DEFAULT '',
  creado_por     TEXT DEFAULT '',
  creado_en      TIMESTAMPTZ DEFAULT NOW(),
  modificado_por TEXT DEFAULT '',
  modificado_en  TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.oficios ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "allow_all_oficios" ON public.oficios;
CREATE POLICY "allow_all_oficios" ON public.oficios FOR ALL TO anon USING (true) WITH CHECK (true);

-- 3. Tabla de Jornadas Especiales (UPP, Pie equinovaro, Amputados, extras + EPIs)
CREATE TABLE IF NOT EXISTS public.jornadas_especiales (
  id             BIGSERIAL PRIMARY KEY,
  tipo_jornada   TEXT NOT NULL DEFAULT 'UPP (ULCERAS POR PRESION)',
  fecha          DATE,
  lugar          TEXT DEFAULT '',
  parroquia      TEXT DEFAULT '',
  municipio      TEXT DEFAULT 'TUCUPITA',
  personas       INTEGER DEFAULT 0,
  f              INTEGER DEFAULT 0,
  m              INTEGER DEFAULT 0,
  observacion    TEXT DEFAULT '',
  pacientes      JSONB DEFAULT '[]'::jsonb,
  creado_por     TEXT DEFAULT '',
  creado_en      TIMESTAMPTZ DEFAULT NOW(),
  modificado_por TEXT DEFAULT '',
  modificado_en  TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.jornadas_especiales ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "allow_all_jornadas_especiales" ON public.jornadas_especiales;
CREATE POLICY "allow_all_jornadas_especiales" ON public.jornadas_especiales FOR ALL TO anon USING (true) WITH CHECK (true);

-- 4. Bucket de Storage para PDFs (Oficios y Clasificados)
INSERT INTO storage.buckets (id, name, public)
VALUES ('documentos', 'documentos', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "docs_select_anon" ON storage.objects;
CREATE POLICY "docs_select_anon" ON storage.objects FOR SELECT TO anon USING (bucket_id = 'documentos');

DROP POLICY IF EXISTS "docs_insert_anon" ON storage.objects;
CREATE POLICY "docs_insert_anon" ON storage.objects FOR INSERT TO anon WITH CHECK (bucket_id = 'documentos');

DROP POLICY IF EXISTS "docs_update_anon" ON storage.objects;
CREATE POLICY "docs_update_anon" ON storage.objects FOR UPDATE TO anon USING (bucket_id = 'documentos');

DROP POLICY IF EXISTS "docs_delete_anon" ON storage.objects;
CREATE POLICY "docs_delete_anon" ON storage.objects FOR DELETE TO anon USING (bucket_id = 'documentos');
