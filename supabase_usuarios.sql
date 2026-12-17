-- ═══════════════════════════════════════════════════════════════════════════════
-- SISTEMA PRIVADO DE USUARIOS Y ACCESOS — SDGC DESIPcD 2026
-- Ejecutar este script completo en Supabase -> SQL Editor -> New query -> Run
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.usuarios_sistema (
  id            BIGSERIAL PRIMARY KEY,
  nombre        TEXT NOT NULL,
  codigo_hash   TEXT NOT NULL UNIQUE,
  codigo_hint   TEXT NOT NULL DEFAULT '',
  rol           TEXT NOT NULL DEFAULT 'usuario' CHECK (rol IN ('admin', 'usuario')),
  activo        BOOLEAN NOT NULL DEFAULT true,
  creado_en     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  modificado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bloquear lectura directa de la tabla desde la API pública (anon)
ALTER TABLE public.usuarios_sistema ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.usuarios_sistema FROM anon, authenticated;

-- Usuarios iniciales (guardados como hash SHA-256 precalculado, sin códigos en texto plano)
-- Después de entrar como Admin en la web, cambia los códigos desde "Usuarios y Accesos"
INSERT INTO public.usuarios_sistema (nombre, codigo_hash, codigo_hint, rol, activo)
VALUES
  ('Benis Guzman',    'e2217d3e4e120c6a3372a1890f03e232b35ad659d71f7a62501a4ee204a3e66d', '******', 'admin',   true),
  ('Manuel Aumaitre', '2200a6d30ab9bf51ee8ee0acb89a876e39bda65cc2ad3075ec5f2261fb23dda0', '******', 'usuario', true),
  ('Anais Vasquez',   'd17f25ecfbcc7857f7bebea469308be0b2580943e96d13a3ad98a13675c4bfc2', '******', 'usuario', true)
ON CONFLICT (codigo_hash) DO NOTHING;

-- 1. Validar código al iniciar sesión (no expone la lista de usuarios ni códigos)
CREATE OR REPLACE FUNCTION public.validar_acceso(p_codigo TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_clean TEXT;
  v_hash  TEXT;
  v_user  RECORD;
BEGIN
  v_clean := trim(upper(coalesce(p_codigo, '')));
  IF v_clean = '' THEN
    RETURN jsonb_build_object('ok', false, 'msg', 'Ingresa un código.');
  END IF;

  v_hash := encode(sha256(convert_to(v_clean, 'UTF8')), 'hex');

  SELECT id, nombre, rol, activo
    INTO v_user
    FROM public.usuarios_sistema
   WHERE codigo_hash = v_hash
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'msg', 'Código incorrecto. Verifica e intenta de nuevo.');
  END IF;

  IF NOT v_user.activo THEN
    RETURN jsonb_build_object('ok', false, 'msg', 'Acceso desactivado. Contacta al administrador.');
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'id', v_user.id,
    'nombre', v_user.nombre,
    'rol', v_user.rol
  );
END;
$$;

-- 2. Listar usuarios (solo para administradores activos; nunca devuelve el código completo)
CREATE OR REPLACE FUNCTION public.admin_listar_usuarios(p_admin_codigo TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_hash  TEXT;
  v_admin RECORD;
  v_list  JSONB;
BEGIN
  v_hash := encode(sha256(convert_to(trim(upper(coalesce(p_admin_codigo, ''))), 'UTF8')), 'hex');

  SELECT id, rol, activo INTO v_admin
    FROM public.usuarios_sistema
   WHERE codigo_hash = v_hash AND activo = true AND rol = 'admin'
   LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', u.id,
        'nombre', u.nombre,
        'codigo_hint', u.codigo_hint,
        'rol', u.rol,
        'activo', u.activo,
        'creado_en', u.creado_en
      ) ORDER BY u.id ASC
    ),
    '[]'::jsonb
  ) INTO v_list
  FROM public.usuarios_sistema u;

  RETURN v_list;
END;
$$;

