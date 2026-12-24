// ═══════════════════════════════════════════════════════════════════════════════
// NÚCLEO PRINCIPAL — SDGC DESIPcD 2026
// ═══════════════════════════════════════════════════════════════════════════════

var _SU = 'https://jrzawaqeszfzxzbtdygb.supabase.co';
var _SK = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpyemF3YXFlc3pmenh6YnRkeWdiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU2MDI0MjEsImV4cCI6MjA5MTE3ODQyMX0.IrtOthJCotE8oaWUBCzNHYvbim1-Mz2s0LkQ3_rxVRs';
var supa = null;

var _NF = ['id','personas','f','m','calificadas','sin_disc','medicamentos','pcd','cantidad','tamano'];
var _MK = ['sesiones','talleres','consultas','jornadas','visitas','actividades','jornadas_cal','adultos','amor','jornadas_sociales','casacoima','clasificados','oficios','jornadas_especiales','archivos_gestor','config_sistema'];

var currentUser         = null;
var currentUserName     = '';
var currentUserRole     = 'usuario';
var currentView         = 'dashboard';
var currentDashScope    = 'tucupita';
var currentDashYear     = 'all';
var currentModule       = 'sesiones';
var currentStatsModule  = 'sesiones';
var statsDateFrom       = '';
var statsDateTo         = '';
var editingId           = null;
var pendingDeleteId     = null;
var pendingDeleteModule = null;
var sidebarOpen         = false;
var charts              = {};
var modalSaveHandler    = null;

// Estado de tabla Gestión (filtros, orden y paginación)
var gestSortKey  = 'id';
var gestSortDir  = 'asc';
var gestPage     = 1;
var gestPageSize = 25;

// Auditoría local
var AUDIT_LOG = [];
try {
  var _la = JSON.parse(localStorage.getItem('desipcd_audit') || '[]');
  _la.forEach(function(e){
    AUDIT_LOG.push({ts:e.ts||e.t, user:e.u||e.user, action:e.a||e.action, module:e.m||e.module, detail:e.d||e.detail});
  });
  window._auditLog = _la.slice();
} catch(e_) {
  window._auditLog = [];
}

// ── SUPABASE ──────────────────────────────────────────────────────────────────
function initSupabase(){
  try {
    supa = window.supabase.createClient(_SU, _SK);
    setDbStatus(true, 'Conectada');
  } catch(e) {
    console.error('[DB]', e);
    setDbStatus(false, 'Error cliente');
  }
}

function setDbStatus(ok, msg){
  var el = document.getElementById('db-status');
  if(!el) return;
  el.textContent = ok ? 'BD: Conectada' : 'BD: ' + msg;
  el.style.color = ok ? 'var(--success)' : 'var(--danger)';
}

function showLoadingOverlay(show){
  var el = document.getElementById('loading-overlay');
  if(el) el.style.display = show ? 'flex' : 'none';
}

function _norm(rows){
  return (rows || []).map(function(r){
    var c = {};
    Object.keys(r).forEach(function(k){
      if(r[k] === null || r[k] === undefined){
        c[k] = _NF.indexOf(k) >= 0 ? 0 : '';
      } else if(_NF.indexOf(k) >= 0){
        c[k] = Number(r[k]) || 0;
      } else if(k === 'fecha' && r[k]){
        c[k] = String(r[k]).slice(0, 10);
      } else {
        c[k] = r[k];
      }
    });
    return c;
  });
}

function cargarTodosLosModulos(onComplete){
  var _done = 0, _errs = 0;
  setDbStatus(false, 'Cargando...');
  showLoadingOverlay(true);

  function _finishOne(){
    _done++;
    if(_done === _MK.length){
      if(_errs > 0) setDbStatus(false, 'Error en ' + _errs + ' tabla(s)');
      else setDbStatus(true, 'Conectada');
      showLoadingOverlay(false);
      updateBadges();
      if(onComplete) onComplete();
    }
  }

  _MK.forEach(function(key){
    if(!supa){ _errs++; _finishOne(); return; }
    supa.from(key).select('*').order('id', {ascending:true}).then(function(res){
      if(!res.error && res.data){
        DB[key] = _norm(res.data);
        if(DB[key].length > 0){
          NEXT_ID[key] = Math.max.apply(null, DB[key].map(function(r){ return r.id || 0; })) + 1;
        }
      } else if(res.error){
        var em = res.error.message || '';
        if(res.error.code !== 'PGRST205' && res.error.code !== '42P01' && em.indexOf('does not exist') < 0 && em.indexOf('schema cache') < 0){
          _errs++;
        }
        console.warn('[DB] Aviso en ' + key + ':', em);
      }
      _finishOne();
    }).catch(function(err){
      _errs++;
      console.error('[DB] Excepcion cargando ' + key + ':', err);
      _finishOne();
    });
  });
}

function insertarRegistro(key, rec, cb){
  if(!supa){ cb(null, 'Sin conexion'); return; }
  var p = Object.assign({}, rec);
  delete p.id;
  if(!p.fecha || p.fecha === '-') p.fecha = null;
  supa.from(key).insert([p]).select().then(function(res){
    if(res.error) cb(null, res.error.message);
    else cb(res.data[0], null);
  });
}

function actualizarRegistro(key, id, rec, cb){
  if(!supa){ cb(false, 'Sin conexion'); return; }
  var p = Object.assign({}, rec);
  delete p.id;
  if(!p.fecha || p.fecha === '-') p.fecha = null;
  supa.from(key).update(p).eq('id', id).then(function(res){
    if(res.error) cb(false, res.error.message);
    else cb(true, null);
  });
}

function eliminarRegistro(key, id, cb){
  if(!supa){ cb(false, 'Sin conexion'); return; }
  supa.from(key).delete().eq('id', id).then(function(res){
    if(res.error) cb(false, res.error.message);
    else cb(true, null);
  });
}

function uploadPDFToStorage(folder, file, cb){
  if(!supa){ cb(null, 'Sin conexión a Supabase'); return; }
  if(!file){ cb(null, 'No se seleccionó archivo'); return; }
  var safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  var path = folder + '/' + Date.now() + '_' + safeName;
  supa.storage.from('documentos').upload(path, file, {
    contentType: file.type || 'application/pdf',
    upsert: false
  }).then(function(res){
    if(res.error){
      cb(null, res.error.message);
      return;
    }
    var pub = supa.storage.from('documentos').getPublicUrl(path);
    cb({ url: (pub && pub.data && pub.data.publicUrl) ? pub.data.publicUrl : '', name: file.name }, null);
  }).catch(function(err){
    cb(null, err && err.message ? err.message : 'Error subiendo PDF');
  });
}

function openPDFViewer(url, title){
  if(!url){ showToast('Este registro no tiene PDF adjunto', 'err'); return; }
  setModalFooterVisible(false);
  modalSaveHandler = null;
  document.getElementById('m-title').textContent = title || 'Visor de Documento PDF';
  document.getElementById('m-sub').textContent   = 'Documento almacenado en Supabase';
  document.getElementById('m-body').innerHTML    =
    '<iframe class="pdf-frame" src="'+esc(url)+'" title="PDF"></iframe>'
    + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px;flex-wrap:wrap">'
    + '<a class="btn btn-secondary btn-sm" href="'+esc(url)+'" target="_blank" rel="noopener">Abrir en pestaña nueva</a>'
    + '<button class="btn btn-primary btn-sm" onclick="closeModal()">Cerrar</button>'
    + '</div>';
  document.getElementById('modal').classList.add('open');
}

function syncDatabase(){
  var ico = document.getElementById('sync-ico');
  if(ico) ico.classList.add('spinning');
  showToast('Sincronizando con Supabase...');
  cargarTodosLosModulos(function(){
    if(ico) ico.classList.remove('spinning');
    populateDashYears();
    refreshActiveView();
    showToast('Datos sincronizados');
    if(window._gestorAutoSync) window._gestorAutoSync(true);
  });
}

function refreshActiveView(){
  if(currentView === 'dashboard') renderDashboard();
  else if(currentView === 'stats') renderStats(currentStatsModule, statsDateFrom, statsDateTo);
  else if(currentView === 'gestion') renderTable();
  else if(currentView === 'clasificados' && window._clasRender) window._clasRender();
  else if(currentView === 'oficios' && window._ofiRender) window._ofiRender();
  else if(currentView === 'jornadas-esp' && window._jespRender) window._jespRender();
  else if(currentView === 'gestor' && window._gestorRender) window._gestorRender();
  else if(currentView === 'usuarios' && window._usrLoad) window._usrLoad();
  else if(currentView === 'audit') renderAudit();
  else if(currentView === 'admin-audit') renderAdminAudit();
}

// ── AUTENTICACIÓN PRIVADA (SUPABASE RPC) ──────────────────────────────────────
function toggleLoginEye(){
  var inp = document.getElementById('login-code');
  if(!inp) return;
  inp.type = inp.type === 'password' ? 'text' : 'password';
}

function isAdmin(){
  return currentUserRole === 'admin';
}

function _applyAdminUI(){
  var show = isAdmin() ? 'flex' : 'none';
  var admAudit  = document.getElementById('nav-admin-audit');
  var admUsers  = document.getElementById('nav-usuarios');
  var admImport = document.getElementById('nav-importar');
  var admSec    = document.getElementById('sec-admin');
  if(admAudit)  admAudit.style.display  = show;
  if(admUsers)  admUsers.style.display  = show;
  if(admImport) admImport.style.display = show;
  if(admSec)    admSec.style.display    = isAdmin() ? 'block' : 'none';
  var btnGCfg = document.getElementById('btn-gestor-cfg');
  if(btnGCfg) btnGCfg.style.display = isAdmin() ? 'inline-flex' : 'none';
  if(currentView === 'gestor' && window._gestorRender) window._gestorRender();
}

