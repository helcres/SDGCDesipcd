// ═══════════════════════════════════════════════════════════════════════════════
// MÓDULO: JORNADAS ESPECIALES (UPP, PIE EQUINOVARO, AMPUTADOS, EXTRAS + EPIs)
// ═══════════════════════════════════════════════════════════════════════════════

(function(){
  var DEFAULT_TIPOS = [
    'UPP (ULCERAS POR PRESION)',
    'PIE EQUINOVARO',
    'AMPUTADOS'
  ];
  var _editId = null;
  var _selectedIds = {};
  var _pacRows = [];

  function getTipos(){
    var saved = [];
    try { saved = JSON.parse(localStorage.getItem('desipcd_tipos_jornada') || '[]'); } catch(e){}
    var map = {};
    DEFAULT_TIPOS.concat(saved).forEach(function(t){ if(t) map[t.toUpperCase()] = true; });
    (DB.jornadas_especiales || []).forEach(function(r){ if(r.tipo_jornada) map[String(r.tipo_jornada).toUpperCase()] = true; });
    return Object.keys(map);
  }

  function addExtraTipo(){
    var nombre = prompt('Nombre del nuevo tipo de jornada (ej: SILLA DE RUEDAS, PROTESIS, etc.):');
    if(!nombre) return;
    var clean = nombre.trim().toUpperCase();
    if(!clean) return;
    var saved = [];
    try { saved = JSON.parse(localStorage.getItem('desipcd_tipos_jornada') || '[]'); } catch(e){}
    if(saved.indexOf(clean) < 0) saved.push(clean);
    try { localStorage.setItem('desipcd_tipos_jornada', JSON.stringify(saved)); } catch(e){}
    showToast('Tipo de jornada agregado: ' + clean);
    renderJornadasEsp();
  }

  function getFiltered(){
    var all = (DB.jornadas_especiales || []).slice();
    var tipo = ((document.getElementById('jesp-tipo-sel') || {}).value || '');
    var q    = ((document.getElementById('jesp-srch') || {}).value || '').trim().toLowerCase();
    return all.filter(function(r){
      if(tipo && String(r.tipo_jornada || '').toUpperCase() !== tipo) return false;
      if(q){
        var pacStr = Array.isArray(r.pacientes) ? r.pacientes.map(function(p){ return [p.nombre,p.cedula,p.diagnostico].join(' '); }).join(' ') : '';
        var hay = [r.tipo_jornada, r.lugar, r.parroquia, r.municipio, r.fecha, r.observacion, pacStr].join(' ').toLowerCase();
        if(hay.indexOf(q) < 0) return false;
      }
      return true;
    }).sort(function(a, b){ return (b.id || 0) - (a.id || 0); });
  }

  function renderJornadasEsp(){
    var tipos = getTipos();
    var sel = document.getElementById('jesp-tipo-sel');
    if(sel){
      var cur = sel.value;
      sel.innerHTML = '<option value="">Todos los tipos</option>' + tipos.map(function(t){
        return '<option value="'+esc(t)+'">'+esc(t)+'</option>';
      }).join('');
      if(cur) sel.value = cur;
    }

    var all  = DB.jornadas_especiales || [];
    var data = getFiltered();

    var kpiEl = document.getElementById('jesp-kpis');
    if(kpiEl){
      var countType = function(pref){
        return all.filter(function(r){ return String(r.tipo_jornada||'').toUpperCase().indexOf(pref) >= 0; })
                  .reduce(function(a,r){ return a + nv(r.personas); }, 0);
      };
      kpiEl.innerHTML = [
        {l:'Total Jornadas',  v:all.length,                sub:sv(all,'personas')+' personas atendidas', c:'#0f766e'},
        {l:'UPP',             v:countType('UPP'),          sub:'Ulceras por presion (pers.)', c:'#dc2626'},
        {l:'Pie Equinovaro',  v:countType('EQUINOVARO'),   sub:'Personas atendidas',          c:'#1e6fbf'},
        {l:'Amputados',       v:countType('AMPUTADOS'),    sub:'Personas atendidas',          c:'#7c3aed'}
      ].map(function(k){
        return '<div class="kpi" style="border-left-color:'+k.c+'"><div class="kpi-l">'+k.l+'</div><div class="kpi-v" style="color:'+k.c+'">'+k.v+'</div><div class="kpi-s">'+k.sub+'</div></div>';
      }).join('');
    }

    var bdg = document.getElementById('jesp-bdg');
    if(bdg) bdg.textContent = data.length + ' jornada' + (data.length !== 1 ? 's' : '');
    var navBdg = document.getElementById('bdg-jornadas-esp');
    if(navBdg) navBdg.textContent = all.length;

    var wrap = document.getElementById('jesp-wrap');
    if(!wrap) return;

    var th = '<thead><tr>'
      + '<th style="width:34px"><input type="checkbox" id="jesp-chk-all" onchange="window._jespToggleAll(this.checked)" title="Seleccionar todos para EPIs"></th>'
      + '<th>Tipo de Jornada</th><th>Fecha</th><th>Lugar</th><th>Parroquia</th><th>Municipio</th><th>Personas</th><th>F</th><th>M</th><th>Pacientes EPIs</th><th style="width:140px">Acciones</th>'
      + '</tr></thead>';

    var tb = '';
    if(!data.length){
      tb = '<tbody><tr><td colspan="11" style="text-align:center;padding:32px;color:var(--text3)">Sin jornadas registradas. Usa <strong>Nueva jornada</strong> para comenzar.</td></tr></tbody>';
    } else {
      tb = '<tbody>' + data.map(function(r){
        var pacCount = Array.isArray(r.pacientes) ? r.pacientes.length : 0;
        var checked  = _selectedIds[r.id] ? ' checked' : '';
        return '<tr>'
          + '<td><input type="checkbox" '+checked+' onchange="window._jespToggleOne('+r.id+',this.checked)"></td>'
          + '<td style="font-weight:700;color:var(--accent)">'+esc(r.tipo_jornada||'-')+'</td>'
          + '<td style="white-space:nowrap;font-size:11.5px">'+esc(fd(r.fecha))+'</td>'
          + '<td style="max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(r.lugar||'')+'">'+esc(r.lugar||'-')+'</td>'
          + '<td style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(r.parroquia||'-')+'</td>'
          + '<td>'+esc(r.municipio||'TUCUPITA')+'</td>'
          + '<td>'+nv(r.personas)+'</td>'
          + '<td>'+nv(r.f)+'</td>'
          + '<td>'+nv(r.m)+'</td>'
          + '<td><span class="rec-bdg">'+pacCount+' pac.</span></td>'
          + '<td><div class="td-act">'
          + '<button class="btn btn-secondary btn-sm" onclick="window._jespEdit('+r.id+')">Editar</button>'
          + '<button class="btn btn-danger btn-sm" onclick="window._jespDel('+r.id+')">Eliminar</button>'
          + '</div></td></tr>';
      }).join('') + '</tbody>';
    }
    wrap.innerHTML = '<table class="dt">' + th + tb + '</table>';
    updateEpiCount();
  }

  function updateEpiCount(){
    var n = Object.keys(_selectedIds).filter(function(k){ return _selectedIds[k]; }).length;
    var el = document.getElementById('jesp-sel-count');
    if(el) el.textContent = n + ' seleccionada' + (n !== 1 ? 's' : '');
  }

  function renderPacientesEditor(){
    var box = document.getElementById('je-pac-list');
    if(!box) return;
    if(!_pacRows.length){
      box.innerHTML = '<p style="font-size:11.5px;color:var(--text3);padding:6px 0">Sin pacientes nominales agregados aún (opcional, se usan para el reporte EPIs).</p>';
      return;
    }
    box.innerHTML = _pacRows.map(function(p, idx){
      return '<div class="pac-row">'
        + '<input class="fg-ctrl" style="padding:6px 8px;font-size:12px" placeholder="Nombre completo" value="'+esc(p.nombre||'')+'" oninput="window._jespPacSet('+idx+',\'nombre\',this.value.toUpperCase())">'
        + '<input class="fg-ctrl" style="padding:6px 8px;font-size:12px" placeholder="Cédula" value="'+esc(p.cedula||'')+'" oninput="window._jespPacSet('+idx+',\'cedula\',this.value.toUpperCase())">'
        + '<input class="fg-ctrl" style="padding:6px 8px;font-size:12px" type="number" min="0" placeholder="Edad" value="'+esc(p.edad||'')+'" oninput="window._jespPacSet('+idx+',\'edad\',this.value)">'
        + '<select class="fg-ctrl" style="padding:6px 6px;font-size:12px" onchange="window._jespPacSet('+idx+',\'sexo\',this.value)">'
        + '<option value="F"'+(p.sexo==='F'?' selected':'')+'>F</option>'
        + '<option value="M"'+(p.sexo==='M'?' selected':'')+'>M</option></select>'
        + '<input class="fg-ctrl" style="padding:6px 8px;font-size:12px" placeholder="Diagnóstico / Detalle" value="'+esc(p.diagnostico||'')+'" oninput="window._jespPacSet('+idx+',\'diagnostico\',this.value.toUpperCase())">'
        + '<button type="button" class="btn btn-danger btn-sm" onclick="window._jespPacDel('+idx+')" title="Quitar">✕</button>'
        + '</div>';
    }).join('');
  }

  function buildForm(rec){
    var r = rec || {tipo_jornada:DEFAULT_TIPOS[0], fecha:new Date().toISOString().slice(0,10), municipio:'TUCUPITA', personas:0, f:0, m:0};
    var tipos = getTipos();
    if(r.tipo_jornada && tipos.indexOf(r.tipo_jornada.toUpperCase()) < 0) tipos.push(r.tipo_jornada.toUpperCase());

    return '<div class="fg">'
      + '<div class="fg-group full"><label class="fg-lbl">Tipo de Jornada<span class="req">*</span></label>'
      + '<select class="fg-ctrl" id="je-tipo">'
      + tipos.map(function(t){ return '<option value="'+esc(t)+'"'+(String(r.tipo_jornada||'').toUpperCase()===t?' selected':'')+'>'+esc(t)+'</option>'; }).join('')
      + '</select></div>'
      + '<div class="fg-group"><label class="fg-lbl">Fecha<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="date" id="je-fecha" value="'+esc(r.fecha||'')+'" required></div>'
      + '<div class="fg-group"><label class="fg-lbl">Municipio<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="text" id="je-mun" value="'+esc(r.municipio||'TUCUPITA')+'" oninput="this.value=this.value.toUpperCase()" required></div>'
      + '<div class="fg-group"><label class="fg-lbl">Personas Atendidas<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="number" id="je-pers" min="0" value="'+nv(r.personas)+'" required></div>'
      + '<div class="fg-group"><label class="fg-lbl">Femenino / Masculino</label>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">'
      + '<input class="fg-ctrl" type="number" id="je-f" min="0" placeholder="F" value="'+nv(r.f)+'">'
      + '<input class="fg-ctrl" type="number" id="je-m" min="0" placeholder="M" value="'+nv(r.m)+'">'
      + '</div></div>'
      + '<div class="fg-group full"><label class="fg-lbl">Lugar / Sede<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="text" id="je-lugar" value="'+esc(r.lugar||'')+'" oninput="this.value=this.value.toUpperCase()" required></div>'
      + '<div class="fg-group full"><label class="fg-lbl">Parroquia<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="text" id="je-parr" list="dl-parroquias" value="'+esc(r.parroquia||'')+'" oninput="this.value=this.value.toUpperCase()" required></div>'
      + '<div class="fg-group full"><label class="fg-lbl">Observación</label>'
      + '<input class="fg-ctrl" type="text" id="je-obs" value="'+esc(r.observacion||'')+'" oninput="this.value=this.value.toUpperCase()"></div>'
      + '<div class="fg-group full" style="border-top:1px solid var(--border);padding-top:10px;margin-top:4px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'
      + '<span class="fg-lbl">Pacientes / Ítems para el EPIs</span>'
      + '<button type="button" class="btn btn-secondary btn-sm" onclick="window._jespPacAdd()">+ Agregar paciente</button>'
      + '</div>'
      + '<div id="je-pac-list"></div>'
      + '</div></div>';
  }

  function openAdd(){
    _editId = null;
    _pacRows = [];
    setModalFooterVisible(true);
    modalSaveHandler = save;
    document.getElementById('m-title').textContent = 'Nueva Jornada Especial';
    document.getElementById('m-sub').textContent   = 'UPP, Pie Equinovaro, Amputados o jornada extra';
    document.getElementById('m-body').innerHTML    = buildForm(null);
    renderPacientesEditor();
    document.getElementById('modal').classList.add('open');
  }

  function openEdit(id){
    var rec = (DB.jornadas_especiales || []).find(function(r){ return Number(r.id) === Number(id); });
    if(!rec){ showToast('Jornada no encontrada', 'err'); return; }
    _editId = rec.id;
    _pacRows = Array.isArray(rec.pacientes) ? JSON.parse(JSON.stringify(rec.pacientes)) : [];
    setModalFooterVisible(true);
    modalSaveHandler = save;
    document.getElementById('m-title').textContent = 'Editar Jornada #' + rec.id;
    document.getElementById('m-sub').textContent   = rec.tipo_jornada || '';
    document.getElementById('m-body').innerHTML    = buildForm(rec);
    renderPacientesEditor();
    document.getElementById('modal').classList.add('open');
  }

  function save(){
    var gv = function(id){ var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    var tipo  = gv('je-tipo').toUpperCase();
    var fecha = gv('je-fecha');
    var mun   = gv('je-mun').toUpperCase() || 'TUCUPITA';
    var lugar = gv('je-lugar').toUpperCase();
    var parr  = gv('je-parr').toUpperCase();
    if(!tipo || !fecha || !lugar || !parr){
      showToast('Tipo, fecha, lugar y parroquia son obligatorios', 'err');
      return;
    }
    var cleanPacs = _pacRows.filter(function(p){ return (p.nombre||'').trim() !== ''; }).map(function(p){
      return {
        nombre: (p.nombre||'').trim().toUpperCase(),
        cedula: (p.cedula||'').trim().toUpperCase(),
        edad: Number(p.edad)||0,
        sexo: p.sexo || 'F',
        diagnostico: (p.diagnostico||'').trim().toUpperCase()
      };
    });

    var rec = {
      tipo_jornada: tipo, fecha: fecha, municipio: mun, lugar: lugar, parroquia: parr,
      personas: Number(gv('je-pers')) || 0,
      f: Number(gv('je-f')) || 0,
      m: Number(gv('je-m')) || 0,
      observacion: gv('je-obs').toUpperCase(),
      pacientes: cleanPacs,
      modificado_por: currentUserName || '-',
      modificado_en: new Date().toISOString()
    };

    var targetId = _editId;
    closeModal();
    showToast('Guardando jornada...');

    if(targetId !== null){
      actualizarRegistro('jornadas_especiales', targetId, rec, function(ok, err){
        if(!ok){ showToast('Error: ' + (err || '?'), 'err'); return; }
        var idx = (DB.jornadas_especiales || []).findIndex(function(r){ return r.id === targetId; });
        if(idx >= 0){ rec.id = targetId; DB.jornadas_especiales[idx] = Object.assign({}, DB.jornadas_especiales[idx], rec); }
        logAudit('EDITAR', 'Jornadas Especiales', tipo + ' #' + targetId);
        showToast('Jornada actualizada');
        renderJornadasEsp();
      });
    } else {
      rec.creado_por = currentUserName || '-';
      rec.creado_en  = new Date().toISOString();
      insertarRegistro('jornadas_especiales', rec, function(newRec, err){
        if(!newRec){ showToast('Error: ' + (err || '?'), 'err'); return; }
        if(!DB.jornadas_especiales) DB.jornadas_especiales = [];
        DB.jornadas_especiales.push(newRec);
        logAudit('AGREGAR', 'Jornadas Especiales', tipo + ' #' + newRec.id);
        showToast('Jornada agregada');
        renderJornadasEsp();
        updateBadges();
      });
    }
  }

  function getSelectedEpiData(){
    var filtered = getFiltered();
    var ids = Object.keys(_selectedIds).filter(function(k){ return _selectedIds[k]; }).map(Number);
    var chosen = ids.length ? filtered.filter(function(r){ return ids.indexOf(r.id) >= 0; }) : filtered;
    var cols = [
      {id:'epi-col-fecha', key:'fecha',     lbl:'Fecha'},
      {id:'epi-col-tipo',  key:'tipo',      lbl:'Tipo / Jornada'},
      {id:'epi-col-lugar', key:'lugar',     lbl:'Lugar / Parroquia'},
      {id:'epi-col-pac',   key:'paciente',  lbl:'Paciente'},
      {id:'epi-col-ced',   key:'cedula',    lbl:'Cedula'},
      {id:'epi-col-edad',  key:'edad',      lbl:'Edad'},
      {id:'epi-col-sexo',  key:'sexo',      lbl:'Sexo'},
      {id:'epi-col-diag',  key:'diag',      lbl:'Diagnostico / Resumen'}
    ].filter(function(c){
      var el = document.getElementById(c.id);
      return !el || el.checked;
    });

    var rows = [];
    chosen.forEach(function(r){
      var pacs = (Array.isArray(r.pacientes) && r.pacientes.length) ? r.pacientes : [null];
      pacs.forEach(function(p){
        var map = {
          fecha: fd(r.fecha),
          tipo: r.tipo_jornada || '-',
          lugar: (r.lugar || '-') + (r.parroquia ? ' (' + r.parroquia + ')' : ''),
          paciente: p ? (p.nombre || '-') : 'Resumen actividad (' + nv(r.personas) + ' pers.)',
          cedula: p ? (p.cedula || '-') : '-',
          edad: p ? (p.edad ? p.edad + ' a' : '-') : '-',
          sexo: p ? (p.sexo || '-') : ('F:' + nv(r.f) + ' M:' + nv(r.m)),
          diag: p ? (p.diagnostico || '-') : (r.observacion || 'Atencion grupal')
        };
        rows.push(cols.map(function(c){ return map[c.key]; }));
      });
    });
    return { headers: cols.map(function(c){ return c.lbl; }), rows: rows, count: chosen.length };
  }

  function exportEpiPDF(){
    var epi = getSelectedEpiData();
    if(!epi.rows.length){ showToast('No hay datos para el EPIs', 'err'); return; }
    var doc = new jspdf.jsPDF({orientation:'landscape', unit:'mm', format:'a4'});
    doc.setFillColor(15,118,110); doc.rect(0,0,297,22,'F');
    doc.setTextColor(255,255,255); doc.setFontSize(8);
    doc.text('Direccion Estadal de Salud Integral para Personas con Discapacidad', 148, 8, {align:'center'});
    doc.setFontSize(11); doc.text('REPORTE EPIs - ACTIVIDADES Y PACIENTES 2026', 148, 16, {align:'center'});
    doc.setTextColor(0,0,0); doc.setFontSize(7);
    doc.text('Jornadas incluidas: '+epi.count+' | Generado: '+new Date().toLocaleString('es-VE'), 287, 26, {align:'right'});
    doc.autoTable({
      startY:29,
      head:[epi.headers],
      body:epi.rows,
      theme:'grid',
      headStyles:{fillColor:[15,118,110],textColor:255,fontSize:7.5,fontStyle:'bold'},
      bodyStyles:{fontSize:7.5,cellPadding:2.3},
      margin:{left:7,right:7}
    });
    doc.save('reporte_epis_desipcd_2026.pdf');
    showToast('Reporte EPIs (PDF) generado');
  }

  function exportEpiCSV(){
    var epi = getSelectedEpiData();
    if(!epi.rows.length){ showToast('No hay datos para el EPIs', 'err'); return; }
    downloadCSV('reporte_epis_desipcd_2026.csv', epi.headers, epi.rows);
  }

  window._jespRender    = renderJornadasEsp;
  window._jespAdd       = openAdd;
  window._jespEdit      = openEdit;
  window._jespDel       = function(id){ confirmDelete(id, 'jornadas_especiales'); };
  window._jespAddTipo   = addExtraTipo;
  window._jespEpiPDF    = exportEpiPDF;
  window._jespEpiCSV    = exportEpiCSV;
  window._jespToggleOne = function(id, chk){ _selectedIds[id] = !!chk; updateEpiCount(); };
  window._jespToggleAll = function(chk){
    getFiltered().forEach(function(r){ _selectedIds[r.id] = !!chk; });
    renderJornadasEsp();
  };
  window._jespPacAdd    = function(){ _pacRows.push({nombre:'',cedula:'',edad:'',sexo:'F',diagnostico:''}); renderPacientesEditor(); };
  window._jespPacDel    = function(idx){ _pacRows.splice(idx, 1); renderPacientesEditor(); };
  window._jespPacSet    = function(idx, k, v){ if(_pacRows[idx]) _pacRows[idx][k] = v; };
})();
