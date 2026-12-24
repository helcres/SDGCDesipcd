// ═══════════════════════════════════════════════════════════════════════════════
// MÓDULO: GESTOR DE ARCHIVOS Y FOTOS (GOOGLE DRIVE + SUPABASE) — SDGC DESIPcD 2026
// ═══════════════════════════════════════════════════════════════════════════════

(function(){
  var BASE_CATS = [
    'GENERAL',
    'JORNADAS',
    'SESIONES EDUCATIVAS',
    'CLASIFICADOS',
    'OFICIOS',
    'CASACOIMA',
    'EVIDENCIA FOTOGRAFICA'
  ];
  var MAX_FILE_BYTES = 25 * 1024 * 1024;
  var COMPRESS_THRESHOLD = 700 * 1024;
  var PROXY_MAX_CHARS = 4100000;
  var CONFIG_KEY = 'drive_script_url';
  var FOLDERS_KEY = 'drive_carpetas';
  var LS_KEY = 'desipcd_drive_url';
  var LS_FOLDERS_KEY = 'desipcd_drive_folders';
  var _isSyncing = false;
  var _needsScriptUpdate = false;

  function getDriveScriptUrl(){
    var rows = (window.DB && DB.config_sistema) || [];
    var found = rows.find(function(r){ return r.clave === CONFIG_KEY; });
    if(found && found.valor && String(found.valor).trim()){
      return String(found.valor).trim();
    }
    try { return (localStorage.getItem(LS_KEY) || '').trim(); }
    catch(e){ return ''; }
  }

  function saveDriveScriptUrl(url, cb){
    url = String(url || '').trim();
    try {
      if(url) localStorage.setItem(LS_KEY, url);
      else localStorage.removeItem(LS_KEY);
    } catch(e){}

    if(!supa){ cb(false, 'Sin conexión a Supabase'); return; }
    var payload = {
      clave: CONFIG_KEY,
      valor: url,
      modificado_por: currentUserName || 'Admin',
      modificado_en: new Date().toISOString()
    };
    supa.from('config_sistema').upsert(payload, { onConflict: 'clave' }).select().then(function(res){
      if(res.error){
        cb(false, res.error.message || 'Error guardando en config_sistema');
        return;
      }
      if(!DB.config_sistema) DB.config_sistema = [];
      var idx = DB.config_sistema.findIndex(function(r){ return r.clave === CONFIG_KEY; });
      var row = (res.data && res.data[0]) ? res.data[0] : payload;
      if(idx >= 0) DB.config_sistema[idx] = row;
      else DB.config_sistema.push(row);
      cb(true, null);
    }).catch(function(err){
      cb(false, err && err.message ? err.message : 'Error de red');
    });
  }

  function validateScriptUrlClient(url){
    var s = String(url || '').trim();
    if(!s) return 'URL de Google Apps Script no configurada.';
    if(!/^https:\/\/script\.google\.com\/macros\/s\//i.test(s)){
      return 'La URL debe empezar con https://script.google.com/macros/s/';
    }
    if(/\/dev(\?.*)?$/i.test(s)){
      return 'Usaste la URL de prueba (/dev). Copia la URL de Aplicación web que termina en /exec.';
    }
    if(!/\/exec(\?.*)?$/i.test(s)){
      return 'La URL parece incompleta: asegúrate de copiarla entera hasta /exec.';
    }
    return null;
  }

  function fetchDirectDrive(url, payload, cb){
    // text/plain evita el preflight OPTIONS (CORS) que Google Apps Script no responde
    fetch(url, {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function(res){
      return res.text().then(function(txt){
        try {
          var data = JSON.parse(txt);
          cb(data);
        } catch(e){
          cb({ ok:false, msg:'Respuesta inválida de Apps Script (verifica que esté implementado con acceso "Cualquier persona").' });
        }
      });
    }).catch(function(err){
      cb({ ok:false, msg:'No se pudo conectar directo con Google Drive (' + (err && err.message ? err.message : 'Red/CORS') + '). Verifica que "Quién tiene acceso" sea "Cualquier persona", la URL termine en /exec y que no haya bloqueador activo.' });
    });
  }

  function sendToDrive(url, payload, cb){
    url = String(url || '').trim();
    var errMsg = validateScriptUrlClient(url);
    if(errMsg){ cb({ ok:false, msg:errMsg }); return; }

    var proxyBody = JSON.stringify({ scriptUrl: url, payload: payload });
    if(proxyBody.length > PROXY_MAX_CHARS){
      fetchDirectDrive(url, payload, cb);
      return;
    }

    fetch('/api/drive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: proxyBody
    }).then(function(res){
      if(res.status === 404){
        // Entorno local sin funcion serverless /api/drive -> fallback directo
        fetchDirectDrive(url, payload, cb);
        return null;
      }
      return res.text().then(function(txt){
        try {
          cb(JSON.parse(txt));
        } catch(e){
          cb({ ok:false, msg:'Respuesta inesperada del proxy /api/drive (HTTP ' + res.status + ').' });
        }
      });
    }).catch(function(){
      fetchDirectDrive(url, payload, cb);
    });
  }

  function callDriveScript(payload, cb){
    sendToDrive(getDriveScriptUrl(), payload, cb);
  }

  function formatBytes(bytes){
    var n = Number(bytes) || 0;
    if(n < 1024) return n + ' B';
    if(n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    if(n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + ' MB';
    return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }

  function getFileExt(name, mime){
    var s = String(name || '');
    var dot = s.lastIndexOf('.');
    if(dot > 0 && dot < s.length - 1){
      return s.slice(dot + 1).toUpperCase().slice(0, 6);
    }
    var m = String(mime || '').toLowerCase();
    if(m.indexOf('pdf') >= 0) return 'PDF';
    if(m.indexOf('sheet') >= 0 || m.indexOf('excel') >= 0) return 'XLSX';
    if(m.indexOf('word') >= 0) return 'DOCX';
    if(m.indexOf('presentation') >= 0) return 'PPTX';
    if(m.indexOf('image/') === 0) return m.slice(6).toUpperCase().slice(0, 5);
    return 'ARCH';
  }

  function isImageFile(file){
    return file && /^image\//i.test(file.type || '') && !/gif|svg/i.test(file.type || '');
  }

  function normalizeCatList(arr){
    var set = {};
    (arr || []).forEach(function(c){
      var parts = String(c || '').split('/').map(function(p){ return p.trim().replace(/\s+/g, ' ').toUpperCase(); }).filter(Boolean);
      if(parts.length) set[parts.join(' / ')] = true;
    });
    return Object.keys(set).sort();
  }

  function getSavedDriveFolders(){
    var rows = (window.DB && DB.config_sistema) || [];
    var found = rows.find(function(r){ return r.clave === FOLDERS_KEY; });
    if(found && found.valor){
      try {
        var parsed = JSON.parse(found.valor);
        if(Array.isArray(parsed)) return normalizeCatList(parsed);
      } catch(e){}
    }
    try {
      var ls = JSON.parse(localStorage.getItem(LS_FOLDERS_KEY) || '[]');
      return Array.isArray(ls) ? normalizeCatList(ls) : [];
    } catch(e){ return []; }
  }

  function saveDriveFolders(foldersArr, cb){
    var clean = normalizeCatList(foldersArr);
    var jsonStr = JSON.stringify(clean);
    try { localStorage.setItem(LS_FOLDERS_KEY, jsonStr); } catch(e){}
    if(!supa){ if(cb) cb(false); return; }
    var payload = {
      clave: FOLDERS_KEY,
      valor: jsonStr,
      modificado_por: currentUserName || 'Sistema',
      modificado_en: new Date().toISOString()
    };
    supa.from('config_sistema').upsert(payload, { onConflict: 'clave' }).select().then(function(res){
      if(!res.error){
        if(!DB.config_sistema) DB.config_sistema = [];
        var idx = DB.config_sistema.findIndex(function(r){ return r.clave === FOLDERS_KEY; });
        var row = (res.data && res.data[0]) ? res.data[0] : payload;
        if(idx >= 0) DB.config_sistema[idx] = row;
        else DB.config_sistema.push(row);
        if(cb) cb(true);
      } else {
        if(cb) cb(false);
      }
    }).catch(function(){ if(cb) cb(false); });
  }

  function getAllCategories(){
    var set = {};
    BASE_CATS.forEach(function(c){ set[c] = true; });
    getSavedDriveFolders().forEach(function(c){ if(c) set[c] = true; });
    ((window.DB && DB.archivos_gestor) || []).forEach(function(r){
      var c = String(r.categoria || '').trim().toUpperCase();
      if(c) set[c] = true;
    });
    return Object.keys(set).sort();
  }

  function populateCategories(){
    var cats = getAllCategories();
    var sel = document.getElementById('gestor-cat-sel');
    if(sel){
      var prev = sel.value;
      sel.innerHTML = '<option value="">Todas las carpetas</option>' + cats.map(function(c){
        return '<option value="'+esc(c)+'">'+esc(c)+'</option>';
      }).join('');
      if(prev && cats.indexOf(prev) >= 0) sel.value = prev;
    }
    var dl = document.getElementById('dl-gestor-cats');
    if(dl){
      dl.innerHTML = cats.map(function(c){ return '<option value="'+esc(c)+'">'; }).join('');
    }
  }

  function getFilteredArchivos(){
    var all = ((window.DB && DB.archivos_gestor) || []).slice();
    var tipo = ((document.getElementById('gestor-tipo-sel') || {}).value || '');
    var cat  = ((document.getElementById('gestor-cat-sel') || {}).value || '').toUpperCase();
    var q    = ((document.getElementById('gestor-srch') || {}).value || '').trim().toLowerCase();
    return all.filter(function(r){
      if(tipo && String(r.tipo_archivo || '').toUpperCase() !== tipo) return false;
      if(cat && String(r.categoria || '').toUpperCase() !== cat) return false;
      if(q){
        var hay = [r.nombre, r.categoria, r.descripcion, r.fecha, r.creado_por].join(' ').toLowerCase();
        if(hay.indexOf(q) < 0) return false;
      }
      return true;
    }).sort(function(a, b){ return (Number(b.id) || 0) - (Number(a.id) || 0); });
  }

  function renderGestor(){
    populateCategories();
    var url = getDriveScriptUrl();
    var btnCfg = document.getElementById('btn-gestor-cfg');
    if(btnCfg) btnCfg.style.display = isAdmin() ? 'inline-flex' : 'none';

    var banner = document.getElementById('gestor-cfg-banner');
    if(banner){
      if(!url){
        banner.innerHTML = '<div class="gestor-banner">'
          + '<div>'
          + '<div style="font-size:13px;font-weight:700;color:var(--text)">Google Drive aún no está conectado</div>'
          + '<div style="font-size:11.5px;color:var(--text2);margin-top:2px">'
          + (isAdmin()
              ? 'Pega la URL de tu Google Apps Script para almacenar fotos y documentos gratis en tus 15 GB de Google Drive.'
              : 'Solicita al administrador que configure la conexión a Google Drive para habilitar la subida de archivos.')
          + '</div></div>'
          + (isAdmin() ? '<button class="btn btn-primary btn-sm" onclick="window._gestorOpenConfig()">Configurar ahora</button>' : '')
          + '</div>';
      } else if(_needsScriptUpdate){
        banner.innerHTML = '<div class="gestor-banner" style="border-color:var(--warn)">'
          + '<div>'
          + '<div style="font-size:13px;font-weight:700;color:var(--text)">Actualiza el script de Google Drive para sincronización automática</div>'
          + '<div style="font-size:11.5px;color:var(--text2);margin-top:2px">Pega la nueva versión de <code>google_apps_script_drive.gs</code> en Apps Script &rarr; <strong>Implementar &rarr; Gestionar implementaciones &rarr; Editar (lápiz) &rarr; Nueva versión &rarr; Implementar</strong> (la URL <code>/exec</code> no cambia).</div>'
          + '</div></div>';
      } else {
        banner.innerHTML = '';
      }
    }

    var all = (window.DB && DB.archivos_gestor) || [];
    var data = getFilteredArchivos();
    var totFotos = all.filter(function(r){ return String(r.tipo_archivo || '').toUpperCase() === 'FOTO'; }).length;
    var totDocs  = all.length - totFotos;
    var totBytes = all.reduce(function(acc, r){ return acc + (Number(r.tamano) || 0); }, 0);

    var kpiEl = document.getElementById('gestor-kpis');
    if(kpiEl){
      kpiEl.innerHTML = [
        {l:'Total Archivos', v:all.length, sub:formatBytes(totBytes) + ' registrados', c:'#1e6fbf'},
        {l:'Fotografías',    v:totFotos,   sub:'Galería con vista previa', c:'#d97706'},
        {l:'Documentos',     v:totDocs,    sub:'PDF, Office y otros',      c:'#7c3aed'},
        {l:'Google Drive',   v:url ? 'Conectado' : 'Pendiente', sub:url ? 'Almacenamiento activo (15 GB)' : 'Requiere URL Apps Script', c:url ? '#059669' : '#dc2626'}
      ].map(function(k){
        return '<div class="kpi" style="border-left-color:'+k.c+'"><div class="kpi-l">'+k.l+'</div><div class="kpi-v" style="color:'+k.c+';font-size:'+(typeof k.v==='string'?'20px':'')+'">'+k.v+'</div><div class="kpi-s">'+k.sub+'</div></div>';
      }).join('');
    }

    var bdg = document.getElementById('gestor-bdg');
    if(bdg) bdg.textContent = data.length + ' archivo' + (data.length !== 1 ? 's' : '');
    var navBdg = document.getElementById('bdg-gestor');
    if(navBdg) navBdg.textContent = all.length;

    var wrap = document.getElementById('gestor-wrap');
    if(!wrap) return;

    if(!data.length){
      var activeCat = ((document.getElementById('gestor-cat-sel') || {}).value || '').toUpperCase();
      var emptyMsg = activeCat
        ? 'La carpeta <strong>' + esc(activeCat) + '</strong> está vacía. Pulsa <strong>+ Subir Fotos / Archivos</strong> para agregar contenido.'
        : 'No hay archivos o fotos que coincidan con el filtro.';
      wrap.innerHTML = '<p style="padding:36px 20px;text-align:center;color:var(--text3);font-size:13px">'+emptyMsg+'</p>';
      return;
    }

    wrap.innerHTML = '<div class="gestor-grid">' + data.map(function(r){
      var isFoto = String(r.tipo_archivo || '').toUpperCase() === 'FOTO';
      var fid = String(r.drive_file_id || '');
      var thumb1 = r.thumb_url || (fid ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w600' : '');
      var thumb2 = fid ? 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(fid) + '=w600' : '';
      var dlUrl  = r.download_url || r.view_url || (fid ? 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(fid) : '#');
      var ext    = getFileExt(r.nombre, r.mime_type);

      var mediaHtml;
      if(isFoto && thumb1){
        mediaHtml = '<img loading="lazy" src="'+esc(thumb1)+'" alt="'+esc(r.nombre||'')+'" data-fb="'+esc(thumb2)+'" onerror="if(!this.dataset.t){this.dataset.t=1;this.src=this.dataset.fb;}else{this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';}">'
          + '<div class="g-doc-badge" style="display:none"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg><span>'+esc(ext)+'</span></div>';
      } else {
        mediaHtml = '<div class="g-doc-badge">'
          + '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>'
          + '<span>'+esc(ext)+'</span></div>';
      }

      return '<div class="g-card">'
        + '<div class="g-thumb" onclick="window._gestorPreview('+r.id+')">'
        + mediaHtml
        + '<span class="g-cat-pill">'+esc(r.categoria || 'GENERAL')+'</span>'
        + '</div>'
        + '<div class="g-body">'
        + '<div class="g-title" title="'+esc(r.nombre||'')+'">'+esc(r.nombre||'Sin nombre')+'</div>'
        + '<div class="g-desc" title="'+esc(r.descripcion||'')+'">'+esc(r.descripcion || '')+'</div>'
        + '<div class="g-meta"><span>'+esc(fd(r.fecha))+'</span><span>'+esc(formatBytes(r.tamano))+'</span></div>'
        + '<div class="g-acts">'
        + '<button class="btn btn-secondary btn-sm" style="flex:1" onclick="window._gestorPreview('+r.id+')">Ver</button>'
        + '<a class="btn btn-secondary btn-sm" href="'+esc(dlUrl)+'" target="_blank" rel="noopener" title="Descargar">Bajar</a>'
        + '<button class="btn btn-danger btn-sm" onclick="window._gestorDel('+r.id+')" title="Eliminar">&times;</button>'
        + '</div></div></div>';
    }).join('') + '</div>';
  }

  function previewArchivo(id){
    var rec = ((window.DB && DB.archivos_gestor) || []).find(function(r){ return Number(r.id) === Number(id); });
    if(!rec){ showToast('Archivo no encontrado', 'err'); return; }
    var isFoto = String(rec.tipo_archivo || '').toUpperCase() === 'FOTO';
    var fid = String(rec.drive_file_id || '');
    var viewUrl = rec.view_url || (fid ? 'https://drive.google.com/file/d/' + encodeURIComponent(fid) + '/view' : '');
    var prevUrl = rec.preview_url || (fid ? 'https://drive.google.com/file/d/' + encodeURIComponent(fid) + '/preview' : viewUrl);
    var dlUrl   = rec.download_url || (fid ? 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(fid) : viewUrl);
    var hiRes   = fid ? 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(fid) + '=w1600' : rec.thumb_url;
    var fbThumb = rec.thumb_url || (fid ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w1200' : '');

    setModalFooterVisible(false);
    modalSaveHandler = null;
    document.getElementById('m-title').textContent = rec.nombre || 'Vista previa';
    document.getElementById('m-sub').textContent   = (rec.categoria || 'GENERAL') + ' · ' + fd(rec.fecha) + ' · ' + formatBytes(rec.tamano) + (rec.creado_por ? ' · ' + rec.creado_por : '');

    var contentHtml;
    if(isFoto && hiRes){
      contentHtml = '<div class="img-preview-wrap">'
        + '<img src="'+esc(hiRes)+'" alt="'+esc(rec.nombre||'')+'" data-fb="'+esc(fbThumb)+'" onerror="if(!this.dataset.t && this.dataset.fb){this.dataset.t=1;this.src=this.dataset.fb;}else{this.parentNode.innerHTML=\'<iframe class=\\\'pdf-frame\\\' src=\\\''+esc(prevUrl)+'\\\'></iframe>\';}">'
        + '</div>';
    } else {
      contentHtml = '<iframe class="pdf-frame" src="'+esc(prevUrl)+'" title="'+esc(rec.nombre||'Vista previa')+'"></iframe>';
    }

    var descHtml = rec.descripcion
      ? '<div style="margin-top:10px;font-size:12px;color:var(--text2);background:var(--surface2);padding:8px 11px;border-radius:var(--rs)">'+esc(rec.descripcion)+'</div>'
      : '';

    document.getElementById('m-body').innerHTML = contentHtml + descHtml
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px;flex-wrap:wrap">'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap">'
      + (viewUrl ? '<a class="btn btn-secondary btn-sm" href="'+esc(viewUrl)+'" target="_blank" rel="noopener">Abrir en Google Drive</a>' : '')
      + (dlUrl ? '<a class="btn btn-secondary btn-sm" href="'+esc(dlUrl)+'" target="_blank" rel="noopener">Descargar</a>' : '')
      + '</div>'
      + '<button class="btn btn-primary btn-sm" onclick="closeModal()">Cerrar</button>'
      + '</div>';
    document.getElementById('modal').classList.add('open');
  }

  function readFileAsBase64(file, compress, cb){
    if(file.size > MAX_FILE_BYTES){
      cb(null, 'Supera el límite de 25 MB: ' + file.name);
      return;
    }
    if(compress && isImageFile(file) && file.size > COMPRESS_THRESHOLD){
      var reader = new FileReader();
      reader.onload = function(ev){
        var img = new Image();
        img.onload = function(){
          var maxDim = 1920;
          var w = img.width, h = img.height;
          if(w > maxDim || h > maxDim){
            if(w >= h){ h = Math.round(h * (maxDim / w)); w = maxDim; }
            else { w = Math.round(w * (maxDim / h)); h = maxDim; }
          }
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          var dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          var b64 = dataUrl.split(',')[1] || '';
          var approxSize = Math.round((b64.length * 3) / 4);
          var outName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
          cb({ base64: b64, name: outName, mimeType: 'image/jpeg', size: approxSize }, null);
        };
        img.onerror = function(){
          var raw = String(ev.target.result || '').split(',')[1] || '';
          cb({ base64: raw, name: file.name, mimeType: file.type || 'application/octet-stream', size: file.size }, null);
        };
        img.src = ev.target.result;
      };
      reader.onerror = function(){ cb(null, 'No se pudo leer: ' + file.name); };
      reader.readAsDataURL(file);
      return;
    }

    var fr = new FileReader();
    fr.onload = function(ev){
      var raw = String(ev.target.result || '');
      var idx = raw.indexOf(',');
      var b64 = idx >= 0 ? raw.slice(idx + 1) : raw;
      cb({ base64: b64, name: file.name, mimeType: file.type || 'application/octet-stream', size: file.size }, null);
    };
    fr.onerror = function(){ cb(null, 'No se pudo leer: ' + file.name); };
    fr.readAsDataURL(file);
  }

  function openUploadModal(){
    if(!getDriveScriptUrl()){
      if(isAdmin()){
        showToast('Primero configura la URL de Google Drive', 'err');
        openConfigModal();
      } else {
        showToast('Google Drive aún no está configurado por el administrador', 'err');
      }
      return;
    }
    populateCategories();
    var defaultCat = ((document.getElementById('gestor-cat-sel') || {}).value || '').trim().toUpperCase() || 'GENERAL';
    editingId = null;
    setModalFooterVisible(true);
    document.getElementById('m-title').textContent = 'Subir Fotos o Archivos';
    document.getElementById('m-sub').textContent   = 'Almacenamiento directo en Google Drive (15 GB)';
    document.getElementById('m-body').innerHTML = '<div class="fg">'
      + '<div class="fg-group full"><label class="fg-lbl">Seleccionar archivos o fotos<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="file" id="gf-files" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip">'
      + '<div style="font-size:11px;color:var(--text3);margin-top:3px">Puedes elegir varios archivos a la vez (máx. 25 MB por archivo).</div></div>'
      + '<div class="fg-group"><label class="fg-lbl">Carpeta / Categoría<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="text" id="gf-cat" list="dl-gestor-cats" value="'+esc(defaultCat)+'" oninput="this.value=this.value.toUpperCase()"></div>'
      + '<div class="fg-group"><label class="fg-lbl">Fecha<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="date" id="gf-fecha" value="'+new Date().toISOString().slice(0,10)+'"></div>'
      + '<div class="fg-group full"><label class="fg-lbl">Descripción (opcional)</label>'
      + '<input class="fg-ctrl" type="text" id="gf-desc" placeholder="Ej: Jornada de salud integral en Paloma"></div>'
      + '<div class="fg-group full"><label style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text2);cursor:pointer">'
      + '<input type="checkbox" id="gf-compress" checked> Optimizar fotos (&gt;700 KB) para subida rápida y ahorro de espacio en Google Drive</label></div>'
      + '<div class="fg-group full" id="gf-prog" style="display:none;font-size:12px;font-weight:600;color:var(--accent);background:var(--accent-bg);padding:9px 12px;border-radius:var(--rs)"></div>'
      + '</div>';

    var uploading = false;
    modalSaveHandler = function(){
      if(uploading) return;
      var inp = document.getElementById('gf-files');
      var files = inp && inp.files ? Array.prototype.slice.call(inp.files) : [];
      if(!files.length){ showToast('Selecciona al menos un archivo o foto', 'err'); return; }
      var categoria = ((document.getElementById('gf-cat') || {}).value || 'GENERAL').trim().toUpperCase() || 'GENERAL';
      var fecha     = ((document.getElementById('gf-fecha') || {}).value || new Date().toISOString().slice(0,10));
      var desc      = ((document.getElementById('gf-desc') || {}).value || '').trim();
      var compress  = !!(document.getElementById('gf-compress') && document.getElementById('gf-compress').checked);
      var prog      = document.getElementById('gf-prog');

      uploading = true;
      var okCount = 0, failList = [], idx = 0;

      function next(){
        if(idx >= files.length){
          uploading = false;
          updateBadges();
          renderGestor();
          if(failList.length){
            if(prog){ prog.style.display = 'block'; prog.style.color = 'var(--danger)'; prog.textContent = 'Subidos: ' + okCount + '. Fallaron: ' + failList.join(' | '); }
            showToast('Subidos ' + okCount + ' de ' + files.length, 'err');
          } else {
            showToast(okCount + ' archivo(s) subido(s) a Google Drive');
            closeModal();
          }
          return;
        }
        var f = files[idx];
        var num = idx + 1;
        idx++;
        if(prog){ prog.style.display = 'block'; prog.style.color = 'var(--accent)'; prog.textContent = 'Subiendo ' + num + ' de ' + files.length + ': ' + f.name + '...'; }

        readFileAsBase64(f, compress, function(prep, readErr){
          if(readErr || !prep){
            failList.push(f.name + ' (' + (readErr || 'Error lectura') + ')');
            next();
            return;
          }
          callDriveScript({
            action: 'upload',
            categoria: categoria,
            name: prep.name,
            mimeType: prep.mimeType,
            base64: prep.base64
          }, function(res){
            if(!res || !res.ok){
              failList.push(f.name + ' (' + ((res && res.msg) || 'Error Drive') + ')');
              next();
              return;
            }
            var isFoto = /^image\//i.test(res.mimeType || prep.mimeType);
            var rec = {
              nombre: res.name || prep.name,
              categoria: categoria,
              descripcion: desc,
              tipo_archivo: isFoto ? 'FOTO' : 'DOCUMENTO',
              mime_type: res.mimeType || prep.mimeType,
              tamano: Number(res.size || prep.size) || 0,
              drive_file_id: res.fileId || '',
              view_url: res.viewUrl || '',
              preview_url: res.previewUrl || '',
              thumb_url: res.thumbUrl || '',
              download_url: res.downloadUrl || '',
              fecha: fecha,
              creado_por: currentUserName || 'Sistema'
            };
            insertarRegistro('archivos_gestor', rec, function(saved, dbErr){
              if(dbErr || !saved){
                failList.push(f.name + ' (Subido a Drive pero error BD: ' + (dbErr || '?') + ')');
              } else {
                if(!DB.archivos_gestor) DB.archivos_gestor = [];
                DB.archivos_gestor.push(saved);
                okCount++;
                logAudit('SUBIR', 'Gestor', categoria + ' · ' + rec.nombre);
              }
              next();
            });
          });
        });
      }
      next();
    };

    document.getElementById('modal').classList.add('open');
  }

  function openConfigModal(){
    if(!isAdmin()){ showToast('Solo el administrador puede configurar Google Drive', 'err'); return; }
    editingId = null;
    setModalFooterVisible(true);
    document.getElementById('m-title').textContent = 'Configurar Google Drive';
    document.getElementById('m-sub').textContent   = 'Conexión gratuita vía Google Apps Script (15 GB)';
    document.getElementById('m-body').innerHTML = '<div style="font-size:12px;color:var(--text2);background:var(--surface2);padding:11px 13px;border-radius:var(--rs);margin-bottom:14px;line-height:1.55">'
      + '<strong>Pasos (una sola vez):</strong><br>'
      + '1. Entra a <a href="https://script.google.com" target="_blank" rel="noopener" style="color:var(--accent)">script.google.com</a> y crea un proyecto nuevo.<br>'
      + '2. Pega el contenido de <code>google_apps_script_drive.gs</code> y guarda.<br>'
      + '3. Pulsa <strong>Implementar &rarr; Nueva implementación &rarr; Aplicación web</strong> (Ejecutar como: <em>Yo</em>, Acceso: <em>Cualquier persona</em>).<br>'
      + '4. Copia la URL terminada en <code>/exec</code> y pégala abajo.'
      + '</div>'
      + '<div class="fg">'
      + '<div class="fg-group full"><label class="fg-lbl">URL de la Aplicación Web (Apps Script)<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="url" id="gd-url" value="'+esc(getDriveScriptUrl())+'" placeholder="https://script.google.com/macros/s/.../exec"></div>'
      + '<div class="fg-group full" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">'
      + '<button type="button" class="btn btn-secondary btn-sm" onclick="window._gestorTestConn()">Probar conexión</button>'
      + '<span id="gd-test-res" style="font-size:12px;color:var(--text3)"></span>'
      + '</div></div>';

    modalSaveHandler = function(){
      var url = ((document.getElementById('gd-url') || {}).value || '').trim();
      if(url && !/^https:\/\/script\.google\.com\/macros\//i.test(url)){
        showToast('La URL debe empezar con https://script.google.com/macros/', 'err');
        return;
      }
      saveDriveScriptUrl(url, function(ok, err){
        if(!ok){
          showToast('Guardado local; aviso Supabase: ' + (err || '?'), 'err');
        } else {
          showToast('Configuración de Google Drive guardada');
        }
        renderGestor();
        closeModal();
      });
    };

    document.getElementById('modal').classList.add('open');
  }

  function testConnection(){
    var url = ((document.getElementById('gd-url') || {}).value || '').trim();
    var out = document.getElementById('gd-test-res');
    if(!url){ if(out){ out.style.color='var(--danger)'; out.textContent='Pega primero la URL.'; } return; }
    if(out){ out.style.color='var(--text2)'; out.textContent='Probando...'; }
    sendToDrive(url, { action: 'ping' }, function(d){
      if(d && d.ok){
        var free = (typeof d.freeBytes === 'number' && d.freeBytes >= 0) ? ' · Libre: ' + formatBytes(d.freeBytes) : '';
        if(out){ out.style.color='var(--success)'; out.textContent='OK · Carpeta: ' + (d.folderName || 'SDGC_DESIPcD_Archivos') + free; }
      } else {
        if(out){ out.style.color='var(--danger)'; out.textContent=(d && d.msg) || 'Respuesta inválida.'; }
      }
    });
  }

  function askDelete(id){
    pendingDeleteId = Number(id);
    pendingDeleteModule = 'archivos_gestor';
    document.getElementById('conf').classList.add('open');
  }

  function execDelete(delId){
    var rec = ((window.DB && DB.archivos_gestor) || []).find(function(r){ return Number(r.id) === Number(delId); });
    showToast('Eliminando...');

    function removeFromDb(){
      eliminarRegistro('archivos_gestor', delId, function(ok, err){
        if(!ok){ showToast('Error: ' + (err || '?'), 'err'); return; }
        DB.archivos_gestor = (DB.archivos_gestor || []).filter(function(r){ return Number(r.id) !== Number(delId); });
        logAudit('ELIMINAR', 'Gestor', rec ? (rec.nombre || '#' + delId) : '#' + delId);
        showToast('Archivo eliminado');
        updateBadges();
        renderGestor();
      });
    }

    if(rec && rec.drive_file_id && getDriveScriptUrl()){
      callDriveScript({ action: 'delete', fileId: rec.drive_file_id }, function(){
        removeFromDb();
      });
    } else {
      removeFromDb();
    }
  }

  function openNewFolderModal(){
    if(!getDriveScriptUrl()){
      if(isAdmin()){
        showToast('Primero configura la URL de Google Drive', 'err');
        openConfigModal();
      } else {
        showToast('Google Drive aún no está configurado por el administrador', 'err');
      }
      return;
    }
    editingId = null;
    setModalFooterVisible(true);
    document.getElementById('m-title').textContent = 'Nueva Carpeta';
    document.getElementById('m-sub').textContent   = 'Se crea dentro de SDGC_DESIPcD_Archivos en Google Drive';
    document.getElementById('m-body').innerHTML = '<div class="fg">'
      + '<div class="fg-group full"><label class="fg-lbl">Nombre de la carpeta<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="text" id="nf-name" placeholder="Ej: JORNADAS MAYO o OFICIOS / 2026" oninput="this.value=this.value.toUpperCase()">'
      + '<div style="font-size:11px;color:var(--text3);margin-top:4px">Usa <code>/</code> si deseas crear una subcarpeta (ej. <code>JORNADAS / ABRIL</code>).</div></div></div>';

    var busy = false;
    modalSaveHandler = function(){
      if(busy) return;
      var raw = ((document.getElementById('nf-name') || {}).value || '').trim();
      var clean = raw.split('/').map(function(p){ return p.trim().replace(/\s+/g, ' ').toUpperCase(); }).filter(Boolean).join(' / ');
      if(!clean){ showToast('Escribe un nombre para la carpeta', 'err'); return; }
      busy = true;
      showToast('Creando carpeta en Google Drive...');
      callDriveScript({ action: 'create_folder', categoria: clean }, function(res){
        busy = false;
        if(!res || !res.ok){
          var msg = (res && res.msg) || 'No se pudo crear la carpeta';
          if(/Accion no soportada/i.test(msg)){
            _needsScriptUpdate = true;
            renderGestor();
            showToast('Actualiza google_apps_script_drive.gs en Apps Script (Nueva versión)', 'err');
          } else {
            showToast(msg, 'err');
          }
          return;
        }
        _needsScriptUpdate = false;
        var finalName = res.folderName || clean;
        var list = getSavedDriveFolders();
        if(list.indexOf(finalName) < 0) list.push(finalName);
        saveDriveFolders(list, function(){
          populateCategories();
          var sel = document.getElementById('gestor-cat-sel');
          if(sel) sel.value = finalName;
          logAudit('CREAR', 'Gestor', 'Carpeta: ' + finalName);
          showToast('Carpeta "' + finalName + '" creada');
          renderGestor();
          closeModal();
        });
      });
    };

    document.getElementById('modal').classList.add('open');
    setTimeout(function(){ var inp = document.getElementById('nf-name'); if(inp) inp.focus(); }, 60);
  }

  function syncWithDrive(silent, cb){
    if(!getDriveScriptUrl() || !supa || _isSyncing){ if(cb) cb(); return; }
    _isSyncing = true;
    var ico = document.getElementById('gestor-sync-ico');
    if(ico) ico.classList.add('spinning');
    if(!silent) showToast('Sincronizando con Google Drive...');

    function finish(msg, isErr){
      _isSyncing = false;
      if(ico) ico.classList.remove('spinning');
      if(msg) showToast(msg, isErr ? 'err' : '');
      if(cb) cb();
    }

    supa.from('archivos_gestor').select('*').order('id', { ascending: true }).then(function(dbRes){
      if(dbRes.error){
        finish(silent ? '' : 'Error leyendo BD: ' + dbRes.error.message, true);
        return;
      }
      var initialRows = _norm(dbRes.data || []);
      var knownIds = [];
      initialRows.forEach(function(r){
        if(r.drive_file_id) knownIds.push(String(r.drive_file_id));
      });

      callDriveScript({ action: 'list', knownIds: knownIds }, function(res){
        if(!res || !res.ok){
          var errMsg = (res && res.msg) || 'No se pudo sincronizar con Drive';
          if(/Accion no soportada/i.test(errMsg)){
            _needsScriptUpdate = true;
            if(currentView === 'gestor') renderGestor();
            finish(silent ? '' : 'Actualiza google_apps_script_drive.gs en Apps Script (Nueva versión)', true);
          } else {
            finish(silent ? '' : errMsg, true);
          }
          return;
        }
        _needsScriptUpdate = false;

        var driveFolders = normalizeCatList(res.folders || []);
        var prevFolders = getSavedDriveFolders();
        var foldersChanged = JSON.stringify(driveFolders) !== JSON.stringify(prevFolders);

        function reconcileFiles(){
          supa.from('archivos_gestor').select('*').order('id', { ascending: true }).then(function(latestRes){
            if(latestRes.error){
              finish(silent ? '' : 'Error actualizando índice', true);
              return;
            }
            var rows = _norm(latestRes.data || []);
            var byFid = {};
            var dupIds = [];
            rows.forEach(function(r){
              var fid = String(r.drive_file_id || '');
              if(!fid) return;
              if(byFid[fid]) dupIds.push(r.id);
              else byFid[fid] = r;
            });

            var presentSet = {};
            (res.presentIds || []).forEach(function(id){ presentSet[String(id)] = true; });

            var toDeleteIds = dupIds.slice();
            rows.forEach(function(r){
              var fid = String(r.drive_file_id || '');
              if(fid && !presentSet[fid] && toDeleteIds.indexOf(r.id) < 0){
                toDeleteIds.push(r.id);
              }
            });

            var toInsert = [];
            (res.newFiles || []).forEach(function(f){
              var fid = String(f.fileId || '');
              if(!fid || byFid[fid]) return;
              byFid[fid] = true;
              var mime = f.mimeType || 'application/octet-stream';
              var isFoto = /^image\//i.test(mime);
              toInsert.push({
                nombre: f.name || 'Sin nombre',
                categoria: String(f.categoria || 'GENERAL').toUpperCase(),
                descripcion: f.descripcion || '',
                tipo_archivo: isFoto ? 'FOTO' : 'DOCUMENTO',
                mime_type: mime,
                tamano: Number(f.size) || 0,
                drive_file_id: fid,
                view_url: f.viewUrl || '',
                preview_url: f.previewUrl || '',
                thumb_url: f.thumbUrl || '',
                download_url: f.downloadUrl || '',
                fecha: f.fecha || new Date().toISOString().slice(0, 10),
                creado_por: 'Google Drive'
              });
            });

            var toUpdate = [];
            (res.existingFiles || []).forEach(function(f){
              var fid = String(f.fileId || '');
              var row = byFid[fid];
              if(!row || row === true) return;
              var newName = f.name || row.nombre;
              var newCat = String(f.categoria || row.categoria || 'GENERAL').toUpperCase();
              if(newName !== row.nombre || newCat !== String(row.categoria || '').toUpperCase()){
                toUpdate.push({ id: row.id, nombre: newName, categoria: newCat });
              }
            });

            var ops = [];
            if(toInsert.length){
              ops.push(supa.from('archivos_gestor').insert(toInsert));
            }
            if(toDeleteIds.length){
              ops.push(supa.from('archivos_gestor').delete().in('id', toDeleteIds));
            }
            toUpdate.forEach(function(u){
              ops.push(supa.from('archivos_gestor').update({ nombre: u.nombre, categoria: u.categoria }).eq('id', u.id));
            });

            function reloadLocal(){
              supa.from('archivos_gestor').select('*').order('id', { ascending: true }).then(function(finRes){
                if(!finRes.error && finRes.data){
                  DB.archivos_gestor = _norm(finRes.data);
                }
                updateBadges();
                populateCategories();
                if(currentView === 'gestor') renderGestor();

                var nAdd = toInsert.length;
                var nDel = toDeleteIds.length - dupIds.length;
                var nUpd = toUpdate.length;
                var parts = [];
                if(nAdd > 0) parts.push('+' + nAdd + ' nuevo' + (nAdd !== 1 ? 's' : ''));
                if(nDel > 0) parts.push('-' + nDel + ' borrado' + (nDel !== 1 ? 's' : ''));
                if(nUpd > 0) parts.push(nUpd + ' actualizado' + (nUpd !== 1 ? 's' : ''));
                if(foldersChanged && !parts.length) parts.push('carpetas actualizadas');

                if(parts.length){
                  finish('Drive sincronizado (' + parts.join(', ') + ')', false);
                } else {
                  finish(silent ? '' : 'Google Drive al día', false);
                }
              }).catch(function(){
                finish(silent ? '' : 'Error recargando archivos', true);
              });
            }

            if(ops.length){
              Promise.all(ops).then(reloadLocal).catch(reloadLocal);
            } else {
              reloadLocal();
            }
          }).catch(function(){
            finish(silent ? '' : 'Error de red en sincronización', true);
          });
        }

        if(foldersChanged){
          saveDriveFolders(driveFolders, reconcileFiles);
        } else {
          reconcileFiles();
        }
      });
    }).catch(function(){
      finish(silent ? '' : 'Error de red leyendo Supabase', true);
    });
  }

  window._gestorRender     = renderGestor;
  window._gestorPreview    = previewArchivo;
  window._gestorOpenUpload = openUploadModal;
  window._gestorNewFolder  = openNewFolderModal;
  window._gestorSync       = syncWithDrive;
  window._gestorAutoSync   = function(silent){ syncWithDrive(silent !== false); };
  window._gestorOpenConfig = openConfigModal;
  window._gestorTestConn   = testConnection;
  window._gestorDel        = askDelete;
  window._gestorExecDelete = execDelete;
})();