function validateAccessCode(code, cb){
  if(!supa){ cb({ok:false, msg:'Sin conexión a Supabase'}); return; }
  supa.rpc('validar_acceso', { p_codigo: code }).then(function(res){
    if(res.error){
      if(res.error.code === 'PGRST202' || (res.error.message && res.error.message.indexOf('validar_acceso') >= 0)){
        cb({ok:false, msg:'Falta inicializar accesos en Supabase: ejecuta supabase_usuarios.sql en el SQL Editor.'});
      } else {
        cb({ok:false, msg:'Error al verificar acceso: ' + res.error.message});
      }
      return;
    }
    var d = res.data;
    if(d && d.ok){
      cb({ok:true, nombre:d.nombre, rol:d.rol || 'usuario', id:d.id});
    } else {
      cb({ok:false, msg:(d && d.msg) ? d.msg : 'Código inválido o usuario inactivo.'});
    }
  }).catch(function(){
    cb({ok:false, msg:'Error de red al verificar el código.'});
  });
}

function tryLogin(){
  var inp = document.getElementById('login-code');
  var btn = document.getElementById('login-btn');
  var code = (inp ? inp.value : '').trim().toUpperCase();
  if(!code){ showLoginErr('Ingresa tu código de acceso'); return; }
  if(btn){ btn.disabled = true; btn.textContent = 'Verificando...'; }

  validateAccessCode(code, function(res){
    if(btn){ btn.disabled = false; btn.textContent = 'Ingresar al sistema'; }
    if(!res.ok){
      showLoginErr(res.msg);
      return;
    }
    currentUser     = code;
    currentUserName = res.nombre;
    currentUserRole = res.rol;
    sessionStorage.setItem('desipcd_user', code);
    sessionStorage.setItem('desipcd_name', currentUserName);
    sessionStorage.setItem('desipcd_role', currentUserRole);

    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-screen').style.display   = 'flex';
    document.getElementById('user-badge').textContent     = currentUserName + (isAdmin() ? ' (Admin)' : '');
    _applyAdminUI();
    logAudit('LOGIN', '—', 'Inicio de sesion: ' + currentUserName);
    showWelcome(currentUserName, currentUserRole);
    if(window._gestorAutoSync) window._gestorAutoSync(true);
  });
}

function showWelcome(name, role){
  document.getElementById('wname').textContent    = 'Bienvenido/a, ' + name;
  document.getElementById('wlicense').textContent = 'Rol asignado: ' + (role === 'admin' ? 'Administrador' : 'Usuario autorizado');
  document.getElementById('welcome-overlay').classList.add('show');
}

function closeWelcome(){
  document.getElementById('welcome-overlay').classList.remove('show');
  switchView('dashboard');
}

function showLoginErr(msg){
  var el = document.getElementById('login-err');
  if(!el) return;
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(function(){ el.classList.remove('show'); }, 5500);
}

function logout(){
  if(currentUserName) logAudit('LOGOUT', '—', 'Cierre de sesion: ' + currentUserName);
  currentUser = null;
  currentUserName = '';
  currentUserRole = 'usuario';
  sessionStorage.removeItem('desipcd_user');
  sessionStorage.removeItem('desipcd_name');
  sessionStorage.removeItem('desipcd_role');
  var inp = document.getElementById('login-code');
  if(inp) inp.value = '';
  document.getElementById('app-screen').style.display   = 'none';
  document.getElementById('login-screen').style.display = 'flex';
}

// ── AUDITORÍA ─────────────────────────────────────────────────────────────────
function logAudit(action, module, detail){
  var ent = {
    ts: new Date().toLocaleString('es-VE'),
    u: currentUserName || '-',
    a: action,
    m: module,
    d: detail
  };
  AUDIT_LOG.push({ts:ent.ts, user:ent.u, action:ent.a, module:ent.m, detail:ent.d});
  if(!window._auditLog) window._auditLog = [];
  window._auditLog.push(ent);
  if(window._auditLog.length > 500) window._auditLog = window._auditLog.slice(-500);
  try { localStorage.setItem('desipcd_audit', JSON.stringify(window._auditLog)); } catch(e){}
}

function renderAudit(){
  var el = document.getElementById('audit-tbody');
  if(!el) return;
  if(!AUDIT_LOG.length){
    el.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:28px;color:var(--text3)">Sin actividad registrada en este navegador</td></tr>';
    return;
  }
  var cls = {AGREGAR:'ab-add', EDITAR:'ab-edit', ELIMINAR:'ab-del'};
  el.innerHTML = AUDIT_LOG.slice().reverse().map(function(e){
    var badge = cls[e.action] ? '<span class="'+cls[e.action]+'">'+esc(e.action)+'</span>' : esc(e.action);
    return '<tr>'
      + '<td style="white-space:nowrap;font-size:11.5px">'+esc(e.ts)+'</td>'
      + '<td><code style="background:var(--surface2);padding:2px 7px;border-radius:5px;font-size:11px">'+esc(e.user)+'</code></td>'
      + '<td>'+badge+'</td>'
      + '<td>'+esc(e.module)+'</td>'
      + '<td style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(e.detail)+'">'+esc(e.detail)+'</td>'
      + '</tr>';
  }).join('');
}

function showAdminAudit(){
  if(!isAdmin()){ showToast('Solo administrador', 'err'); return; }
  switchView('admin-audit');
}

function renderAdminAudit(){
  var logs = (window._auditLog || AUDIT_LOG || []).map(function(l){
    return {t:l.ts||l.t||'', u:l.user||l.u||'-', a:l.action||l.a||'-', m:l.module||l.m||'-', d:l.detail||l.d||'-'};
  }).reverse();
  var q = (document.getElementById('audit-admin-srch') || {}).value || '';
  if(q){
    logs = logs.filter(function(l){ return (l.u+' '+l.a+' '+l.m+' '+l.d).toLowerCase().indexOf(q.toLowerCase()) >= 0; });
  }
  var bdg = document.getElementById('audit-admin-bdg');
  if(bdg) bdg.textContent = logs.length + ' entradas';
  var el = document.getElementById('audit-admin-wrap');
  if(!el) return;
  if(!logs.length){
    el.innerHTML = '<p style="text-align:center;padding:32px;color:var(--text3)">Sin registros</p>';
    return;
  }
  var th = '<thead><tr><th>Fecha / Hora</th><th>Usuario</th><th>Accion</th><th>Modulo</th><th>Detalle</th></tr></thead>';
  var tb = '<tbody>' + logs.map(function(l){
    var col = l.a==='LOGIN' ? 'var(--success)' : l.a==='LOGOUT' ? 'var(--text3)' : l.a==='ELIMINAR' ? 'var(--danger)' : 'var(--accent)';
    return '<tr>'
      + '<td style="font-size:11px;white-space:nowrap">'+esc(l.t)+'</td>'
      + '<td><strong>'+esc(l.u)+'</strong></td>'
      + '<td><span style="padding:2px 9px;border-radius:999px;font-size:10.5px;font-weight:700;background:var(--surface2);color:'+col+'">'+esc(l.a)+'</span></td>'
      + '<td>'+esc(l.m)+'</td>'
      + '<td style="max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(l.d)+'">'+esc(l.d)+'</td>'
      + '</tr>';
  }).join('') + '</tbody>';
  el.innerHTML = '<table class="dt">' + th + tb + '</table>';
}

function auditExportTXT(){
  if(!isAdmin()) return;
  var logs = (window._auditLog && window._auditLog.length) ? window._auditLog : AUDIT_LOG;
  var lines = ['=== AUDITORIA DESIPcD 2026 ===', 'Exportado: ' + new Date().toLocaleString('es-VE'), 'Total: ' + logs.length, ''];
  logs.forEach(function(l){
    var ts = l.ts || l.t || '';
    var u  = l.user || l.u || '-';
    var a  = l.action || l.a || '-';
    var m  = l.module || l.m || '-';
    var d  = l.detail || l.d || '-';
    lines.push('[' + ts + '] ' + u + ' | ' + a + ' | ' + m + ' | ' + d);
  });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n')], {type:'text/plain;charset=utf-8'}));
  a.download = 'auditoria_' + new Date().toISOString().slice(0,10) + '.txt';
  a.click();
  showToast('Auditoría exportada');
}

function auditClearLog(){
  if(!isAdmin()) return;
  if(!confirm('¿Borrar TODO el registro de auditoría local?')) return;
  window._auditLog = [];
  AUDIT_LOG.length = 0;
  try { localStorage.removeItem('desipcd_audit'); } catch(e){}
  showToast('Registro borrado');
  renderAdminAudit();
}

// ── GRÁFICOS (CHART.JS) ───────────────────────────────────────────────────────
var CC = {blue:'#1e6fbf',blue2:'#5ba3e8',teal:'#059669',teal2:'#34d399',purple:'#7c3aed',amber:'#d97706',red:'#dc2626',cyan:'#0891b2',gray:'#64748b'};
function isDark(){ return document.documentElement.getAttribute('data-theme') === 'dark'; }
function cG(){ return isDark() ? '#262f42' : '#e8edf5'; }
function cT(){ return isDark() ? '#94a3b8' : '#64748b'; }
function destroyChart(id){ if(charts[id]){ charts[id].destroy(); delete charts[id]; } }

function mkHBar(cid, labels, data, color){
  destroyChart(cid);
  var cvs = document.getElementById(cid); if(!cvs) return;
  var g = cG(), t = cT();
  charts[cid] = new Chart(cvs, {
    type:'bar',
    data:{labels:labels, datasets:[{data:data, backgroundColor:color||CC.purple, borderRadius:5}]},
    options:{
      responsive:true, maintainAspectRatio:false, indexAxis:'y',
      plugins:{legend:{display:false}},
      scales:{x:{grid:{color:g},ticks:{color:t,font:{size:10}}}, y:{grid:{display:false},ticks:{color:t,font:{size:10}}}}
    }
  });
}