-- 3. Crear o editar usuario (solo para administradores activos)
CREATE OR REPLACE FUNCTION public.admin_guardar_usuario(
  p_admin_codigo TEXT,
  p_id           BIGINT,
  p_nombre       TEXT,
  p_nuevo_codigo TEXT,
  p_rol          TEXT,
  p_activo       BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_admin_hash TEXT;
  v_admin      RECORD;
  v_clean_name TEXT;
  v_clean_code TEXT;
  v_new_hash   TEXT;
  v_new_hint   TEXT;
  v_other_adm  INTEGER;
  v_new_id     BIGINT;
BEGIN
  v_admin_hash := encode(sha256(convert_to(trim(upper(coalesce(p_admin_codigo, ''))), 'UTF8')), 'hex');

  SELECT id, rol, activo INTO v_admin
    FROM public.usuarios_sistema
   WHERE codigo_hash = v_admin_hash AND activo = true AND rol = 'admin'
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'msg', 'No autorizado.');
  END IF;

  v_clean_name := trim(coalesce(p_nombre, ''));
  IF v_clean_name = '' THEN
    RETURN jsonb_build_object('ok', false, 'msg', 'El nombre es obligatorio.');
  END IF;

  IF p_rol NOT IN ('admin', 'usuario') THEN
    RETURN jsonb_build_object('ok', false, 'msg', 'Rol inválido.');
  END IF;

  v_clean_code := trim(upper(coalesce(p_nuevo_codigo, '')));

  IF p_id IS NULL THEN
    -- Crear nuevo usuario
    IF length(v_clean_code) < 4 THEN
      RETURN jsonb_build_object('ok', false, 'msg', 'El código debe tener al menos 4 caracteres.');
    END IF;
    v_new_hash := encode(sha256(convert_to(v_clean_code, 'UTF8')), 'hex');
    v_new_hint := '***' || right(v_clean_code, 2);

    IF EXISTS (SELECT 1 FROM public.usuarios_sistema WHERE codigo_hash = v_new_hash) THEN
      RETURN jsonb_build_object('ok', false, 'msg', 'Ese código ya está en uso por otro usuario.');
    END IF;

    INSERT INTO public.usuarios_sistema (nombre, codigo_hash, codigo_hint, rol, activo)
    VALUES (v_clean_name, v_new_hash, v_new_hint, p_rol, coalesce(p_activo, true))
    RETURNING id INTO v_new_id;

    RETURN jsonb_build_object('ok', true, 'id', v_new_id, 'updated_self', false);
  ELSE
    -- Editar usuario existente
    IF (NOT coalesce(p_activo, true)) OR (p_rol <> 'admin') THEN
      SELECT count(*) INTO v_other_adm
        FROM public.usuarios_sistema
       WHERE rol = 'admin' AND activo = true AND id <> p_id;
      IF v_other_adm = 0 THEN
        RETURN jsonb_build_object('ok', false, 'msg', 'Debe quedar al menos un administrador activo.');
      END IF;
    END IF;

    IF v_clean_code <> '' THEN
      IF length(v_clean_code) < 4 THEN
        RETURN jsonb_build_object('ok', false, 'msg', 'El nuevo código debe tener al menos 4 caracteres.');
      END IF;
      v_new_hash := encode(sha256(convert_to(v_clean_code, 'UTF8')), 'hex');
      v_new_hint := '***' || right(v_clean_code, 2);

      IF EXISTS (SELECT 1 FROM public.usuarios_sistema WHERE codigo_hash = v_new_hash AND id <> p_id) THEN
        RETURN jsonb_build_object('ok', false, 'msg', 'Ese código ya está en uso por otro usuario.');
      END IF;

      UPDATE public.usuarios_sistema
         SET nombre        = v_clean_name,
             codigo_hash   = v_new_hash,
             codigo_hint   = v_new_hint,
             rol           = p_rol,
             activo        = coalesce(p_activo, true),
             modificado_en = NOW()
       WHERE id = p_id;
    ELSE
      UPDATE public.usuarios_sistema
         SET nombre        = v_clean_name,
             rol           = p_rol,
             activo        = coalesce(p_activo, true),
             modificado_en = NOW()
       WHERE id = p_id;
    END IF;

    RETURN jsonb_build_object('ok', true, 'id', p_id, 'updated_self', (p_id = v_admin.id));
  END IF;
END;
$$;

-- 4. Eliminar usuario (solo para administradores activos)
CREATE OR REPLACE FUNCTION public.admin_eliminar_usuario(
  p_admin_codigo TEXT,
  p_id           BIGINT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_admin_hash TEXT;
  v_admin      RECORD;
BEGIN
  v_admin_hash := encode(sha256(convert_to(trim(upper(coalesce(p_admin_codigo, ''))), 'UTF8')), 'hex');

  SELECT id, rol, activo INTO v_admin
    FROM public.usuarios_sistema
   WHERE codigo_hash = v_admin_hash AND activo = true AND rol = 'admin'
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'msg', 'No autorizado.');
  END IF;

  IF p_id = v_admin.id THEN
    RETURN jsonb_build_object('ok', false, 'msg', 'No puedes eliminar tu propio usuario activo.');
  END IF;

  DELETE FROM public.usuarios_sistema WHERE id = p_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.validar_acceso(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_listar_usuarios(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_guardar_usuario(TEXT, BIGINT, TEXT, TEXT, TEXT, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_eliminar_usuario(TEXT, BIGINT) TO anon, authenticated;
