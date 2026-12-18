// ═══════════════════════════════════════════════════════════════════════════════
// MÓDULO: CONTROL DE OFICIOS — SDGC DESIPcD 2026
// ═══════════════════════════════════════════════════════════════════════════════

(function(){
  var _editId = null;

  function getFilteredOficios(){
    var all  = (DB.oficios || []).slice();
    var q    = ((document.getElementById('ofi-srch') || {}).value || '').trim().toLowerCase();
    var tipo = ((document.getElementById('ofi-tipo-sel') || {}).value || '');
    return all.filter(function(r){
      if(tipo && String(r.tipo || '').toUpperCase() !== tipo) return false;
      if(q){
        var hay = [r.codigo, r.asunto, r.destinatario, r.observacion, r.fecha, r.tipo].join(' ').toLowerCase();
        if(hay.indexOf(q) < 0) return false;
      }
      return true;
    }).sort(function(a, b){ return (b.id || 0) - (a.id || 0); });
  }

  function renderOficios(){
    var all  = DB.oficios || [];
    var data = getFilteredOficios();

    var totEnv = all.filter(function(r){ return r.tipo === 'ENVIADO'; }).length;
    var totRec = all.filter(function(r){ return r.tipo === 'RECIBIDO'; }).length;
    var totPdf = all.filter(function(r){ return !!r.pdf_url; }).length;

    var kpiEl = document.getElementById('ofi-kpis');
    if(kpiEl){
      kpiEl.innerHTML = [
        {l:'Total Oficios',  v:all.length, sub:'Registrados en sistema', c:'#1e6fbf'},
        {l:'Enviados',       v:totEnv,     sub:'Emitidos por DESIPcD',   c:'#059669'},
        {l:'Recibidos',      v:totRec,     sub:'Correspondencia entrante', c:'#d97706'},
        {l:'Con PDF adjunto',v:totPdf,     sub:'Digitalizados en Supabase', c:'#7c3aed'}
      ].map(function(k){
        return '<div class="kpi" style="border-left-color:'+k.c+'"><div class="kpi-l">'+k.l+'</div><div class="kpi-v" style="color:'+k.c+'">'+k.v+'</div><div class="kpi-s">'+k.sub+'</div></div>';
      }).join('');
    }

    var bdg = document.getElementById('ofi-bdg');
    if(bdg) bdg.textContent = data.length + ' oficio' + (data.length !== 1 ? 's' : '');
    var navBdg = document.getElementById('bdg-oficios');
    if(navBdg) navBdg.textContent = all.length;

    var wrap = document.getElementById('ofi-wrap');
    if(!wrap) return;

    var th = '<thead><tr><th>Código</th><th>Fecha</th><th>Tipo</th><th>Destinatario / Remitente</th><th>Asunto</th><th>PDF</th><th style="width:140px">Acciones</th></tr></thead>';
    var tb = '';
    if(!data.length){
      tb = '<tbody><tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text3)">No hay oficios que coincidan con la búsqueda</td></tr></tbody>';
    } else {
      tb = '<tbody>' + data.map(function(r){
        var isEnv = r.tipo === 'ENVIADO';
        var tBadge = '<span class="'+(isEnv?'ab-add':'ab-edit')+'">'+esc(r.tipo||'ENVIADO')+'</span>';
        var pdfBtn = r.pdf_url
          ? '<button class="btn btn-secondary btn-sm" onclick="openPDFViewer(\''+esc(r.pdf_url)+'\',\''+esc('Oficio ' + (r.codigo||''))+'\')">Ver PDF</button>'
          : '<span style="color:var(--text3);font-size:11px">Sin PDF</span>';
        return '<tr>'
          + '<td style="font-family:var(--mono);font-weight:700;color:var(--accent);white-space:nowrap">'+esc(r.codigo||'-')+'</td>'
          + '<td style="white-space:nowrap;font-size:11.5px">'+esc(fd(r.fecha))+'</td>'
          + '<td>'+tBadge+'</td>'
          + '<td style="max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(r.destinatario||'')+'">'+esc(r.destinatario||'-')+'</td>'
          + '<td style="max-width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(r.asunto||'')+'">'+esc(r.asunto||'-')+'</td>'
          + '<td>'+pdfBtn+'</td>'
          + '<td><div class="td-act">'
          + '<button class="btn btn-secondary btn-sm" onclick="window._ofiEdit('+r.id+')">Editar</button>'
          + '<button class="btn btn-danger btn-sm" onclick="window._ofiDel('+r.id+')">Eliminar</button>'
          + '</div></td></tr>';
      }).join('') + '</tbody>';
    }
    wrap.innerHTML = '<table class="dt">' + th + tb + '</table>';
  }

  function buildForm(rec){
    var r = rec || {tipo:'ENVIADO', fecha:new Date().toISOString().slice(0,10)};
    return '<div class="fg">'
      + '<div class="fg-group"><label class="fg-lbl">Código del Oficio<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="text" id="of-codigo" value="'+esc(r.codigo||'')+'" placeholder="Ej: OF-2026-001" style="font-family:var(--mono)" oninput="this.value=this.value.toUpperCase()" required></div>'
      + '<div class="fg-group"><label class="fg-lbl">Fecha<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="date" id="of-fecha" value="'+esc(r.fecha||'')+'" required></div>'
      + '<div class="fg-group"><label class="fg-lbl">Tipo</label>'
      + '<select class="fg-ctrl" id="of-tipo">'
      + '<option value="ENVIADO"'+(r.tipo==='ENVIADO'?' selected':'')+'>ENVIADO</option>'
      + '<option value="RECIBIDO"'+(r.tipo==='RECIBIDO'?' selected':'')+'>RECIBIDO</option>'
      + '</select></div>'
      + '<div class="fg-group"><label class="fg-lbl">Destinatario / Remitente<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="text" id="of-dest" value="'+esc(r.destinatario||'')+'" placeholder="Institución o persona" oninput="this.value=this.value.toUpperCase()" required></div>'
      + '<div class="fg-group full"><label class="fg-lbl">Asunto<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="text" id="of-asunto" value="'+esc(r.asunto||'')+'" placeholder="Descripción breve del oficio" oninput="this.value=this.value.toUpperCase()" required></div>'
      + '<div class="fg-group full"><label class="fg-lbl">Observación</label>'
      + '<input class="fg-ctrl" type="text" id="of-obs" value="'+esc(r.observacion||'')+'" placeholder="Notas adicionales" oninput="this.value=this.value.toUpperCase()"></div>'
      + '<div class="fg-group full"><label class="fg-lbl">Archivo PDF del Oficio</label>'
      + '<input class="fg-ctrl" type="file" id="of-pdf" accept="application/pdf">'
      + (r.pdf_nombre ? '<div style="font-size:11px;color:var(--accent);margin-top:3px">PDF actual: '+esc(r.pdf_nombre)+'</div>' : '')
      + '</div></div>';
  }

  function openAdd(){
    _editId = null;
    setModalFooterVisible(true);
    modalSaveHandler = save;
    document.getElementById('m-title').textContent = 'Registrar Nuevo Oficio';
    document.getElementById('m-sub').textContent   = 'Control de correspondencia y PDF';
    document.getElementById('m-body').innerHTML    = buildForm(null);
    document.getElementById('modal').classList.add('open');
  }

  function openEdit(id){
    var rec = (DB.oficios || []).find(function(r){ return Number(r.id) === Number(id); });
    if(!rec){ showToast('Oficio no encontrado', 'err'); return; }
    _editId = rec.id;
    setModalFooterVisible(true);
    modalSaveHandler = save;
    document.getElementById('m-title').textContent = 'Editar Oficio ' + (rec.codigo || '#' + rec.id);
    document.getElementById('m-sub').textContent   = rec.asunto || '';
    document.getElementById('m-body').innerHTML    = buildForm(rec);
    document.getElementById('modal').classList.add('open');
  }

  function save(){
    var gv = function(id){ var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    var codigo = gv('of-codigo').toUpperCase();
    var fecha  = gv('of-fecha');
    var tipo   = gv('of-tipo') || 'ENVIADO';
    var dest   = gv('of-dest').toUpperCase();
    var asunto = gv('of-asunto').toUpperCase();
    var obs    = gv('of-obs').toUpperCase();
    if(!codigo || !fecha || !dest || !asunto){
      showToast('Código, fecha, destinatario y asunto son obligatorios', 'err');
      return;
    }

    var fileEl = document.getElementById('of-pdf');
    var file = (fileEl && fileEl.files && fileEl.files[0]) ? fileEl.files[0] : null;
    var targetId = _editId;
    var existing = targetId !== null ? (DB.oficios || []).find(function(r){ return r.id === targetId; }) : null;

    var rec = {
      codigo: codigo, fecha: fecha, tipo: tipo, destinatario: dest, asunto: asunto, observacion: obs,
      pdf_url: existing ? (existing.pdf_url || '') : '',
      pdf_nombre: existing ? (existing.pdf_nombre || '') : '',
      modificado_por: currentUserName || '-',
      modificado_en: new Date().toISOString()
    };

    closeModal();

    function persist(){
      showToast('Guardando oficio...');
      if(targetId !== null){
        actualizarRegistro('oficios', targetId, rec, function(ok, err){
          if(!ok){ showToast('Error: ' + (err || '?'), 'err'); return; }
          var idx = (DB.oficios || []).findIndex(function(r){ return r.id === targetId; });
          if(idx >= 0){ rec.id = targetId; DB.oficios[idx] = Object.assign({}, DB.oficios[idx], rec); }
          logAudit('EDITAR', 'Oficios', codigo);
          showToast('Oficio actualizado');
          renderOficios();
        });
      } else {
        rec.creado_por = currentUserName || '-';
        rec.creado_en  = new Date().toISOString();
        insertarRegistro('oficios', rec, function(newRec, err){
          if(!newRec){ showToast('Error: ' + (err || '?'), 'err'); return; }
          if(!DB.oficios) DB.oficios = [];
          DB.oficios.push(newRec);
          logAudit('AGREGAR', 'Oficios', codigo);
          showToast('Oficio registrado');
          renderOficios();
          updateBadges();
        });
      }
    }

    if(file){
      showToast('Subiendo PDF del oficio...');
      uploadPDFToStorage('oficios', file, function(up, upErr){
        if(upErr){ showToast('Error subiendo PDF: ' + upErr, 'err'); return; }
        rec.pdf_url = up.url;
        rec.pdf_nombre = up.name;
        persist();
      });
    } else {
      persist();
    }
  }

  function exportOficiosCSV(){
    var data = getFilteredOficios();
    downloadCSV('oficios_2026.csv',
      ['Codigo','Fecha','Tipo','Destinatario/Remitente','Asunto','Observacion','PDF'],
      data.map(function(r){ return [r.codigo||'', fd(r.fecha), r.tipo||'', r.destinatario||'', r.asunto||'', r.observacion||'', r.pdf_nombre||'']; })
    );
  }

  function exportOficiosPDF(){
    var data = getFilteredOficios();
    var doc = new jspdf.jsPDF({orientation:'landscape', unit:'mm', format:'a4'});
    doc.setFillColor(30,111,191); doc.rect(0,0,297,22,'F');
    doc.setTextColor(255,255,255); doc.setFontSize(8);
    doc.text('Direccion Estadal de Salud Integral para Personas con Discapacidad', 148, 8, {align:'center'});
    doc.setFontSize(11); doc.text('CONTROL DE OFICIOS 2026', 148, 16, {align:'center'});
    doc.setTextColor(0,0,0); doc.setFontSize(7);
    doc.text('Total: '+data.length+' oficios | Generado: '+new Date().toLocaleString('es-VE'), 287, 26, {align:'right'});
    doc.autoTable({
      startY:29,
      head:[['Codigo','Fecha','Tipo','Destinatario / Remitente','Asunto','PDF']],
      body:data.map(function(r){ return [r.codigo||'-', fd(r.fecha), r.tipo||'-', r.destinatario||'-', r.asunto||'-', r.pdf_nombre||'No']; }),
      theme:'grid',
      headStyles:{fillColor:[30,111,191],textColor:255,fontSize:8,fontStyle:'bold'},
      bodyStyles:{fontSize:7.5,cellPadding:2.5},
      margin:{left:8,right:8}
    });
    doc.save('oficios_2026.pdf');
  }

  window._ofiRender = renderOficios;
  window._ofiAdd    = openAdd;
  window._ofiEdit   = openEdit;
  window._ofiDel    = function(id){ confirmDelete(id, 'oficios'); };
  window._ofiCSV    = exportOficiosCSV;
  window._ofiPDF    = exportOficiosPDF;
})();