function mkCombo(cid, labels, barData, lineData){
  destroyChart(cid);
  var cvs = document.getElementById(cid); if(!cvs) return;
  var g = cG(), t = cT();
  charts[cid] = new Chart(cvs, {
    type:'bar',
    data:{labels:labels, datasets:[
      {type:'bar', label:'Personas', data:barData, backgroundColor:isDark()?'#1e3a5f':'#cfe2fb', yAxisID:'y', borderRadius:4},
      {type:'line', label:'Actividades', data:lineData, borderColor:CC.red, backgroundColor:'transparent', tension:.38, pointBackgroundColor:CC.red, pointRadius:4, yAxisID:'y1'}
    ]},
    options:{
      responsive:true, maintainAspectRatio:false,
      plugins:{legend:{display:false}},
      scales:{
        y:{grid:{color:g},ticks:{color:t,font:{size:10}},position:'left'},
        y1:{grid:{display:false},ticks:{color:t,font:{size:10}},position:'right'},
        x:{grid:{display:false},ticks:{color:t,font:{size:10}}}
      }
    }
  });
}

function mkDonut(cid, labels, data, colors, legend){
  destroyChart(cid);
  var cvs = document.getElementById(cid); if(!cvs) return;
  var t = cT();
  var legOpts = legend ? {display:true, position:'right', labels:{font:{size:10.5}, color:t, boxWidth:10, padding:8}} : {display:false};
  charts[cid] = new Chart(cvs, {
    type:'doughnut',
    data:{labels:labels, datasets:[{data:data, backgroundColor:colors, borderWidth:2, borderColor:isDark()?'#141923':'#ffffff', hoverOffset:5}]},
    options:{
      responsive:true, maintainAspectRatio:false, cutout:legend?'54%':'68%',
      plugins:{legend:legOpts, tooltip:{callbacks:{label:function(c){ return ' ' + c.label + ': ' + c.parsed.toLocaleString('es-VE'); }}}}
    }
  });
}

function setSexo(prefix, totF, totM){
  var total = totF + totM;
  var pF = total > 0 ? Math.round(totF / total * 100) : 0;
  var pM = total > 0 ? (100 - pF) : 0;
  var ef = document.getElementById(prefix+'-sf'), em = document.getElementById(prefix+'-sm');
  var eb = document.getElementById(prefix+'-sb'), ep = document.getElementById(prefix+'-sp');
  if(ef) ef.innerHTML = '<div class="val" style="color:'+CC.blue+'">'+totF.toLocaleString('es-VE')+'</div><div class="lbl">Femenino ('+pF+'%)</div>';
  if(em) em.innerHTML = '<div class="val" style="color:'+CC.teal+'">'+totM.toLocaleString('es-VE')+'</div><div class="lbl">Masculino ('+pM+'%)</div>';
  if(eb) eb.innerHTML = '<div style="width:'+pF+'%;background:'+CC.blue+'"></div><div style="width:'+pM+'%;background:'+CC.teal+'"></div>';
  if(ep) ep.innerHTML = '<span>Femenino '+pF+'%</span><span>Masculino '+pM+'%</span>';
  mkDonut(prefix+'-sexo-c', ['Femenino','Masculino'], [totF,totM], [CC.blue,CC.teal], false);
}

function setTopList(elId, data, locKey){
  var el = document.getElementById(elId); if(!el) return;
  var by = {};
  data.forEach(function(r){
    var k = (r[locKey] || '').trim() || '—';
    by[k] = (by[k] || 0) + nv(r.personas);
  });
  var sorted = Object.entries(by).sort(function(a,b){ return b[1] - a[1]; }).slice(0, 8);
  if(!sorted.length){
    el.innerHTML = '<p style="font-size:12px;color:var(--text3);padding:12px 0">Sin datos registrados</p>';
    return;
  }
  var rk = ['gold','silver','bronze'];
  el.innerHTML = sorted.map(function(item, i){
    return '<div class="top-item"><div class="top-rank '+(rk[i]||'')+'">'+(i+1)+'</div><div class="top-name" title="'+esc(item[0])+'">'+esc(item[0])+'</div><div class="top-val">'+item[1].toLocaleString('es-VE')+'</div></div>';
  }).join('');
}

function buildMensual(data){
  var byM = {};
  data.forEach(function(r){
    if(!r.fecha) return;
    var k = r.fecha.slice(0, 7);
    if(!byM[k]) byM[k] = {p:0, c:0};
    byM[k].p += nv(r.personas);
    byM[k].c++;
  });
  var keys = Object.keys(byM).sort();
  return {
    labels: keys.map(function(k){ return ML[k.slice(5)] || k; }),
    barData: keys.map(function(k){ return byM[k].p; }),
    lineData: keys.map(function(k){ return byM[k].c; })
  };
}

function buildParr(data){
  var byP = {};
  data.forEach(function(r){
    if(!r.parroquia) return;
    var norm = normalizeParroquia(r.parroquia);
    byP[norm] = (byP[norm] || 0) + nv(r.personas);
  });
  var s = Object.entries(byP).sort(function(a,b){ return b[1] - a[1]; }).slice(0, 8);
  return {
    labels: s.map(function(p){ return p[0].length > 28 ? p[0].slice(0,28)+'...' : p[0]; }),
    data: s.map(function(p){ return p[1]; })
  };
}

function filterRange(data, from, to){
  if(!from && !to) return data;
  return data.filter(function(r){
    if(!r.fecha) return false;
    if(from && r.fecha < from) return false;
    if(to   && r.fecha > to)   return false;
    return true;
  });
}

// ── DASHBOARD (AÑO, MUNICIPIO Y FILTRO DINÁMICO DE MÓDULOS) ───────────────────
function filterByYear(arr){
  if(!currentDashYear || currentDashYear === 'all') return arr || [];
  return (arr || []).filter(function(r){
    return r.fecha && String(r.fecha).slice(0, 4) === currentDashYear;
  });
}

function populateDashYears(){
  var sel = document.getElementById('dash-year-sel');
  if(!sel) return;
  var years = {};
  MODULES.forEach(function(m){
    (DB[m.key] || []).forEach(function(r){
      if(r.fecha && /^\d{4}/.test(String(r.fecha))) years[String(r.fecha).slice(0, 4)] = true;
    });
  });
  var sorted = Object.keys(years).sort().reverse();
  if(!sorted.length) sorted = ['2026'];
  var prev = currentDashYear;
  sel.innerHTML = '<option value="all">Todos los años</option>' + sorted.map(function(y){
    return '<option value="'+y+'">Año '+y+'</option>';
  }).join('');
  if(prev !== 'all' && !years[prev]) currentDashYear = 'all';
  sel.value = currentDashYear;
}

function setDashYear(y){
  currentDashYear = y || 'all';
  renderDashboard();
}

function renderSidebarModules(){
  function buildNavItem(m){
    var onclick = 'setModule("'+m.key+'");switchView("gestion")';
    var isActive = (currentView === 'gestion' && currentModule === m.key) ? ' active' : '';
    return '<div class="ni'+isActive+'" data-module="'+m.key+'" onclick=\''+onclick+'\'>'
      + '<span class="ico" style="font-size:9px;font-weight:700;color:'+m.color+';background:'+m.color+'1f;width:22px;height:22px;border-radius:6px;display:flex;align-items:center;justify-content:center;">'+esc(m.ico)+'</span>'
      + '<span class="lbl">'+esc(m.label)+'</span>'
      + '<span class="bdg" id="bdg-'+m.key+'">'+((DB[m.key]||[]).length)+'</span></div>';
  }
  var mn = document.getElementById('mod-nav');
  if(mn) mn.innerHTML = MODULES.filter(function(m){ return m.municipioKey === 'tucupita'; }).map(buildNavItem).join('');
  var mno = document.getElementById('mod-nav-otros');
  if(mno) mno.innerHTML = MODULES.filter(function(m){ return m.municipioKey !== 'tucupita'; }).map(buildNavItem).join('');
}

function setDashScope(scope){
  currentDashScope = scope || 'tucupita';
  ['tucupita','casacoima','all'].forEach(function(s){
    var b = document.getElementById('sc-' + s);
    if(!b) return;
    b.className = 'scope-tab' + (currentDashScope === s ? (s === 'casacoima' ? ' active-casa' : ' active') : '');
  });
  var note = document.getElementById('dash-scope-note');
  if(note){
    if(currentDashScope === 'tucupita'){
      note.textContent = 'Consolidado Municipio Tucupita';
      note.className = 'mun-pill mun-tucupita';
    } else if(currentDashScope === 'casacoima'){
      note.textContent = 'Municipio Casacoima · No incluido en consolidado Tucupita';
      note.className = 'mun-pill mun-casacoima';
    } else {
      note.textContent = 'General Estado Delta Amacuro (Tucupita + Casacoima)';
      note.className = 'mun-pill mun-tucupita';
    }
  }
  renderDashboard();
}

function getScopedModules(){
  return currentDashScope === 'all' ? MODULES : MODULES.filter(function(m){ return m.municipioKey === currentDashScope; });
}

