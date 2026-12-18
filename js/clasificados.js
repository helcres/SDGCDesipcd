// ═══════════════════════════════════════════════════════════════════════════════
// MÓDULO: CLASIFICADOS Y CALIFICADOS — SDGC DESIPcD 2026
// ═══════════════════════════════════════════════════════════════════════════════

(function(){
  var _editId      = null;
  var clasSortKey  = 'id';
  var clasSortDir  = 'asc';
  var clasPage     = 1;
  var clasPageSize = 25;

  function renderKPIs(allData){
    var data = allData || DB.clasificados || [];
    var totF = 0, totM = 0, tipos = {};
    data.forEach(function(r){
      if(r.sexo === 'F') totF++;
      else if(r.sexo === 'M') totM++;
      var t = (r.discapacidad || '').trim() || 'Sin datos';
      tipos[t] = (tipos[t] || 0) + 1;
    });
    var topArr  = Object.keys(tipos).sort(function(a,b){ return tipos[b] - tipos[a]; });
    var topTipo = topArr.length ? topArr[0] : '—';
    var el = document.getElementById('clas-kpis');
    if(el){
      var kpis = [
        {l:'Total Clasificados', v:data.length, sub:'Registros nominales', c:'#c026d3'},
        {l:'Femenino',           v:totF,        sub:(data.length?Math.round(totF/data.length*100):0)+'% del padrón', c:'#1e6fbf'},
        {l:'Masculino',          v:totM,        sub:(data.length?Math.round(totM/data.length*100):0)+'% del padrón', c:'#059669'},
        {l:'Tipo predominante',  v:topTipo,     sub:(tipos[topTipo]||0)+' registros', c:'#d97706'}
      ];
      el.innerHTML = kpis.map(function(k){
        var fs = typeof k.v === 'number' ? '26px' : '15px';
        return '<div class="kpi" style="border-left-color:'+k.c+'">'
          + '<div class="kpi-l">'+k.l+'</div>'
          + '<div class="kpi-v" style="color:'+k.c+';font-size:'+fs+';overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(k.v)+'">'+esc(k.v)+'</div>'
          + '<div class="kpi-s">'+esc(k.sub)+'</div></div>';
      }).join('');
    }
    var bdg = document.getElementById('bdg-clas');
    if(bdg) bdg.textContent = (DB.clasificados || []).length;
  }

  function getFilteredData(){
    var allData = (DB.clasificados || []).slice();
    var srch = ((document.getElementById('clas-srch') || {}).value || '').trim().toLowerCase();
    var parr = ((document.getElementById('clas-parr-sel') || {}).value || '');
    var sexo = ((document.getElementById('clas-sexo-sel') || {}).value || '');

    var data = allData.filter(function(r){
      if(parr && normalizeParroquia(r.parroquia) !== parr) return false;
      if(sexo && String(r.sexo || '').toUpperCase() !== sexo) return false;
      if(srch && Object.values(r).join(' ').toLowerCase().indexOf(srch) < 0) return false;
      return true;
    });

    if(clasSortKey){
      var dir = clasSortDir === 'asc' ? 1 : -1;
      data.sort(function(a, b){
        if(clasSortKey === 'id' || clasSortKey === 'edad'){
          return ((Number(a[clasSortKey])||0) - (Number(b[clasSortKey])||0)) * dir;
        }
        if(clasSortKey === 'porcentaje'){
          var pa = parseFloat(String(a.porcentaje||'').replace('%','')) || 0;
          var pb = parseFloat(String(b.porcentaje||'').replace('%','')) || 0;
          return (pa - pb) * dir;
        }
        return String(a[clasSortKey] || '').localeCompare(String(b[clasSortKey] || ''), 'es') * dir;
      });
    }
    return data;
  }

  function toggleSort(key){
    if(!key) return;
    if(clasSortKey === key){
      clasSortDir = clasSortDir === 'asc' ? 'desc' : 'asc';
    } else {
      clasSortKey = key;
      clasSortDir = (key === 'edad' || key === 'porcentaje') ? 'desc' : 'asc';
    }
    clasPage = 1;
    renderTable();
  }

  function renderTable(){
    var data = getFilteredData();
    var bdg = document.getElementById('clas-bdg');
    if(bdg) bdg.textContent = data.length + ' registro' + (data.length !== 1 ? 's' : '');

    var total = data.length;
    var pageSize = clasPageSize > 0 ? clasPageSize : (total || 1);
    var totalPages = Math.max(1, Math.ceil(total / pageSize));
    if(clasPage > totalPages) clasPage = totalPages;
    if(clasPage < 1) clasPage = 1;
    var startIdx = (clasPage - 1) * pageSize;
    var pageRows = clasPageSize > 0 ? data.slice(startIdx, startIdx + pageSize) : data;

    var cols = [
      {l:'N',           k:null},
      {l:'Nombre',      k:'nombre'},
      {l:'Edad',        k:'edad'},
      {l:'Sexo',        k:'sexo'},
      {l:'Cedula',      k:'cedula'},
      {l:'Discapacidad',k:'discapacidad'},
      {l:'%',           k:'porcentaje'},
      {l:'Comunidad',   k:'comunidad'},
      {l:'Parroquia',   k:'parroquia'},
      {l:'Fecha Nac',   k:'fecha'}
    ];
    var th = cols.map(function(c){
      if(!c.k) return '<th>'+c.l+'</th>';
      var active = clasSortKey === c.k;
      var arrow  = active ? (clasSortDir === 'asc' ? '▲' : '▼') : '⇅';
      return '<th class="sortable'+(active?' sort-active':'')+'" onclick="window._clasSort(\''+c.k+'\')">'+c.l+'<span class="sort-ind">'+arrow+'</span></th>';
    }).join('') + '<th style="width:215px">Acciones</th>';

    var tbody = '';
    if(!pageRows.length){
      tbody = '<tr><td colspan="'+(cols.length+1)+'" style="text-align:center;padding:34px;color:var(--text3)">Sin registros que coincidan con el filtro</td></tr>';
    } else {
      pageRows.forEach(function(r, i){
        var rid = r.id;
        var isF = r.sexo === 'F';
        var sexBg = isF ? '#dbeafe' : '#d1fae5';
        var sexCo = isF ? '#1e40af' : '#065f46';
        tbody += '<tr>'
          + '<td>'+(startIdx + i + 1)+'</td>'
          + '<td style="max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500" title="'+esc(r.nombre||'')+'">'+esc(r.nombre||'-')+'</td>'
          + '<td>'+esc(r.edad||'-')+'</td>'
          + '<td><span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:'+sexBg+';color:'+sexCo+'">'+esc(r.sexo||'-')+'</span></td>'
          + '<td style="font-family:var(--mono);font-size:11px">'+esc(r.cedula||'-')+'</td>'
          + '<td style="max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(r.discapacidad||'')+'">'+esc(r.discapacidad||'-')+'</td>'
          + '<td>'+esc(r.porcentaje||'-')+'</td>'
          + '<td style="max-width:115px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(r.comunidad||'')+'">'+esc(r.comunidad||'-')+'</td>'
          + '<td style="max-width:145px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(r.parroquia||'')+'">'+esc(r.parroquia||'-')+'</td>'
          + '<td style="font-size:11px;white-space:nowrap">'+esc(fd(r.fecha))+'</td>'
          + '<td><div class="td-act">'
          + (r.pdf_url ? '<button class="btn btn-sm" style="background:#c026d318;color:#c026d3;border:1px solid #c026d344" onclick="openPDFViewer(\''+esc(r.pdf_url)+'\',\''+esc(r.nombre||'Clasificado PDF')+'\')" title="Ver PDF adjunto">PDF</button>' : '')
          + '<button class="btn btn-secondary btn-sm" onclick="window._clasView('+rid+')" title="Ver ficha completa">Ver</button>'
          + '<button class="btn btn-secondary btn-sm" onclick="window._clasEdit('+rid+')">Editar</button>'
          + '<button class="btn btn-danger btn-sm" onclick="window._clasDel('+rid+')">Eliminar</button>'
          + '</div></td></tr>';
      });
    }
    var el = document.getElementById('clas-wrap');
    if(el) el.innerHTML = '<table class="dt"><thead><tr>'+th+'</tr></thead><tbody>'+tbody+'</tbody></table>';

    var pager = document.getElementById('clas-pager');
    if(pager){
      var fromN = total ? (startIdx + 1) : 0;
      var toN   = Math.min(startIdx + pageRows.length, total);
      pager.innerHTML = '<span>Mostrando <strong>'+fromN+'–'+toN+'</strong> de <strong>'+total+'</strong></span>'
        + '<div class="pager-ctrls">'
        + '<select class="sel-ctrl" style="padding:4px 26px 4px 8px;font-size:11.5px" onchange="window._clasPageSize(this.value)">'
        + [25,50,100,0].map(function(n){ return '<option value="'+n+'"'+(clasPageSize===n?' selected':'')+'>'+(n===0?'Todos':n+' / pág.')+'</option>'; }).join('')
        + '</select>'
        + '<button class="btn btn-secondary btn-sm" '+(clasPage<=1?'disabled':'')+' onclick="window._clasPage('+(clasPage-1)+')">Anterior</button>'
        + '<span style="font-size:11.5px;padding:0 4px">Pág. '+clasPage+' / '+totalPages+'</span>'
        + '<button class="btn btn-secondary btn-sm" '+(clasPage>=totalPages?'disabled':'')+' onclick="window._clasPage('+(clasPage+1)+')">Siguiente</button>'
        + '</div>';
    }
    renderKPIs(data);
  }

  function calcAge(dateStr){
    if(!dateStr) return '';
    var parts = String(dateStr).split('-');
    if(parts.length !== 3) return '';
    var y = parseInt(parts[0],10), m = parseInt(parts[1],10) - 1, d = parseInt(parts[2],10);
    if(isNaN(y) || isNaN(m) || isNaN(d)) return '';
    var today = new Date();
    var age = today.getFullYear() - y;
    var md = today.getMonth() - m;
    if(md < 0 || (md === 0 && today.getDate() < d)) age--;
    return (age >= 0 && age <= 130) ? age : '';
  }

  function buildForm(rec){
    var r = rec || {};
    function row(id, lbl, val, type, req, full, listId){
      val = (val === undefined || val === null) ? '' : val;
      var cls = 'fg-group' + (full ? ' full' : '');
      var listAttr = listId ? ' list="'+listId+'"' : '';
      var inp;
      if(type === 'porc'){
        var pval = String(val).replace('%','');
        inp = '<div style="position:relative">'
          + '<input class="fg-ctrl" type="number" id="cf-'+id+'" min="0" max="100" value="'+esc(pval)+'" style="padding-right:30px"'
          + ' oninput="if(this.value!==\'\'){this.value=Math.min(100,Math.max(0,parseInt(this.value,10)||0));}" placeholder="0">'
          + '<span style="position:absolute;right:10px;top:50%;transform:translateY(-50%);font-weight:700;color:var(--text2)">%</span></div>';
      } else if(type === 'sexo'){
        var sv2 = String(val).toUpperCase();
        inp = '<select class="fg-ctrl" id="cf-'+id+'" required>'
          + '<option value="">-- Seleccionar --</option>'
          + '<option value="F"'+(sv2==='F'?' selected':'')+'>F - Femenino</option>'
          + '<option value="M"'+(sv2==='M'?' selected':'')+'>M - Masculino</option></select>';
      } else {
        inp = '<input class="fg-ctrl" type="'+(type||'text')+'" id="cf-'+id+'" value="'+esc(String(val))+'"'+listAttr
          + (type === 'text' ? ' oninput="this.value=this.value.toUpperCase()"' : '')
          + (id === 'fecha' ? ' onchange="window._clasAgeSync(this.value)"' : '')
          + (req ? ' required' : '')
          + (type === 'number' ? ' min="0"' : '') + '>';
      }
      return '<div class="'+cls+'"><label class="fg-lbl">'+lbl+(req?'<span class="req">*</span>':'')+'</label>'+inp+'</div>';
    }
    return '<div class="fg">'
      + row('nombre',       'Nombres y Apellidos',     r.nombre,       'text',   true,  true)
      + row('cedula',       'Cedula / Documento',      r.cedula,       'text',   true)
      + row('fecha',        'Fecha de Nacimiento',     r.fecha,        'date')
      + row('edad',         'Edad',                    r.edad,         'number', true)
      + row('sexo',         'Sexo (M / F)',            r.sexo,         'sexo',   true)
      + row('discapacidad', 'Tipo de Discapacidad',    r.discapacidad, 'text',   true,  true, 'dl-discapacidades')
      + row('porcentaje',   'Porcentaje Discapacidad', r.porcentaje,   'porc')
      + row('telefono',     'Telefono',                r.telefono,     'text')
      + row('direccion',    'Direccion',               r.direccion,    'text',   false, true)
      + row('comunidad',    'Comunidad',               r.comunidad,    'text')
      + row('parroquia',    'Parroquia',               r.parroquia,    'text',   true,  false, 'dl-parroquias')
      + '<div class="fg-group full"><label class="fg-lbl">PDF de Respaldo / Ficha (opcional)</label>'
      + '<input class="fg-ctrl" type="file" id="cf-pdf" accept="application/pdf">'
      + (r.pdf_nombre ? '<div style="font-size:11px;color:var(--accent);margin-top:3px">Actual: ' + esc(r.pdf_nombre) + '</div>' : '')
      + '</div>'
      + '</div>';
  }

  function openView(id){
    var rec = (DB.clasificados || []).find(function(r){ return Number(r.id) === Number(id); });
    if(!rec){ showToast('Registro no encontrado', 'err'); return; }
    setModalFooterVisible(false);
    modalSaveHandler = null;
    document.getElementById('m-title').textContent = 'Ficha de Persona con Discapacidad';
    document.getElementById('m-sub').textContent   = 'Registro #' + rec.id + ' — ' + (rec.nombre || '');

    var item = function(k, v, full){
      return '<div class="detail-item'+(full?' full':'')+'"><div class="detail-k">'+esc(k)+'</div><div class="detail-v">'+esc(v || '—')+'</div></div>';
    };
    var metaCreado = rec.creado_por ? (rec.creado_por + (rec.creado_en ? ' (' + new Date(rec.creado_en).toLocaleString('es-VE') + ')' : '')) : '—';
    var metaMod    = rec.modificado_por ? (rec.modificado_por + (rec.modificado_en ? ' (' + new Date(rec.modificado_en).toLocaleString('es-VE') + ')' : '')) : '—';

    document.getElementById('m-body').innerHTML = '<div class="detail-grid">'
      + item('Nombres y Apellidos', rec.nombre, true)
      + item('Cédula / Documento', rec.cedula)
      + item('Sexo / Edad', (rec.sexo === 'F' ? 'Femenino' : rec.sexo === 'M' ? 'Masculino' : (rec.sexo||'—')) + ' · ' + (rec.edad ? rec.edad + ' años' : '—'))
      + item('Fecha de Nacimiento', fd(rec.fecha))
      + item('Teléfono(s)', rec.telefono)
      + item('Tipo de Discapacidad', rec.discapacidad)
      + item('Porcentaje', rec.porcentaje)
      + item('Dirección', rec.direccion, true)
      + item('Comunidad', rec.comunidad)
      + item('Parroquia', rec.parroquia)
      + item('Registrado por', metaCreado)
      + item('Última modificación', metaMod)
      + '</div>'
      + '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;flex-wrap:wrap">'
      + (rec.pdf_url ? '<button class="btn btn-secondary" onclick="openPDFViewer(\''+esc(rec.pdf_url)+'\',\''+esc(rec.nombre||'Clasificado PDF')+'\')">Ver PDF</button>' : '')
      + '<button class="btn btn-secondary" onclick="closeModal()">Cerrar</button>'
      + '<button class="btn btn-primary" style="background:#c026d3" onclick="window._clasEdit('+rec.id+')">Editar ficha</button>'
      + '</div>';
    document.getElementById('modal').classList.add('open');
  }

  function getVal(id){
    var el = document.getElementById('cf-' + id);
    return el ? el.value.trim() : '';
  }

  function openAdd(){
    _editId = null;
    setModalFooterVisible(true);
    modalSaveHandler = save;
    document.getElementById('m-title').textContent = 'Nuevo Clasificado / Calificado';
    document.getElementById('m-sub').textContent   = 'Registro nominal individual de PcD';
    document.getElementById('m-body').innerHTML    = buildForm(null);
    document.getElementById('modal').classList.add('open');
  }

  function openEdit(id){
    var rec = (DB.clasificados || []).find(function(r){ return Number(r.id) === Number(id); });
    if(!rec){ showToast('Registro no encontrado', 'err'); return; }
    _editId = rec.id;
    setModalFooterVisible(true);
    modalSaveHandler = save;
    document.getElementById('m-title').textContent = 'Editar clasificado #' + rec.id;
    document.getElementById('m-sub').textContent   = rec.nombre || '';
    document.getElementById('m-body').innerHTML    = buildForm(rec);
    document.getElementById('modal').classList.add('open');
  }

  function save(){
    var nombre = getVal('nombre').toUpperCase();
    var cedula = getVal('cedula').toUpperCase();
    var edad   = Number(getVal('edad')) || 0;
    var sexo   = getVal('sexo').toUpperCase();
    var disc   = getVal('discapacidad').toUpperCase();
    var parr   = getVal('parroquia').toUpperCase();
    if(!nombre || !cedula || !sexo || !disc || !parr){
      showToast('Nombre, cédula, sexo, discapacidad y parroquia son requeridos', 'err');
      return;
    }
    var fileInput = document.getElementById('cf-pdf');
    var file = (fileInput && fileInput.files && fileInput.files[0]) ? fileInput.files[0] : null;
    var targetId = _editId;
    var existing = targetId !== null ? (DB.clasificados || []).find(function(r){ return r.id === targetId; }) : null;

    var rec = {
      nombre:nombre, cedula:cedula, edad:edad, sexo:sexo, discapacidad:disc,
      porcentaje: (getVal('porcentaje') ? getVal('porcentaje').replace('%','') + '%' : ''),
      telefono:   getVal('telefono'),
      direccion:  getVal('direccion').toUpperCase(),
      comunidad:  getVal('comunidad').toUpperCase(),
      parroquia:  parr,
      fecha:      getVal('fecha') || null,
      pdf_url:    existing ? (existing.pdf_url || '') : '',
      pdf_nombre: existing ? (existing.pdf_nombre || '') : '',
      modificado_por: currentUserName || '-',
      modificado_en:  new Date().toISOString()
    };

    closeModal();

    function persistRecord(){
      showToast('Guardando...');
      if(targetId !== null){
        actualizarRegistro('clasificados', targetId, rec, function(ok, err){
          if(!ok){ showToast('Error: ' + (err || '?'), 'err'); return; }
          var idx = (DB.clasificados || []).findIndex(function(r){ return r.id === targetId; });
          if(idx >= 0){
            rec.id = targetId;
            DB.clasificados[idx] = Object.assign({}, DB.clasificados[idx], rec);
          }
          logAudit('EDITAR', 'Clasificados', '#' + targetId + ' ' + nombre);
          showToast('Registro actualizado');
          renderTable();
        });
      } else {
        rec.creado_por = currentUserName || '-';
        rec.creado_en  = new Date().toISOString();
        insertarRegistro('clasificados', rec, function(newRec, err){
          if(!newRec){ showToast('Error: ' + (err || '?'), 'err'); return; }
          if(!DB.clasificados) DB.clasificados = [];
          DB.clasificados.push(newRec);
          NEXT_ID.clasificados = newRec.id + 1;
          logAudit('AGREGAR', 'Clasificados', '#' + newRec.id + ' ' + nombre);
          showToast('Registro agregado');
          renderTable();
          if(currentView === 'dashboard') renderDashboard();
        });
      }
    }

    if(file){
      showToast('Subiendo PDF...');
      uploadPDFToStorage('clasificados', file, function(up, upErr){
        if(upErr){ showToast('PDF no subido: ' + upErr, 'err'); return; }
        rec.pdf_url = up.url;
        rec.pdf_nombre = up.name;
        persistRecord();
      });
    } else {
      persistRecord();
    }
  }

  function exportClasPDF(){
    var data = getFilteredData();
    var doc = new jspdf.jsPDF({orientation:'landscape', unit:'mm', format:'a4'});
    doc.setFillColor(192,38,211); doc.rect(0,0,297,22,'F');
    doc.setTextColor(255,255,255); doc.setFontSize(8);
    doc.text('Direccion Estadal de Salud Integral para Personas con Discapacidad', 148, 8, {align:'center'});
    doc.setFontSize(11); doc.text('REGISTRO PcD CLASIFICADAS Y CALIFICADAS 2026', 148, 16, {align:'center'});
    doc.setTextColor(0,0,0); doc.setFontSize(7);
    doc.text('Total: '+data.length+' personas | Generado: '+new Date().toLocaleString('es-VE')+' | Usuario: '+(currentUserName||''), 287, 26, {align:'right'});
    doc.autoTable({
      startY:29,
      head:[['N','Nombre','Edad','Sexo','Cedula','Discapacidad','%','Telefono','Comunidad','Parroquia','Fecha Nac']],
      body:data.map(function(r,i){
        return [i+1, r.nombre||'-', r.edad||'-', r.sexo||'-', r.cedula||'-', r.discapacidad||'-', r.porcentaje||'-', r.telefono||'-', r.comunidad||'-', r.parroquia||'-', fd(r.fecha)];
      }),
      theme:'grid',
      headStyles:{fillColor:[192,38,211],textColor:255,fontSize:7.5,fontStyle:'bold'},
      bodyStyles:{fontSize:7,cellPadding:2},
      alternateRowStyles:{fillColor:[253,244,255]},
      margin:{left:6,right:6}
    });
    doc.save('clasificados_2026.pdf');
  }

  function exportClasCSV(){
    var data = getFilteredData();
    var headers = ['N','Nombre','Edad','Sexo','Cedula','Discapacidad','Porcentaje','Telefono','Direccion','Comunidad','Parroquia','Fecha Nacimiento'];
    var rows = data.map(function(r,i){
      return [i+1, r.nombre||'', r.edad||'', r.sexo||'', r.cedula||'', r.discapacidad||'', r.porcentaje||'', r.telefono||'', r.direccion||'', r.comunidad||'', r.parroquia||'', fd(r.fecha)];
    });
    downloadCSV('clasificados_2026.csv', headers, rows);
  }

  function clearFilters(){
    var s = document.getElementById('clas-srch');     if(s) s.value = '';
    var p = document.getElementById('clas-parr-sel'); if(p) p.value = '';
    var x = document.getElementById('clas-sexo-sel'); if(x) x.value = '';
    clasPage = 1;
    renderTable();
  }

  window._clasView     = openView;
  window._clasEdit     = openEdit;
  window._clasDel      = function(id){ confirmDelete(id, 'clasificados'); };
  window._clasRender   = renderTable;
  window._clasSort     = toggleSort;
  window._clasPage     = function(p){ clasPage = p; renderTable(); };
  window._clasPageSize = function(sz){ clasPageSize = Number(sz) || 0; clasPage = 1; renderTable(); };
  window._clasClear    = clearFilters;
  window._clasAgeSync  = function(val){
    var age = calcAge(val);
    var el = document.getElementById('cf-edad');
    if(el && age !== '') el.value = age;
  };

  window.addEventListener('load', function(){
    var btnAdd = document.getElementById('btn-clas-add'); if(btnAdd) btnAdd.addEventListener('click', openAdd);
    var btnPdf = document.getElementById('btn-clas-pdf'); if(btnPdf) btnPdf.addEventListener('click', exportClasPDF);
    var btnCsv = document.getElementById('btn-clas-csv'); if(btnCsv) btnCsv.addEventListener('click', exportClasCSV);
    var srch   = document.getElementById('clas-srch');    if(srch)   srch.addEventListener('input', function(){ clasPage = 1; renderTable(); });
    var parr   = document.getElementById('clas-parr-sel');if(parr)   parr.addEventListener('change', function(){ clasPage = 1; renderTable(); });
    var sexo   = document.getElementById('clas-sexo-sel');if(sexo)   sexo.addEventListener('change', function(){ clasPage = 1; renderTable(); });
  });
})();
