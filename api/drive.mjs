// Proxy serverless (Vercel Function - Node.js Fluid Compute)
// Evita bloqueos CORS/redirects entre el navegador y Google Apps Script
// y traduce errores HTML de Google a mensajes claros en espanol.

function validateScriptUrl(url) {
  const s = String(url || '').trim();
  if (!s) return 'Pega la URL de la Aplicacion web de Google Apps Script.';
  if (!/^https:\/\/script\.google\.com\/macros\/s\//i.test(s)) {
    return 'La URL debe empezar con https://script.google.com/macros/s/';
  }
  if (/\/dev(\?.*)?$/i.test(s)) {
    return 'Usaste la URL de prueba (/dev). Copia la URL de Aplicacion web que termina en /exec.';
  }
  if (!/\/exec(\?.*)?$/i.test(s)) {
    return 'La URL parece incompleta: asegurate de copiarla entera hasta /exec.';
  }
  return null;
}

function diagnoseHtmlError(txt, status) {
  const s = String(txt || '');
  if (/accounts\.google\.com|ServiceLogin|Inicia sesi|Sign in/i.test(s) || status === 401 || status === 403) {
    return 'Acceso restringido en Apps Script: en "Quien tiene acceso" debes elegir "Cualquier persona" (no "Solo yo" ni "Cualquier usuario con cuenta de Google") y crear una Nueva implementacion.';
  }
  if (/doPost|Funci[oó]n de secuencia|Script function not found/i.test(s)) {
    return 'No se encontro la funcion doPost en Apps Script. Verifica que pegaste google_apps_script_drive.gs, guarda (Ctrl+S) y crea una Nueva implementacion.';
  }
  if (/Autorizaci|Authorization|permission|permiso/i.test(s)) {
    return 'Falta autorizar permisos de Google Drive en Apps Script (ejecuta autorizarPermisosDrive -> Configuracion avanzada -> Ir al proyecto (no seguro) -> Permitir).';
  }
  if (status === 404 || /Page not found|P[aá]gina no encontrada|Lo sentimos/i.test(s)) {
    return 'URL no encontrada (HTTP ' + status + '). Verifica que copiaste la URL /exec completa de una implementacion activa.';
  }
  const titleMatch = s.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const clean = (titleMatch ? titleMatch[1] : s.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
  return 'Respuesta no JSON de Google (HTTP ' + status + '): ' + (clean || 'Error desconocido');
}

export async function GET() {
  return Response.json({ ok: true, service: 'SDGC Drive Proxy' });
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, msg: 'Solicitud JSON invalida.' }, { status: 400 });
  }

  const scriptUrl = String((body && body.scriptUrl) || '').trim();
  const payload = (body && body.payload) || {};

  const urlErr = validateScriptUrl(scriptUrl);
  if (urlErr) {
    return Response.json({ ok: false, msg: urlErr }, { status: 400 });
  }

  try {
    let currentUrl = scriptUrl;
    let method = 'POST';
    let reqBody = JSON.stringify(payload);
    let res = null;

    for (let hop = 0; hop < 6; hop++) {
      res = await fetch(currentUrl, {
        method,
        redirect: 'manual',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
          'Accept': 'application/json, text/plain, */*'
        },
        body: reqBody
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) break;
        const nextUrl = new URL(loc, currentUrl).toString();
        if (/accounts\.google\.com|ServiceLogin/i.test(nextUrl)) {
          return Response.json({
            ok: false,
            msg: 'Acceso restringido en Apps Script: en "Quien tiene acceso" debes elegir "Cualquier persona" (no "Solo yo" ni "Cualquier usuario con cuenta de Google") y crear una Nueva implementacion.'
          }, { status: 200 });
        }
        currentUrl = nextUrl;
        if (res.status === 307 || res.status === 308) {
          // Mantiene metodo y cuerpo
        } else {
          method = 'GET';
          reqBody = undefined;
        }
        continue;
      }
      break;
    }

    if (!res) {
      return Response.json({ ok: false, msg: 'Sin respuesta de Google Apps Script.' }, { status: 502 });
    }

    const txt = await res.text();
    try {
      const parsed = JSON.parse(txt);
      return Response.json(parsed, { status: 200 });
    } catch {
      return Response.json({
        ok: false,
        msg: diagnoseHtmlError(txt, res.status)
      }, { status: 200 });
    }
  } catch (err) {
    return Response.json({
      ok: false,
      msg: 'Error conectando con Google Apps Script desde el servidor: ' + (err && err.message ? err.message : 'Red')
    }, { status: 502 });
  }
}