function renderDashboard(){
  var scopedMods = getScopedModules();
  var yearLabel = currentDashYear === 'all' ? 'Todos los años' : 'Año ' + currentDashYear;
  var totP = 0, totF = 0, totM = 0, totAct = 0, totCal = 0;
  scopedMods.forEach(function(m){
    var arr = filterByYear(DB[m.key] || []);
    totP += sv(arr, 'personas');
    totF += sv(arr, 'f');
    totM += sv(arr, 'm');
    totCal += sv(arr, 'calificadas');
    totAct += arr.length;
  });

  var kg = document.getElementById('dash-kpis');
  var bt = document.getElementById('dash-bar-title');
  var bs = document.getElementById('dash-bar-sub');
  var dt = document.getElementById('dash-donut-title');
  var tt = document.getElementById('dash-top-title');
  var ts = document.getElementById('dash-top-sub');

  if(currentDashScope === 'casacoima'){
    var casaData = filterByYear(DB.casacoima || []);
    var byRep = {};
    casaData.forEach(function(r){
      var k = (r.reporte || 'OTRO').split('(')[0].trim();
      if(!byRep[k]) byRep[k] = {p:0, c:0};
      byRep[k].p += nv(r.personas);
      byRep[k].c++;
    });
    if(kg){
      kg.innerHTML = [
        {l:'Total personas atendidas', v:totP.toLocaleString('es-VE'), sub:totAct + ' reportes (' + yearLabel + ')', c:'#b45309'},
        {l:'Personas calificadas',     v:totCal.toLocaleString('es-VE'), sub:'Parroquia Manuel Piar', c:'#0f766e'},
        {l:'Visitas casa a casa',      v:((byRep['VISITA CASA A CASA']||{p:0}).p).toLocaleString('es-VE'), sub:((byRep['VISITA CASA A CASA']||{c:0}).c)+' abordajes', c:'#d97706'},
        {l:'Sesiones educativas',      v:((byRep['SESION EDUCATIVA']||{p:0}).p).toLocaleString('es-VE'), sub:((byRep['SESION EDUCATIVA']||{c:0}).c)+' sesiones', c:'#1e6fbf'},
        {l:'Femenino / Masculino',     v:totF.toLocaleString('es-VE')+' / '+totM.toLocaleString('es-VE'), sub:'Distribución Mun. Casacoima', c:'#059669'}
      ].map(function(k){
        return '<div class="kpi" style="border-left-color:'+k.c+'"><div class="kpi-l">'+k.l+'</div><div class="kpi-v" style="color:'+k.c+'">'+k.v+'</div><div class="kpi-s">'+k.sub+'</div></div>';
      }).join('');
    }
    if(bt) bt.textContent = 'Personas atendidas por tipo de actividad (Casacoima)';
    if(bs) bs.textContent = 'Municipio Casacoima — ' + yearLabel;
    if(dt) dt.textContent = 'Participación por tipo de reporte (Casacoima)';
    if(tt) tt.textContent = 'Top sectores / comunidades — Mun. Casacoima';
    if(ts) ts.textContent = 'Sectores con mayor atención (' + yearLabel + ')';

    setSexo('dash', totF, totM);
    var repKeys = Object.keys(byRep);
    var paletteC = ['#b45309', CC.blue, CC.teal, CC.purple, CC.red];
    destroyChart('ch-act');
    var cvsC = document.getElementById('ch-act');
    if(cvsC){
      var gC = cG(), tC = cT();
      charts['ch-act'] = new Chart(cvsC, {
        type:'bar',
        data:{labels:repKeys, datasets:[{data:repKeys.map(function(k){ return byRep[k].p; }), backgroundColor:repKeys.map(function(_,i){ return paletteC[i%paletteC.length]; }), borderRadius:5, borderWidth:0}]},
        options:{responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}}, scales:{x:{grid:{display:false},ticks:{color:tC,font:{size:10}}}, y:{grid:{color:gC},ticks:{color:tC,font:{size:10}}}}}
      });
    }
    mkDonut('ch-cons', repKeys, repKeys.map(function(k){ return byRep[k].p; }), paletteC.slice(0, repKeys.length), true);
    setTopList('dash-top', casaData, 'comunidad');
    updateBadges();
    return;
  }

  var jorY    = filterByYear(DB.jornadas || []);
  var jorCalY = filterByYear(DB.jornadas_cal || []);
  var sesY    = filterByYear(DB.sesiones || []);
  var talY    = filterByYear(DB.talleres || []);
  var casaY   = filterByYear(DB.casacoima || []);
  var totMed  = sv(jorY, 'medicamentos') + sv(jorCalY, 'medicamentos');
  var scopeSub = (currentDashScope === 'all' ? 'Tucupita + Casacoima' : 'Mun. Tucupita') + ' · ' + yearLabel;

  if(kg){
    var cards = [
      {l:'Total personas atendidas', v:totP.toLocaleString('es-VE'), sub:totAct + ' actividades (' + scopeSub + ')', c:'#1e6fbf'},
      {l:'Sesiones educativas',      v:sv(sesY,'personas').toLocaleString('es-VE'), sub:sesY.length+' sesiones', c:'#059669'},
      {l:'Medicamentos entregados',  v:totMed.toLocaleString('es-VE'), sub:'Jornadas de salud', c:'#d97706'},
      {l:'Talleres de formacion',    v:sv(talY,'personas').toLocaleString('es-VE'), sub:talY.length+' talleres', c:'#7c3aed'},
      {l:'Jornadas de salud',        v:sv(jorY,'personas').toLocaleString('es-VE'), sub:jorY.length+' jornadas', c:'#dc2626'}
    ];
    if(currentDashScope === 'all'){
      cards.push({l:'Mun. Casacoima', v:sv(casaY,'personas').toLocaleString('es-VE'), sub:casaY.length+' reportes incluidos', c:'#b45309'});
    } else {
      cards.push({l:'Total calificadas', v:totCal.toLocaleString('es-VE'), sub:'Consultas, jornadas y visitas', c:'#0891b2'});
    }
    kg.innerHTML = cards.map(function(k){
      return '<div class="kpi" style="border-left-color:'+k.c+'"><div class="kpi-l">'+k.l+'</div><div class="kpi-v" style="color:'+k.c+'">'+k.v+'</div><div class="kpi-s">'+k.sub+'</div></div>';
    }).join('');
  }
  if(bt) bt.textContent = 'Personas atendidas por programa';
  if(bs) bs.textContent = 'Comparativa entre módulos (' + scopeSub + ')';
  if(dt) dt.textContent = 'Participación por programa';
  if(tt) tt.textContent = 'Top lugares — mayor afluencia';
  if(ts) ts.textContent = 'Sesiones educativas (' + yearLabel + ')';

  setSexo('dash', totF, totM);

  var mods = scopedMods.map(function(m){
    var arr = filterByYear(DB[m.key] || []);
    return {
      l: m.key==='jornadas_cal'?'Jorn. Calif.':m.key==='jornadas_sociales'?'Jorn. Soc.':m.key==='casacoima'?'Casacoima':m.label.split(' ')[0],
      p: sv(arr, 'personas'),
      match: currentModQuery && m.label.toLowerCase().indexOf(currentModQuery) >= 0
    };
  });
  destroyChart('ch-act');
  var cvs = document.getElementById('ch-act');
  if(cvs){
    var g = cG(), t = cT();
    var palette = [CC.blue,CC.teal,CC.purple,CC.amber,CC.red,CC.cyan,CC.gray,'#9333ea','#0284c7','#e11d48','#b45309'];
    var cols = mods.map(function(m,i){ return m.match ? '#059669' : palette[i % palette.length]; });
    charts['ch-act'] = new Chart(cvs, {
      type:'bar',
      data:{labels:mods.map(function(m){ return m.l; }), datasets:[{data:mods.map(function(m){ return m.p; }), backgroundColor:cols, borderRadius:5, borderWidth:0}]},
      options:{
        responsive:true, maintainAspectRatio:false,
        plugins:{legend:{display:false}, tooltip:{callbacks:{label:function(c){ return ' ' + c.parsed.y.toLocaleString('es-VE') + ' personas'; }}}},
        scales:{x:{grid:{display:false},ticks:{color:t,font:{size:10}}}, y:{grid:{color:g},ticks:{color:t,font:{size:10}}}}
      }
    });
  }
  var items = scopedMods.map(function(m){ return {l:m.label, p:sv(filterByYear(DB[m.key]||[]),'personas')}; }).filter(function(x){ return x.p > 0; });
  var dCols = [CC.blue,CC.teal,CC.purple,CC.amber,CC.red,CC.cyan,CC.gray,'#9333ea','#0284c7','#e11d48','#b45309'];
  mkDonut('ch-cons', items.map(function(i){ return i.l; }), items.map(function(i){ return i.p; }), dCols.slice(0, items.length), true);
  setTopList('dash-top', sesY, 'lugar');
  updateBadges();
}

function exportDashboardCSV(){
  var scopedMods = getScopedModules();
  var headers = ['Modulo','Municipio','Cantidad','Total Personas','Femenino','Masculino','Calificadas','Medicamentos'];
  var rows = scopedMods.map(function(m){
    var arr = filterByYear(DB[m.key] || []);
    return [m.label, m.municipioLabel, arr.length, sv(arr,'personas'), sv(arr,'f'), sv(arr,'m'), sv(arr,'calificadas'), sv(arr,'medicamentos')];
  });
  downloadCSV('consolidado_' + currentDashScope + '_' + currentDashYear + '.csv', headers, rows);
}

function exportDashboardPDF(){
  if(!window.DB || !window.MODULES || !window.MODULES.length){
    showToast('Cargando datos, intente en un momento', 'err');
    return;
  }
  try {
    var scopedMods = getScopedModules();
    var yrTxt = currentDashYear === 'all' ? 'TODOS LOS ANOS' : currentDashYear;
    var scopeTitle = currentDashScope === 'casacoima'
      ? 'ESTADISTICA MUNICIPIO CASACOIMA (' + yrTxt + ')'
      : currentDashScope === 'all'
        ? 'CONSOLIDADO GENERAL DELTA AMACURO (' + yrTxt + ')'
        : 'CONSOLIDADO ESTADISTICO MUNICIPIO TUCUPITA (' + yrTxt + ')';
    var hdrCol = currentDashScope === 'casacoima' ? [180,83,9] : [30,111,191];

    var doc = new jspdf.jsPDF({orientation:'landscape', unit:'mm', format:'a4'});
    doc.setFillColor(hdrCol[0],hdrCol[1],hdrCol[2]); doc.rect(0,0,297,22,'F');
    doc.setTextColor(255,255,255); doc.setFontSize(8);
    doc.text('Direccion Estadal de Salud Integral para Personas con Discapacidad - Estado Delta Amacuro', 148, 8, {align:'center'});
    doc.setFontSize(12); doc.text(scopeTitle, 148, 16, {align:'center'});
    doc.setTextColor(0,0,0); doc.setFontSize(7);
    doc.text('Generado: '+new Date().toLocaleString('es-VE')+' | Usuario: '+(currentUserName||''), 287, 26, {align:'right'});

    var rows = [], totP = 0, totF = 0, totM = 0, totCal = 0, totMed = 0, totCnt = 0;
    for(var mi = 0; mi < scopedMods.length; mi++){
      var m = scopedMods[mi];
      var arr = filterByYear(DB[m.key] || []);
      var p = sv(arr, 'personas');
      var f = sv(arr, 'f');
      var msc = sv(arr, 'm');
      var cal = sv(arr, 'calificadas');
      var med = sv(arr, 'medicamentos');
      var cnt = arr.length;
      totP += p; totF += f; totM += msc; totCal += cal; totMed += med; totCnt += cnt;
      rows.push([''+m.label, ''+m.municipioLabel, ''+cnt, ''+p.toLocaleString('es-VE'), ''+f.toLocaleString('es-VE'), ''+msc.toLocaleString('es-VE'), ''+cal.toLocaleString('es-VE'), ''+med.toLocaleString('es-VE')]);
    }
    doc.autoTable({
      startY:29,
      head:[['Modulo / Actividad','Municipio','Cantidad','Total Personas','Femenino','Masculino','Calificadas','Medicamentos']],
      body:rows,
      foot:[['TOTALES','', ''+totCnt, ''+totP.toLocaleString('es-VE'),''+totF.toLocaleString('es-VE'),''+totM.toLocaleString('es-VE'),''+totCal.toLocaleString('es-VE'),''+totMed.toLocaleString('es-VE')]],
      theme:'grid',
      headStyles:{fillColor:hdrCol,textColor:255,fontSize:8.5,fontStyle:'bold'},
      bodyStyles:{fontSize:8,cellPadding:2.8},
      alternateRowStyles:{fillColor:[234,242,252]},
      footStyles:{fillColor:hdrCol,textColor:255,fontStyle:'bold',fontSize:8.5},
      margin:{left:10,right:10}
    });
    var finalY = (doc.lastAutoTable && doc.lastAutoTable.finalY) ? doc.lastAutoTable.finalY : 140;
    doc.setFontSize(8.5); doc.setTextColor(60,60,60);
    doc.text('Padron nominal (Clasificados y Calificados): ' + ((DB.clasificados||[]).length) + ' personas registradas.', 10, finalY + 8);
    doc.save('consolidado_' + currentDashScope + '_' + currentDashYear + '.pdf');
    showToast('PDF consolidado generado');
  } catch(e) {
    console.error('[PDF]', e);
    showToast('Error: ' + e.message, 'err');
  }
}

