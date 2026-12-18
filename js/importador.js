// ═══════════════════════════════════════════════════════════════════════════════
// MÓDULO ADMIN: IMPORTADOR MASIVO DESDE EXCEL (.xlsx) — SDGC DESIPcD
// ═══════════════════════════════════════════════════════════════════════════════

(function(){
  var _parsedSheets = [];

  var SHEET_MAP = [
    {sheet:'SESIONES EDUCATIVAS',             table:'sesiones',          label:'Sesiones Educativas',              hdrRow:4, startRow:6, cols:{personas:3,f:4,m:5,comunidad:6,lugar:7,parroquia:8,fecha:9}},
    {sheet:'TALLERES DE FORMACION',           table:'talleres',          label:'Talleres de Formacion',            hdrRow:5, startRow:7, cols:{personas:3,pcd:4,f:5,m:6,comunidad:7,tema:8,direccion:9,parroquia:10,fecha:11}},
    {sheet:'CONSULTAS DE CALIFICACION',       table:'consultas',         label:'Consultas de Calificacion',        hdrRow:5, startRow:7, cols:{personas:3,calificadas:4,sin_disc:5,f:6,m:7,comunidad:8,direccion:9,parroquia:10,fecha:11}},
    {sheet:'JORNADAS DE CALIFICACION',        table:'jornadas_cal',      label:'Jornadas de Clasif. y Calif.',     hdrRow:5, startRow:7, cols:{personas:3,calificadas:4,sin_disc:5,medicamentos:6,f:7,m:8,comunidad:9,direccion:10,parroquia:11,fecha:12}},
    {sheet:'JORNADAS DE SALUD INTEGRAL',      table:'jornadas',          label:'Jornadas de Salud Integral',       hdrRow:5, startRow:7, cols:{personas:3,calificadas:4,sin_disc:5,medicamentos:6,f:7,m:8,comunidad:9,direccion:10,parroquia:11,fecha:12}},
    {sheet:'VISITAS CASA A CASA',             table:'visitas',           label:'Visitas Casa a Casa',              hdrRow:5, startRow:7, cols:{personas:3,calificadas:4,sin_disc:5,f:6,m:7,comunidad:8,lugar:9,parroquia:11,fecha:12}},
    {sheet:'ACTIVIDADES RECREATIVAS',         table:'actividades',       label:'Actividades Recreativas',          hdrRow:5, startRow:7, cols:{personas:3,pcd:4,calificadas:5,sin_disc:6,f:7,m:8,comunidad:9,lugar:10,parroquia:11,fecha:12}},
    {sheet:'JORNADAS DE PCD ADULTOS MAYORES', table:'adultos',           label:'PcD Adultos Mayores',              hdrRow:5, startRow:7, cols:{personas:3,calificadas:4,f:5,m:6,comunidad:7,direccion:8,parroquia:9,fecha:10}},
    {sheet:'JONADAS SOCIALES',                table:'jornadas_sociales', label:'Jornadas Sociales',                hdrRow:5, startRow:6, cols:{personas:3,calificadas:4,f:5,m:6,comunidad:7,direccion:8,parroquia:9,fecha:10,cantidad:11}},
    {sheet:'CASACOIMA',                       table:'casacoima',         label:'Estadistica Casacoima',            hdrRow:5, startRow:7, cols:{personas:3,calificadas:4,sin_disc:5,f:6,m:7,reporte:8,comunidad:9,municipio:10,parroquia:11,fecha:12}}
  ];

  function normCellDate(val){
    if(!val) return null;
    if(val instanceof Date && !isNaN(val)){
      return val.toISOString().slice(0, 10);
    }
    if(typeof val === 'number'){
      var d = XLSX.SSF.parse_date_code(val);
      if(d && d.y && d.m && d.d){
        var yr = d.y < 1000 ? 2026 : d.y;
        return yr + '-' + String(d.m).padStart(2,'0') + '-' + String(d.d).padStart(2,'0');
      }
    }
    var s = String(val).trim();
    var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if(m){
      var yr2 = m[3].length === 3 ? '2026' : (m[3].length === 2 ? '20' + m[3] : m[3]);
      var a = parseInt(m[1],10), b = parseInt(m[2],10);
      var mo = a > 12 ? b : a, da = a > 12 ? a : b;
      return yr2 + '-' + String(mo).padStart(2,'0') + '-' + String(da).padStart(2,'0');
    }
    if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    return null;
  }

  function cleanText(v){
    if(v === null || v === undefined) return '';
    return String(v).trim().toUpperCase();
  }

  function parseWorkbook(file){
    if(!window.XLSX){
      showToast('Librería Excel (SheetJS) aún cargando o sin conexión', 'err');
      return;
    }
    var reader = new FileReader();
    reader.onload = function(e){
      try {
        var wb = XLSX.read(e.target.result, {type:'array', cellDates:true});
        _parsedSheets = [];
        SHEET_MAP.forEach(function(cfg){
          var ws = wb.Sheets[cfg.sheet];
          if(!ws) return;
          var rows = XLSX.utils.sheet_to_json(ws, {header:1, defval:''});
          var items = [];
          for(var r = cfg.startRow - 1; r < rows.length; r++){
            var row = rows[r] || [];
            var rowStr = row.join(' ').toUpperCase();
            if(rowStr.indexOf('TOTAL') >= 0) continue;
            var pers = parseInt(row[cfg.cols.personas - 1], 10);
            var fec  = normCellDate(row[cfg.cols.fecha - 1]);
            if(isNaN(pers) && !fec) continue;
            if(!fec && (!pers || pers <= 0)) continue;

            var rec = {};
            Object.keys(cfg.cols).forEach(function(k){
              var val = row[cfg.cols[k] - 1];
              if(k === 'fecha') rec.fecha = fec;
              else if(['personas','f','m','calificadas','sin_disc','medicamentos','pcd','cantidad'].indexOf(k) >= 0){
                rec[k] = parseInt(val, 10) || 0;
              } else {
                rec[k] = cleanText(val);
              }
            });
            items.push(rec);
          }
          _parsedSheets.push({table:cfg.table, sheet:cfg.sheet, label:cfg.label, items:items, selected:items.length > 0});
        });
        renderPreview();
      } catch(err) {
        console.error('[Import]', err);
        showToast('Error leyendo Excel: ' + err.message, 'err');
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function renderPreview(){
    var wrap = document.getElementById('imp-preview');
    var btn  = document.getElementById('imp-run-btn');
    if(!wrap) return;
    if(!_parsedSheets.length){
      wrap.innerHTML = '<p style="padding:24px;text-align:center;color:var(--text3)">No se encontraron hojas compatibles en este Excel.</p>';
      if(btn) btn.disabled = true;
      return;
    }
    var th = '<thead><tr><th style="width:36px">Usar</th><th>Hoja Excel</th><th>Tabla Supabase</th><th>Registros detectados</th><th>Total Personas</th></tr></thead>';
    var tb = '<tbody>' + _parsedSheets.map(function(s, i){
      var totP = s.items.reduce(function(a,r){ return a + (r.personas||0); }, 0);
      return '<tr>'
        + '<td><input type="checkbox" '+(s.selected?'checked':'')+' onchange="window._impToggle('+i+',this.checked)"></td>'
        + '<td><strong>'+esc(s.sheet)+'</strong></td>'
        + '<td><code>'+esc(s.table)+'</code> ('+esc(s.label)+')</td>'
        + '<td>'+s.items.length+'</td>'
        + '<td>'+totP.toLocaleString('es-VE')+'</td>'
        + '</tr>';
    }).join('') + '</tbody>';
    wrap.innerHTML = '<table class="dt">' + th + tb + '</table>';
    if(btn) btn.disabled = false;
  }

  async function runImport(){
    if(!isAdmin() || !supa) return;
    var mode = ((document.getElementById('imp-mode') || {}).value || 'replace');
    var targets = _parsedSheets.filter(function(s){ return s.selected && s.items.length > 0; });
    if(!targets.length){ showToast('Selecciona al menos una hoja con registros', 'err'); return; }

    var btn = document.getElementById('imp-run-btn');
    if(btn){ btn.disabled = true; btn.textContent = 'Importando...'; }
    showLoadingOverlay(true);

    try {
      for(var i = 0; i < targets.length; i++){
        var t = targets[i];
        if(mode === 'replace'){
          var delRes = await supa.from(t.table).delete().gte('id', 0);
          if(delRes.error) throw new Error(t.table + ': ' + delRes.error.message);
        }
        var payload = t.items.map(function(r){
          return Object.assign({}, r, {
            creado_por: currentUserName || 'IMPORTADOR',
            creado_en: new Date().toISOString(),
            modificado_por: currentUserName || 'IMPORTADOR',
            modificado_en: new Date().toISOString()
          });
        });
        var insRes = await supa.from(t.table).insert(payload);
        if(insRes.error) throw new Error(t.table + ': ' + insRes.error.message);
      }
      logAudit('AGREGAR', 'Importador Excel', targets.length + ' módulo(s) (' + mode + ')');
      showToast('Importación completada en Supabase');
      cargarTodosLosModulos(function(){
        populateDashYears();
        refreshActiveView();
      });
    } catch(err) {
      console.error('[Import]', err);
      showToast('Error importando: ' + err.message, 'err');
      showLoadingOverlay(false);
    } finally {
      if(btn){ btn.disabled = false; btn.textContent = 'Ejecutar Importación en Supabase'; }
    }
  }

  window._impParse  = parseWorkbook;
  window._impToggle = function(i, chk){ if(_parsedSheets[i]) _parsedSheets[i].selected = !!chk; };
  window._impRun    = runImport;
})();