// ── ESTADÍSTICAS POR MÓDULO ───────────────────────────────────────────────────
function getStatsFilteredData(key){
  var data = filterRange(DB[key] || [], statsDateFrom, statsDateTo);
  var statsFilter = (document.getElementById('stats-srch') || {}).value || '';
  if(statsFilter){
    var q = statsFilter.toLowerCase();
    data = data.filter(function(r){ return Object.values(r).join(' ').toLowerCase().indexOf(q) >= 0; });
  }
  return data;
}

function renderStats(key, from, to){
  var mod = MODULES.find(function(m){ return m.key === key; });
  if(!mod) return;
  var sp = document.getElementById('stats-mun-pill');
  if(sp){
    var isCasa = mod.municipioKey === 'casacoima';
    sp.textContent = (mod.municipioLabel || 'Municipio Tucupita') + ' · Delta Amacuro';
    sp.className = 'mun-pill ' + (isCasa ? 'mun-casacoima' : 'mun-tucupita');
  }
  var rangeData = filterRange(DB[key] || [], from, to);
  var totP = sv(rangeData,'personas'), totF = sv(rangeData,'f'), totM = sv(rangeData,'m');
  var avg = rangeData.length ? Math.round(totP / rangeData.length) : 0;

  var mk = document.getElementById('mod-kpis');
  if(mk){
    mk.innerHTML = [
      {l:'Registros',       v:rangeData.length,             sub:'Promedio: '+avg+' pers./act.', c:mod.color},
      {l:'Total atendidas', v:totP.toLocaleString('es-VE'), sub:mod.label,                      c:mod.color},
      {l:'Femenino',        v:totF.toLocaleString('es-VE'), sub:(totP?Math.round(totF/totP*100):0)+'% del total', c:CC.blue},
      {l:'Masculino',       v:totM.toLocaleString('es-VE'), sub:(totP?Math.round(totM/totP*100):0)+'% del total', c:CC.teal}
    ].map(function(k){
      return '<div class="kpi" style="border-left-color:'+k.c+'"><div class="kpi-l">'+k.l+'</div><div class="kpi-v" style="color:'+k.c+'">'+k.v+'</div><div class="kpi-s">'+k.sub+'</div></div>';
    }).join('');
  }
  setSexo('mod', totF, totM);
  var men = buildMensual(rangeData); mkCombo('ch-mod-men', men.labels, men.barData, men.lineData);
  var par = buildParr(rangeData);    mkHBar('ch-mod-par', par.labels, par.data, mod.color);
  setTopList('mod-top', rangeData, mod.locKey);

  var filtData = getStatsFilteredData(key);
  var sb = document.getElementById('stats-bdg');
  if(sb) sb.textContent = filtData.length + ' registro' + (filtData.length !== 1 ? 's' : '');

  var thead = '<thead><tr>' + mod.cols.map(function(c){ return '<th>'+esc(c)+'</th>'; }).join('') + '<th style="width:125px">Acciones</th></tr></thead>';
  var tbody;
  if(!filtData.length){
    tbody = '<tbody><tr><td colspan="'+(mod.cols.length+1)+'" style="text-align:center;padding:28px;color:var(--text3)">Sin registros para este filtro</td></tr></tbody>';
  } else {
    tbody = '<tbody>' + filtData.map(function(r,i){
      var rid = r.id;
      return '<tr>' + mod.row(r,i).map(function(c){
        return '<td style="max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(c)+'">'+esc(c)+'</td>';
      }).join('')
      + '<td><div class="td-act">'
      + '<button class="btn btn-secondary btn-sm" onclick="statsEdit('+rid+')">Editar</button>'
      + '<button class="btn btn-danger btn-sm" onclick="statsDelete('+rid+')">Eliminar</button>'
      + '</div></td></tr>';
    }).join('') + '</tbody>'
    + '<tfoot><tr>' + mod.sum(filtData).map(function(c){ return '<td>'+esc(c)+'</td>'; }).join('') + '<td></td></tr></tfoot>';
  }
  var md = document.getElementById('mod-detail');
  if(md) md.innerHTML = '<table class="dt">' + thead + tbody + '</table>';
}

function applyDateRange(){
  statsDateFrom = document.getElementById('date-from').value;
  statsDateTo   = document.getElementById('date-to').value;
  var lbl = document.getElementById('range-lbl');
  if(lbl){
    if(statsDateFrom || statsDateTo){
      lbl.textContent = (statsDateFrom ? fd(statsDateFrom) : 'inicio') + ' — ' + (statsDateTo ? fd(statsDateTo) : 'hoy');
      lbl.classList.add('show');
    } else {
      lbl.classList.remove('show');
    }
  }
  renderStats(currentStatsModule, statsDateFrom, statsDateTo);
}

function clearDateRange(){
  document.getElementById('date-from').value = '';
  document.getElementById('date-to').value   = '';
  statsDateFrom = ''; statsDateTo = '';
  var lbl = document.getElementById('range-lbl');
  if(lbl) lbl.classList.remove('show');
  renderStats(currentStatsModule, '', '');
}

function statsOpenAdd(){
  currentModule = currentStatsModule;
  document.querySelectorAll('.ni[data-module]').forEach(function(i){ i.classList.toggle('active', i.dataset.module === currentModule); });
  openAdd();
}
function statsEdit(id){
  currentModule = currentStatsModule;
  document.querySelectorAll('.ni[data-module]').forEach(function(i){ i.classList.toggle('active', i.dataset.module === currentModule); });
  openEdit(id);
}
function statsDelete(id){
  confirmDelete(id, currentStatsModule);
}
function statsExportPDF(){
  var saved = currentModule;
  currentModule = currentStatsModule;
  var data = getStatsFilteredData(currentStatsModule);
  var parts = [];
  if(statsDateFrom || statsDateTo) parts.push('Rango: ' + (statsDateFrom?fd(statsDateFrom):'inicio') + ' al ' + (statsDateTo?fd(statsDateTo):'hoy'));
  var q = (document.getElementById('stats-srch') || {}).value || '';
  if(q) parts.push('Busqueda: "' + q + '"');
  exportPDF(data, parts.join(' | '));
  currentModule = saved;
}
function statsExportCSV(){
  var mod = MODULES.find(function(m){ return m.key === currentStatsModule; });
  if(!mod) return;
  var data = getStatsFilteredData(currentStatsModule);
  downloadCSV(mod.key + '_estadisticas_2026.csv', mod.cols, data.map(function(r,i){ return mod.row(r,i); }));
}

// ── GESTIÓN DE DATOS (FILTROS, ORDEN, PAGINACIÓN, EXPORTACIÓN) ────────────────
function setModule(key){
  currentModule = key;
  gestPage = 1;
  gestSortKey = 'id';
  gestSortDir = 'asc';
  document.querySelectorAll('.ni[data-module]').forEach(function(i){ i.classList.toggle('active', i.dataset.module === key); });
  var mod = MODULES.find(function(m){ return m.key === key; });
  var pf = document.getElementById('gest-parr-sel');
  if(pf && mod){
    var cat = mod.municipioKey === 'casacoima' ? PARROQUIAS_CASACOIMA : PARROQUIAS_CAT;
    pf.innerHTML = '<option value="">Todas las parroquias</option>' + cat.map(function(p){ return '<option value="'+esc(p)+'">'+esc(p)+'</option>'; }).join('');
    pf.value = '';
  }
  var si = document.getElementById('srch'); if(si) si.value = '';
  var mf = document.getElementById('gest-mes-sel');  if(mf) mf.value = '';
  renderTable();
}

function getGestionFilteredData(){
  var allData = (DB[currentModule] || []).slice();
  var textFilter = ((document.getElementById('srch') || {}).value || '').trim().toLowerCase();
  var parrFilter = ((document.getElementById('gest-parr-sel') || {}).value || '');
  var mesFilter  = ((document.getElementById('gest-mes-sel')  || {}).value || '');

  var data = allData.filter(function(r){
    if(parrFilter && normalizeParroquia(r.parroquia) !== parrFilter) return false;
    if(mesFilter){
      var m = r.fecha ? String(r.fecha).slice(5, 7) : '';
      if(m !== mesFilter) return false;
    }
    if(textFilter && Object.values(r).join(' ').toLowerCase().indexOf(textFilter) < 0) return false;
    return true;
  });

  if(gestSortKey){
    var dir = gestSortDir === 'asc' ? 1 : -1;
    data.sort(function(a, b){
      var va = a[gestSortKey], vb = b[gestSortKey];
      if(_NF.indexOf(gestSortKey) >= 0){
        return ((Number(va)||0) - (Number(vb)||0)) * dir;
      }
      return String(va || '').localeCompare(String(vb || ''), 'es') * dir;
    });
  }
  return data;
}

function toggleGestSort(key){
  if(!key) return;
  if(gestSortKey === key){
    gestSortDir = gestSortDir === 'asc' ? 'desc' : 'asc';
  } else {
    gestSortKey = key;
    gestSortDir = (_NF.indexOf(key) >= 0 || key === 'fecha') ? 'desc' : 'asc';
  }
  gestPage = 1;
  renderTable();
}

function setGestPage(p){
  gestPage = p;
  renderTable();
}

function setGestPageSize(sz){
  gestPageSize = Number(sz) || 0;
  gestPage = 1;
  renderTable();
}

function clearGestionFilters(){
  var si = document.getElementById('srch'); if(si) si.value = '';
  var pf = document.getElementById('gest-parr-sel'); if(pf) pf.value = '';
  var mf = document.getElementById('gest-mes-sel');  if(mf) mf.value = '';
  gestPage = 1;
  renderTable();
}

function renderTable(){
  var mod = MODULES.find(function(m){ return m.key === currentModule; });
  if(!mod) return;
  var data = getGestionFilteredData();

  var rb = document.getElementById('rec-bdg');
  if(rb) rb.textContent = data.length + ' registro' + (data.length !== 1 ? 's' : '');
  var gt = document.getElementById('gt'); if(gt) gt.textContent = mod.label;
  var gs = document.getElementById('gs'); if(gs) gs.textContent = 'Gestión de registros, filtros rápidos y exportación — ' + (mod.municipioLabel || 'Municipio Tucupita');
  var gpPill = document.getElementById('gest-mun-pill');
  if(gpPill){
    var isCasaG = mod.municipioKey === 'casacoima';
    gpPill.textContent = (mod.municipioLabel || 'Municipio Tucupita') + ' · Delta Amacuro';
    gpPill.className = 'mun-pill ' + (isCasaG ? 'mun-casacoima' : 'mun-tucupita');
  }
  updateBadges();

  var total = data.length;
  var pageSize = gestPageSize > 0 ? gestPageSize : (total || 1);
  var totalPages = Math.max(1, Math.ceil(total / pageSize));
  if(gestPage > totalPages) gestPage = totalPages;
  if(gestPage < 1) gestPage = 1;
  var startIdx = (gestPage - 1) * pageSize;
  var pageRows = gestPageSize > 0 ? data.slice(startIdx, startIdx + pageSize) : data;

  var thead = '<thead><tr>' + mod.cols.map(function(c, idx){
    var sk = mod.sortKeys ? mod.sortKeys[idx] : null;
    if(!sk) return '<th>'+esc(c)+'</th>';
    var active = gestSortKey === sk;
    var arrow  = active ? (gestSortDir === 'asc' ? '▲' : '▼') : '⇅';
    return '<th class="sortable'+(active?' sort-active':'')+'" onclick="toggleGestSort(\''+sk+'\')">'
      + esc(c) + '<span class="sort-ind">'+arrow+'</span></th>';
  }).join('') + '<th style="width:130px">Acciones</th></tr></thead>';

  var tbody;
  if(!pageRows.length){
    tbody = '<tbody><tr><td colspan="'+(mod.cols.length+1)+'"><div class="empty-st">'
      + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>'
      + '<p>No hay registros que coincidan. Usa <strong>Nuevo registro</strong> o limpia los filtros.</p></div></td></tr></tbody>';
  } else {
    tbody = '<tbody>' + pageRows.map(function(r, i){
      var rid = r.id;
      return '<tr>' + mod.row(r, startIdx + i).map(function(c){
        return '<td style="max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(c)+'">'+esc(c)+'</td>';
      }).join('')
      + '<td><div class="td-act">'
      + '<button class="btn btn-secondary btn-sm" onclick="openEdit('+rid+')">Editar</button>'
      + '<button class="btn btn-danger btn-sm" onclick="confirmDelete('+rid+')">Eliminar</button>'
      + '</div></td></tr>';
    }).join('') + '</tbody>'
    + '<tfoot><tr>' + mod.sum(data).map(function(c){ return '<td>'+esc(c)+'</td>'; }).join('') + '<td></td></tr></tfoot>';
  }
  document.getElementById('tbl-wrap').innerHTML = '<table class="dt">' + thead + tbody + '</table>';

  var pager = document.getElementById('gest-pager');
  if(pager){
    var fromN = total ? (startIdx + 1) : 0;
    var toN   = Math.min(startIdx + pageRows.length, total);
    pager.innerHTML = '<span>Mostrando <strong>'+fromN+'–'+toN+'</strong> de <strong>'+total+'</strong></span>'
      + '<div class="pager-ctrls">'
      + '<select class="sel-ctrl" style="padding:4px 26px 4px 8px;font-size:11.5px" onchange="setGestPageSize(this.value)">'
      + [25,50,100,0].map(function(n){ return '<option value="'+n+'"'+(gestPageSize===n?' selected':'')+'>'+(n===0?'Todos':n+' / pág.')+'</option>'; }).join('')
      + '</select>'
      + '<button class="btn btn-secondary btn-sm" '+(gestPage<=1?'disabled':'')+' onclick="setGestPage('+(gestPage-1)+')">Anterior</button>'
      + '<span style="font-size:11.5px;padding:0 4px">Pág. '+gestPage+' / '+totalPages+'</span>'
      + '<button class="btn btn-secondary btn-sm" '+(gestPage>=totalPages?'disabled':'')+' onclick="setGestPage('+(gestPage+1)+')">Siguiente</button>'
      + '</div>';
  }
}

function updateBadges(){
  MODULES.forEach(function(m){
    var b = document.getElementById('bdg-' + m.key);
    if(b) b.textContent = (DB[m.key] || []).length;
  });
  var bc = document.getElementById('bdg-clas');
  if(bc && window.DB && window.DB.clasificados) bc.textContent = window.DB.clasificados.length;
  var bo = document.getElementById('bdg-oficios');
  if(bo && window.DB && window.DB.oficios) bo.textContent = window.DB.oficios.length;
  var bj = document.getElementById('bdg-jornadas-esp');
  if(bj && window.DB && window.DB.jornadas_especiales) bj.textContent = window.DB.jornadas_especiales.length;
  var bg = document.getElementById('bdg-gestor');
  if(bg && window.DB && window.DB.archivos_gestor) bg.textContent = window.DB.archivos_gestor.length;
}

// ── MODAL Y FORMULARIOS DE MÓDULOS ────────────────────────────────────────────
function setModalFooterVisible(show){
  var foot = document.getElementById('m-foot');
  if(foot) foot.style.display = show ? 'flex' : 'none';
}

function openAdd(){
  editingId = null;
  modalSaveHandler = null;
  setModalFooterVisible(true);
  var mod = MODULES.find(function(m){ return m.key === currentModule; });
  document.getElementById('m-title').textContent = 'Nuevo registro';
  document.getElementById('m-sub').textContent   = mod.label;
  renderForm(mod, null);
  document.getElementById('modal').classList.add('open');
  setTimeout(function(){ var f = document.querySelector('#m-body .fg-ctrl'); if(f) f.focus(); }, 60);
}

function openEdit(id){
  var mod = MODULES.find(function(m){ return m.key === currentModule; });
  id = Number(id);
  var rec = (DB[currentModule] || []).find(function(r){ return Number(r.id) === id; });
  if(!rec){ showToast('Registro no encontrado', 'err'); return; }
  editingId = id;
  modalSaveHandler = null;
  setModalFooterVisible(true);
  document.getElementById('m-title').textContent = 'Editar registro #' + id;
  document.getElementById('m-sub').textContent   = mod.label;
  renderForm(mod, rec);
  document.getElementById('modal').classList.add('open');
}

function renderForm(mod, rec){
  var hasPFM = mod.fields.some(function(f){return f.k==='personas';}) && mod.fields.some(function(f){return f.k==='f';}) && mod.fields.some(function(f){return f.k==='m';});
  var html = '<div class="fg">';
  for(var i = 0; i < mod.fields.length; i++){
    var f = mod.fields[i];
    var rawVal = (rec && rec[f.k] !== undefined && rec[f.k] !== null && rec[f.k] !== '') ? rec[f.k] : (!rec && f.def ? f.def : '');
    var val = String(rawVal);
    var cls = f.full ? ' full' : '';
    var listAttr = f.list ? ' list="'+f.list+'"' : '';
    var extraOnInput = (hasPFM && (f.k==='personas'||f.k==='f'||f.k==='m')) ? ' oninput="updateFMHint()"' : '';
    html += '<div class="fg-group'+cls+'"><label class="fg-lbl">'+esc(f.l)+(f.req?'<span class="req">*</span>':'')+'</label>';
    if(f.t === 'text'){
      html += '<input class="fg-ctrl" type="text" id="fld-'+f.k+'" value="'+esc(val)+'" placeholder="'+esc(f.l)+'"'+listAttr+(f.req?' required':'')+' oninput="this.value=this.value.toUpperCase()">';
    } else {
      html += '<input class="fg-ctrl" type="'+f.t+'" id="fld-'+f.k+'" value="'+esc(val)+'" placeholder="'+esc(f.l)+'"'+(f.req?' required':'')+(f.t==='number'?' min="0"':'')+extraOnInput+'>';
    }
    html += '</div>';
  }
  if(hasPFM){
    html += '<div id="fm-hint" style="grid-column:1/-1;font-size:11.5px;color:var(--text2);background:var(--surface2);padding:8px 11px;border-radius:var(--rs);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"></div>';
  }
  html += '</div>';
  document.getElementById('m-body').innerHTML = html;
  if(hasPFM) updateFMHint();
}

function updateFMHint(){
  var hint = document.getElementById('fm-hint'); if(!hint) return;
  var ep = document.getElementById('fld-personas'), ef = document.getElementById('fld-f'), em = document.getElementById('fld-m');
  if(!ep || !ef || !em) return;
  var p = Number(ep.value)||0, f = Number(ef.value)||0, m = Number(em.value)||0, sum = f + m;
  if(sum > 0 && p !== sum){
    hint.style.color = 'var(--warn)';
    hint.innerHTML = '<span>Suma F + M = <strong>'+sum+'</strong> (Personas: <strong>'+p+'</strong>)</span><button type="button" class="btn btn-secondary btn-sm" onclick="applyFMTotal()">Igualar Personas = '+sum+'</button>';
  } else {
    hint.style.color = 'var(--text3)';
    hint.innerHTML = '<span>Suma F + M: <strong>'+sum+'</strong></span>';
  }
}

function applyFMTotal(){
  var ep = document.getElementById('fld-personas'), ef = document.getElementById('fld-f'), em = document.getElementById('fld-m');
  if(!ep || !ef || !em) return;
  ep.value = (Number(ef.value)||0) + (Number(em.value)||0);
  updateFMHint();
}

function closeModal(){
  document.getElementById('modal').classList.remove('open');
  editingId = null;
  modalSaveHandler = null;
  setModalFooterVisible(true);
}

function saveRecord(){
  if(typeof modalSaveHandler === 'function'){
    modalSaveHandler();
    return;
  }
  var mod = MODULES.find(function(m){ return m.key === currentModule; });
  if(!mod) return;
  var isEdit = (editingId !== null);
  var targetId = editingId;
  var rec = {};
  var valid = true, errFields = [];

  for(var i = 0; i < mod.fields.length; i++){
    var f = mod.fields[i];
    var el = document.getElementById('fld-' + f.k);
    if(!el) continue;
    var rawVal = el.value;
    el.classList.remove('err');
    if(f.req && rawVal.trim() === ''){
      el.classList.add('err'); errFields.push(f.l); valid = false;
    } else {
      rec[f.k] = (f.t === 'number') ? (rawVal === '' ? 0 : Number(rawVal)) : rawVal.trim().toUpperCase();
    }
  }
  if(!valid){ showToast('Requeridos: ' + errFields.join(', '), 'err'); return; }

  rec.modificado_por = currentUserName || '-';
  rec.modificado_en  = new Date().toISOString();
  closeModal();
  showToast('Guardando...');

  if(isEdit){
    actualizarRegistro(currentModule, targetId, rec, function(ok, err){
      if(!ok){ showToast('Error: ' + (err || '?'), 'err'); return; }
      for(var j = 0; j < DB[currentModule].length; j++){
        if(DB[currentModule][j].id === targetId){
          rec.id = targetId;
          DB[currentModule][j] = Object.assign({}, DB[currentModule][j], rec);
          break;
        }
      }
      logAudit('EDITAR', mod.label, 'Registro #' + targetId);
      showToast('Registro #' + targetId + ' actualizado');
      renderTable();
      if(currentView === 'dashboard') renderDashboard();
      if(currentView === 'stats') renderStats(currentStatsModule, statsDateFrom, statsDateTo);
    });
  } else {
    rec.creado_por = currentUserName || '-';
    rec.creado_en  = new Date().toISOString();
    insertarRegistro(currentModule, rec, function(newRec, err){
      if(!newRec){ showToast('Error: ' + (err || '?'), 'err'); return; }
      DB[currentModule].push(newRec);
      NEXT_ID[currentModule] = newRec.id + 1;
      logAudit('AGREGAR', mod.label, 'Registro #' + newRec.id);
      showToast('Registro #' + newRec.id + ' agregado');
      renderTable();
      if(currentView === 'dashboard') renderDashboard();
      if(currentView === 'stats') renderStats(currentStatsModule, statsDateFrom, statsDateTo);
    });
  }
}

// ── ELIMINAR ──────────────────────────────────────────────────────────────────
function confirmDelete(id, modKey){
  pendingDeleteId = id;
  pendingDeleteModule = modKey || currentModule;
  document.getElementById('conf').classList.add('open');
}
function cancelDelete(){
  pendingDeleteId = null;
  pendingDeleteModule = null;
  document.getElementById('conf').classList.remove('open');
}
function executeDelete(){
  if(pendingDeleteId === null) return;
  var delId = pendingDeleteId;
  var delModKey = pendingDeleteModule || currentModule;
  cancelDelete();

  if(delModKey === 'clasificados'){
    showToast('Eliminando...');
    eliminarRegistro('clasificados', delId, function(ok, err){
      if(!ok){ showToast('Error: ' + (err || '?'), 'err'); return; }
      DB.clasificados = (DB.clasificados || []).filter(function(r){ return r.id !== delId; });
      logAudit('ELIMINAR', 'Clasificados', '#' + delId);
      showToast('Registro #' + delId + ' eliminado');
      if(window._clasRender) window._clasRender();
      updateBadges();
      if(currentView === 'dashboard') renderDashboard();
    });
    return;
  }

  if(delModKey === 'oficios'){
    showToast('Eliminando...');
    eliminarRegistro('oficios', delId, function(ok, err){
      if(!ok){ showToast('Error: ' + (err || '?'), 'err'); return; }
      DB.oficios = (DB.oficios || []).filter(function(r){ return r.id !== delId; });
      logAudit('ELIMINAR', 'Oficios', '#' + delId);
      showToast('Oficio #' + delId + ' eliminado');
      if(window._ofiRender) window._ofiRender();
      updateBadges();
    });
    return;
  }

  if(delModKey === 'jornadas_especiales'){
    showToast('Eliminando...');
    eliminarRegistro('jornadas_especiales', delId, function(ok, err){
      if(!ok){ showToast('Error: ' + (err || '?'), 'err'); return; }
      DB.jornadas_especiales = (DB.jornadas_especiales || []).filter(function(r){ return r.id !== delId; });
      logAudit('ELIMINAR', 'Jornadas Especiales', '#' + delId);
      showToast('Jornada #' + delId + ' eliminada');
      if(window._jespRender) window._jespRender();
      updateBadges();
    });
    return;
  }

  if(delModKey === 'archivos_gestor' && window._gestorExecDelete){
    window._gestorExecDelete(delId);
    return;
  }

  if(delModKey === 'usuarios_sistema' && window._usrExecDelete){
    window._usrExecDelete(delId);
    return;
  }

  var mod = MODULES.find(function(m){ return m.key === delModKey; });
  if(!mod){ showToast('Módulo no encontrado', 'err'); return; }
  showToast('Eliminando...');
  eliminarRegistro(delModKey, delId, function(ok, err){
    if(!ok){ showToast('Error: ' + (err || '?'), 'err'); return; }
    DB[delModKey] = (DB[delModKey] || []).filter(function(r){ return r.id !== delId; });
    logAudit('ELIMINAR', mod.label, 'Registro #' + delId);
    showToast('Registro #' + delId + ' eliminado');
    renderTable();
    if(currentView === 'dashboard') renderDashboard();
    if(currentView === 'stats') renderStats(currentStatsModule, statsDateFrom, statsDateTo);
  });
}

// ── EXPORTACIÓN PDF Y EXCEL (CSV) ─────────────────────────────────────────────
function downloadCSV(filename, headers, rows){
  var escapeCell = function(v){
    var s = (v === null || v === undefined) ? '' : String(v);
    s = s.replace(/"/g, '""');
    return '"' + s + '"';
  };
  var lines = [headers.map(escapeCell).join(';')];
  rows.forEach(function(r){ lines.push(r.map(escapeCell).join(';')); });
  var blob = new Blob(['\uFEFF' + lines.join('\r\n')], {type:'text/csv;charset=utf-8;'});
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  showToast('Archivo CSV (Excel) descargado');
}

function exportGestionCSV(){
  var mod = MODULES.find(function(m){ return m.key === currentModule; });
  if(!mod) return;
  var data = getGestionFilteredData();
  downloadCSV(currentModule + '_2026.csv', mod.cols, data.map(function(r,i){ return mod.row(r,i); }));
}

function exportPDF(customData, subtitle){
  var mod = MODULES.find(function(m){ return m.key === currentModule; });
  if(!mod) return;
  var data = Array.isArray(customData) ? customData : getGestionFilteredData();
  var doc = new jspdf.jsPDF({orientation:'landscape', unit:'mm', format:'a4'});
  var hdrC = mod.municipioKey === 'casacoima' ? [180,83,9] : [30,111,191];
  doc.setFillColor(hdrC[0],hdrC[1],hdrC[2]); doc.rect(0,0,297,22,'F');
  doc.setTextColor(255,255,255); doc.setFontSize(8);
  doc.text('Direccion Estadal de Salud Integral para Personas con Discapacidad - ' + (mod.municipioLabel || 'Municipio Tucupita'), 148, 8, {align:'center'});
  doc.setFontSize(11); doc.text(mod.label.toUpperCase(), 148, 16, {align:'center'});
  doc.setTextColor(0,0,0); doc.setFontSize(7);
  if(subtitle) doc.text(subtitle, 8, 26);
  doc.text('Generado: '+new Date().toLocaleString('es-VE')+' | Usuario: '+currentUserName, 287, 26, {align:'right'});
  doc.autoTable({
    startY:29,
    head:[mod.cols],
    body:data.map(function(r,i){ return mod.row(r,i).map(function(c){ return String(c); }); }),
    foot:[mod.sum(data).map(function(c){ return String(c); })],
    theme:'grid',
    headStyles:{fillColor:hdrC,textColor:255,fontSize:8,fontStyle:'bold'},
    bodyStyles:{fontSize:7,cellPadding:2},
    alternateRowStyles:{fillColor:[234,242,252]},
    footStyles:{fillColor:hdrC,textColor:255,fontStyle:'bold',fontSize:8},
    margin:{left:8,right:8}
  });
  doc.save(currentModule + '_2026.pdf');
}

// ── NAVEGACIÓN Y TEMA ─────────────────────────────────────────────────────────
function switchView(view){
  if((view === 'admin-audit' || view === 'usuarios' || view === 'importar') && !isAdmin()){
    showToast('Acceso restringido al administrador', 'err');
    return;
  }
  currentView = view;
  document.querySelectorAll('.view').forEach(function(v){ v.classList.remove('active'); });
  var target = document.getElementById('v-' + view);
  if(target) target.classList.add('active');

  document.querySelectorAll('.ni[data-view]').forEach(function(i){
    i.classList.toggle('active', i.dataset.view === view);
  });
  if(view !== 'gestion'){
    document.querySelectorAll('.ni[data-module]').forEach(function(i){ i.classList.remove('active'); });
  } else {
    document.querySelectorAll('.ni[data-module]').forEach(function(i){ i.classList.toggle('active', i.dataset.module === currentModule); });
  }

  if(view === 'gestion') openAccordion('acc-modulos');
  else if(['clasificados','oficios','jornadas-esp','gestor'].indexOf(view) >= 0) openAccordion('acc-docs');
  else if(['usuarios','importar','admin-audit'].indexOf(view) >= 0) openAccordion('sec-admin');

  var titles = {
    dashboard:     ['Dashboard General', 'Resumen estadístico consolidado por año y municipio'],
    stats:         ['Estadísticas por Módulo', 'Análisis detallado por programa y rango de fechas'],
    gestion:       ['Gestión de Datos', 'Insertar, filtrar, ordenar y exportar registros'],
    clasificados:  ['Clasificados y Calificados', 'Registro nominal individual de PcD y PDFs'],
    oficios:       ['Control de Oficios', 'Búsqueda por código, registro y visor de PDFs'],
    'jornadas-esp':['Jornadas Especiales & EPIs', 'UPP, Pie Equinovaro, Amputados, extras y reporte EPIs'],
    gestor:        ['Gestor de Archivos y Fotos', 'Resguardo de fotografías y documentos conectado a Google Drive'],
    audit:         ['Registro de Auditoría', 'Historial de accesos y modificaciones en este equipo'],
    'admin-audit': ['Auditoría Admin', 'Supervisión de actividad (solo administrador)'],
    usuarios:      ['Usuarios y Accesos', 'Administración privada de nombres, códigos y permisos en Supabase'],
    importar:      ['Importar Excel', 'Carga masiva de módulos desde FORMULARIO ANUAL (.xlsx)']
  };
  var t = titles[view] || ['SDGC DESIPcD', ''];
  var tt = document.getElementById('t-title'); if(tt) tt.textContent = t[0];
  var ts = document.getElementById('t-sub');   if(ts) ts.textContent = t[1];

  if(view === 'dashboard') renderDashboard();
  else if(view === 'stats') renderStats(currentStatsModule, statsDateFrom, statsDateTo);
  else if(view === 'gestion') renderTable();
  else if(view === 'clasificados' && window._clasRender) window._clasRender();
  else if(view === 'oficios' && window._ofiRender) window._ofiRender();
  else if(view === 'jornadas-esp' && window._jespRender) window._jespRender();
  else if(view === 'gestor' && window._gestorRender) window._gestorRender();
  else if(view === 'usuarios' && window._usrLoad) window._usrLoad();
  else if(view === 'audit') renderAudit();
  else if(view === 'admin-audit') renderAdminAudit();

  closeSidebar();
}

function _getAccState(){
  try { return JSON.parse(localStorage.getItem('desipcd_acc_state') || '{}') || {}; }
  catch(e){ return {}; }
}
function _saveAccState(st){
  try { localStorage.setItem('desipcd_acc_state', JSON.stringify(st)); } catch(e){}
}
function toggleAccordion(id){
  var el = document.getElementById(id);
  if(!el) return;
  var isOpen = el.classList.toggle('open');
  var st = _getAccState();
  st[id] = isOpen;
  _saveAccState(st);
}
function openAccordion(id){
  var el = document.getElementById(id);
  if(!el) return;
  el.classList.add('open');
  var st = _getAccState();
  st[id] = true;
  _saveAccState(st);
}
function initAccordions(){
  var st = _getAccState();
  ['acc-modulos','acc-docs','sec-admin'].forEach(function(id){
    if(Object.prototype.hasOwnProperty.call(st, id)){
      var el = document.getElementById(id);
      if(el) el.classList.toggle('open', !!st[id]);
    }
  });
}

function toggleSidebar(){
  sidebarOpen = !sidebarOpen;
  document.getElementById('sb').classList.toggle('open', sidebarOpen);
  document.getElementById('sbo').classList.toggle('open', sidebarOpen);
}
function closeSidebar(){
  sidebarOpen = false;
  document.getElementById('sb').classList.remove('open');
  document.getElementById('sbo').classList.remove('open');
}

function toggleTheme(){
  var dk = document.documentElement.getAttribute('data-theme') === 'dark';
  var next = dk ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
  document.getElementById('th-lbl').textContent = dk ? 'Oscuro' : 'Claro';
  document.getElementById('th-ico').textContent = dk ? '🌙' : '☀️';
  setTimeout(function(){
    if(currentView === 'dashboard') renderDashboard();
    if(currentView === 'stats') renderStats(currentStatsModule, statsDateFrom, statsDateTo);
  }, 40);
}

function showToast(msg, type){
  var t = document.getElementById('toast');
  if(!t) return;
  t.textContent = msg;
  t.className = 'show' + (type === 'err' ? ' err' : '');
  setTimeout(function(){ t.className = ''; }, 3000);
}

// ── INICIALIZACIÓN ────────────────────────────────────────────────────────────
window.addEventListener('load', function(){
  initSupabase();

  var savedTheme = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  var isDk = savedTheme === 'dark';
  var thLbl = document.getElementById('th-lbl'); if(thLbl) thLbl.textContent = isDk ? 'Claro' : 'Oscuro';
  var thIco = document.getElementById('th-ico'); if(thIco) thIco.textContent = isDk ? '☀️' : '🌙';

  var cd = document.getElementById('cur-date');
  if(cd) cd.textContent = new Date().toLocaleDateString('es-VE', {weekday:'short', year:'numeric', month:'long', day:'numeric'});

  // Poblar datalists globales
  var dlP = document.getElementById('dl-parroquias');
  if(dlP) dlP.innerHTML = PARROQUIAS_TUCUPITA.map(function(p){ return '<option value="'+esc(p)+'">'; }).join('');
  var dlPC = document.getElementById('dl-parroquias-casacoima');
  if(dlPC) dlPC.innerHTML = PARROQUIAS_CASACOIMA.map(function(p){ return '<option value="'+esc(p)+'">'; }).join('');
  var dlD = document.getElementById('dl-discapacidades');
  if(dlD) dlD.innerHTML = DISCAPACIDADES_CAT.map(function(d){ return '<option value="'+esc(d)+'">'; }).join('');
  var dlR = document.getElementById('dl-reportes');
  if(dlR && window.REPORTES_CASACOIMA_CAT) dlR.innerHTML = REPORTES_CASACOIMA_CAT.map(function(r){ return '<option value="'+esc(r)+'">'; }).join('');

  // Poblar filtros rápidos de Gestión y Clasificados
  var parrOpts = '<option value="">Todas las parroquias</option>' + PARROQUIAS_CAT.map(function(p){ return '<option value="'+esc(p)+'">'+esc(p)+'</option>'; }).join('');
  var gp = document.getElementById('gest-parr-sel'); if(gp) gp.innerHTML = parrOpts;
  var cp = document.getElementById('clas-parr-sel'); if(cp) cp.innerHTML = parrOpts;
  var gm = document.getElementById('gest-mes-sel');
  if(gm){
    gm.innerHTML = '<option value="">Todos los meses</option>' + Object.keys(ML_FULL).sort().map(function(k){
      return '<option value="'+k+'">'+ML_FULL[k]+'</option>';
    }).join('');
  }

  var lc = document.getElementById('login-code');
  if(lc) lc.addEventListener('keydown', function(e){ if(e.key === 'Enter') tryLogin(); });

  renderSidebarModules();
  initAccordions();

  var ss = document.getElementById('stats-mod-sel');
  if(ss){
    var tucOpts = MODULES.filter(function(m){ return m.municipioKey === 'tucupita'; }).map(function(m){ return '<option value="'+m.key+'">'+esc(m.label)+'</option>'; }).join('');
    var otrOpts = MODULES.filter(function(m){ return m.municipioKey !== 'tucupita'; }).map(function(m){ return '<option value="'+m.key+'">'+esc(m.label)+' ('+esc(m.municipioLabel)+')</option>'; }).join('');
    ss.innerHTML = '<optgroup label="Municipio Tucupita">'+tucOpts+'</optgroup><optgroup label="Otros Municipios (Delta Amacuro)">'+otrOpts+'</optgroup>';
    ss.addEventListener('change', function(){ currentStatsModule = this.value; renderStats(currentStatsModule, statsDateFrom, statsDateTo); });
  }

  var si = document.getElementById('srch');
  if(si) si.addEventListener('input', function(){ gestPage = 1; renderTable(); });

  var mo = document.getElementById('modal');
  if(mo) mo.addEventListener('click', function(e){ if(e.target === this) closeModal(); });

  cargarTodosLosModulos(function(){
    populateDashYears();
    var savedCode = sessionStorage.getItem('desipcd_user');
    if(savedCode){
      validateAccessCode(savedCode, function(res){
        if(res.ok){
          currentUser     = savedCode;
          currentUserName = res.nombre;
          currentUserRole = res.rol;
          sessionStorage.setItem('desipcd_name', currentUserName);
          sessionStorage.setItem('desipcd_role', currentUserRole);
          document.getElementById('login-screen').style.display = 'none';
          document.getElementById('app-screen').style.display   = 'flex';
          document.getElementById('user-badge').textContent     = currentUserName + (isAdmin() ? ' (Admin)' : '');
          _applyAdminUI();
          switchView('dashboard');
          if(window._gestorAutoSync) window._gestorAutoSync(true);
        } else {
          logout();
        }
      });
    } else {
      document.getElementById('login-screen').style.display = 'flex';
      document.getElementById('app-screen').style.display   = 'none';
    }
  });
});
