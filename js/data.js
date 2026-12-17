// ═══════════════════════════════════════════════════════════════════════════════
// DATOS BASE, CATÁLOGOS Y DEFINICIÓN DE MÓDULOS — SDGC DESIPcD 2026
// ═══════════════════════════════════════════════════════════════════════════════

window.PARROQUIAS_CAT = [
  'JOSE VIDAL MARCANO',
  'JUAN MILLAN',
  'LEONARDO RUIZ PINEDA',
  'MARISCAL ANTONIO JOSE DE SUCRE',
  'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',
  'SAN JOSE',
  'SAN RAFAEL',
  'VIRGEN DEL VALLE'
];

window.DISCAPACIDADES_CAT = [
  'AUDITIVA',
  'CARDIOVASCULAR',
  'MENTAL',
  'MULTIPLE',
  'MUSCULOESQUELETICO',
  'NEUROLOGICO',
  'NEUROMUSCULOESQUELETICO',
  'RESPIRATORIA',
  'VISUAL',
  'VOZ Y HABLA'
];

window.ML = {
  '01':'Ene','02':'Feb','03':'Mar','04':'Abr','05':'May','06':'Jun',
  '07':'Jul','08':'Ago','09':'Sep','10':'Oct','11':'Nov','12':'Dic'
};

window.ML_FULL = {
  '01':'Enero','02':'Febrero','03':'Marzo','04':'Abril','05':'Mayo','06':'Junio',
  '07':'Julio','08':'Agosto','09':'Septiembre','10':'Octubre','11':'Noviembre','12':'Diciembre'
};

function fd(d){
  if(!d) return '-';
  var p = String(d).split('-');
  return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : d;
}
function sv(arr, k){
  return (arr || []).reduce(function(a, r){ return a + (Number(r[k]) || 0); }, 0);
}
function nv(v){ return Number(v) || 0; }
function esc(s){
  if(s === null || s === undefined) return '';
  return String(s)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}

function normalizeParroquia(raw){
  if(!raw) return '';
  var s = String(raw).trim().toUpperCase()
    .replace(/Ñ/g,'N')
    .replace(/[ÁÀÄ]/g,'A')
    .replace(/[ÉÈË]/g,'E')
    .replace(/[ÍÌÏ]/g,'I')
    .replace(/[ÓÒÖ]/g,'O')
    .replace(/[ÚÙÜ]/g,'U');
  if(s.indexOf('ANTONIO JOSE DE SUCRE') >= 0) return 'MARISCAL ANTONIO JOSE DE SUCRE';
  if(s.indexOf('ARGIMIRO GARCIA') >= 0) return 'MONSENOR ARGIMIRO GARCIA DE ESPINOZA';
  if(s.indexOf('RUIZ PINEDA') >= 0) return 'LEONARDO RUIZ PINEDA';
  if(s.indexOf('VIDAL MARCANO') >= 0) return 'JOSE VIDAL MARCANO';
  if(s.indexOf('JUAN MILLAN') >= 0) return 'JUAN MILLAN';
  if(s.indexOf('VIRGEN DEL VALLE') >= 0) return 'VIRGEN DEL VALLE';
  if(s === 'SAN JOSE') return 'SAN JOSE';
  if(s === 'SAN RAFAEL') return 'SAN RAFAEL';
  return s;
}

// Respaldo inicial mientras conecta Supabase
window.DB = {
  sesiones: [
    {id:1,personas:361,f:192,m:169,comunidad:'DELFIN MENDOZA',lugar:'ESC CEFERINO ROJAS DIAZ',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-01-12'},
    {id:2,personas:16,f:14,m:2,comunidad:'',lugar:'LAS LOMAS (SESION EDUCATIVA EN JORNADA)',parroquia:'SAN RAFAEL',fecha:'2026-01-16'},
    {id:3,personas:51,f:26,m:25,comunidad:'',lugar:'ESCUELA TARCISIA DE ROMERO',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-01-19'},
    {id:4,personas:33,f:16,m:17,comunidad:'',lugar:'LICEO BOLIVARIANO DIONISIO LOPEZ ORIHUELA',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-01-26'},
    {id:5,personas:30,f:9,m:21,comunidad:'',lugar:'UNIVERSIDAD TERRITORIAL DELTAICA FRANCISCO TAMAYO',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-01-26'},
    {id:6,personas:54,f:26,m:28,comunidad:'',lugar:'CEIN DR JOSE MARIA VARGAS',parroquia:'GRAN MARISCAL ANTONIO JOSE DE SUCRE',fecha:'2026-01-27'},
    {id:7,personas:26,f:12,m:14,comunidad:'',lugar:'LICEO ANIBAL ROJAS PEREZ',parroquia:'SAN JOSE',fecha:'2026-01-28'},
    {id:8,personas:70,f:38,m:32,comunidad:'',lugar:'ESCUELA BASICA ALEJANDRO PETION',parroquia:'SAN JOSE',fecha:'2026-01-29'},
    {id:9,personas:72,f:36,m:36,comunidad:'',lugar:'ESCUELA CARABOBO',parroquia:'SAN JOSE',fecha:'2026-02-02'},
    {id:10,personas:218,f:110,m:108,comunidad:'',lugar:'ESCUELA TERESA DE LA PARRA',parroquia:'MARISCAL ANTONIO JOSE DE SUCRE',fecha:'2026-02-03'},
    {id:11,personas:51,f:28,m:23,comunidad:'',lugar:'ESCUELA BASICA CELESTINO PERAZA',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-02-09'},
    {id:12,personas:44,f:16,m:28,comunidad:'',lugar:'CEIN CELESTINA GIBORI DE LEON',parroquia:'MARISCAL ANTONIO JOSE DE SUCRE',fecha:'2026-02-10'},
    {id:13,personas:108,f:52,m:56,comunidad:'',lugar:'LICEO HUGO RAFAEL CHAVEZ FRIAS',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-02-23'},
    {id:14,personas:19,f:9,m:10,comunidad:'',lugar:'CIEN FRANCISCO TAMAYO',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-02-24'},
    {id:15,personas:74,f:34,m:40,comunidad:'',lugar:'LICEO NESTOR LUIS PEREZ',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-03-02'},
    {id:16,personas:103,f:54,m:49,comunidad:'',lugar:'UNIDAD EDUCATIVA BOLIVARIANA YAKARIYENE',parroquia:'ANTONIO JOSE DE SUCRE',fecha:'2026-03-03'},
    {id:17,personas:70,f:34,m:36,comunidad:'',lugar:'ESCUELA TARCISIA DE ROMERO',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-03-09'},
    {id:18,personas:44,f:14,m:30,comunidad:'',lugar:'UNIVERSIDAD TERRITORIAL DELTAICA FRANCISCO TAMAYO',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-03-09'},
    {id:19,personas:279,f:146,m:133,comunidad:'',lugar:'ESCUELA FRANCISCO ANICETO LUGO',parroquia:'JUAN MILLAN',fecha:'2026-03-10'},
    {id:20,personas:81,f:59,m:22,comunidad:'',lugar:'COMPLEJO EDUCATIVO LUTECIA HERNANDEZ',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-03-12'},
    {id:21,personas:91,f:36,m:55,comunidad:'',lugar:'CEIN TERESA CARRENO',parroquia:'JUAN MILLAN',fecha:'2026-02-17'},
    {id:22,personas:91,f:58,m:33,comunidad:'',lugar:'COMPLEJO EDUCATIVO HUGO RAFAEL CHAVEZ FRIAS',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-03-23'},
    {id:23,personas:52,f:17,m:35,comunidad:'',lugar:'UNIVERSIDAD TERRITORIAL DELTAICA FRANCISCO TAMAYO',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-03-24'},
    {id:24,personas:45,f:23,m:22,comunidad:'',lugar:'LICEO ANIBAL ROJAS PEREZ',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-04-06'}
  ],
  talleres: [
    {id:1,personas:65,pcd:0,f:50,m:15,comunidad:'',tema:'DIA MUNDIAL CONTRA LA DEPRESION',direccion:'AUDITORIO MATERNO INFANTIL DR. OSWALDO ISMAEL BRITO',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-01-13'},
    {id:2,personas:65,pcd:0,f:50,m:15,comunidad:'',tema:'DIA NACIONAL DEL TERAPEUTA OCUPACIONAL',direccion:'AUDITORIO MATERNO INFANTIL DR. OSWALDO ISMAEL BRITO',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-01-14'},
    {id:3,personas:37,pcd:0,f:30,m:7,comunidad:'',tema:'AUTOCUIDADO FAMILIAR',direccion:'AUDITORIO MATERNO INFANTIL DR. OSWALDO ISMAEL BRITO',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-01-21'},
    {id:4,personas:34,pcd:0,f:11,m:23,comunidad:'',tema:'SENSIBILIZACION HACIA UNA NUEVA CULTURA DE LA DISCAPACIDAD',direccion:'LICEO BOLIVARIANO ANIBAL ROJAS PEREZ',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-01-22'},
    {id:5,personas:20,pcd:0,f:14,m:6,comunidad:'',tema:'CLASIFICACION Y CALIFICACION PROFESIONALES ARTICULO 8',direccion:'DIRECCION REGIONAL DE SALUD',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-02-04'},
    {id:6,personas:25,pcd:0,f:19,m:6,comunidad:'',tema:'SINDROME ANGELMAN',direccion:'DIRECCION REGIONAL DE SALUD',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-02-09'},
    {id:7,personas:35,pcd:0,f:24,m:11,comunidad:'',tema:'SINDROME ANGELMAN II',direccion:'SALON FISIOTERAPIA',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-02-10'},
    {id:8,personas:34,pcd:0,f:31,m:3,comunidad:'',tema:'NEURODIVERGENCIA Y DISCAPACIDAD',direccion:'AUDITORIO MATERNO INFANTIL DR. OSWALDO ISMAEL BRITO',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-02-25'}
  ],
  consultas: [
    {id:1,personas:0,calificadas:0,sin_disc:0,f:0,m:0,comunidad:'',direccion:'DR. DELFIN MENDOZA',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-01-27'},
    {id:2,personas:1,calificadas:1,sin_disc:0,f:0,m:1,comunidad:'',direccion:'OFICINAS DE CONAPDIS',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-01-27'},
    {id:3,personas:1,calificadas:1,sin_disc:0,f:1,m:0,comunidad:'',direccion:'OFICINAS DE CONAPDIS',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-02-04'},
    {id:4,personas:1,calificadas:0,sin_disc:0,f:1,m:0,comunidad:'',direccion:'DELFIN MENDOZA',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-02-10'},
    {id:5,personas:2,calificadas:2,sin_disc:0,f:1,m:1,comunidad:'',direccion:'OFICINAS DE CONAPDIS',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-02-11'},
    {id:6,personas:1,calificadas:1,sin_disc:0,f:0,m:1,comunidad:'',direccion:'OFICINAS DE CONAPDIS',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-02-25'},
    {id:7,personas:2,calificadas:2,sin_disc:0,f:1,m:1,comunidad:'',direccion:'OFICINAS DE CONAPDIS',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-03-04'},
    {id:8,personas:3,calificadas:2,sin_disc:0,f:1,m:2,comunidad:'',direccion:'OFICINAS DE CONAPDIS',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-03-25'}
  ],
  jornadas: [
    {id:1,personas:60,calificadas:1,sin_disc:41,medicamentos:180,f:48,m:12,comunidad:'',direccion:'BASE DE MISIONES FRANZ ARNOLD SUAREZ',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-01-15'},
    {id:2,personas:61,calificadas:0,sin_disc:0,medicamentos:183,f:59,m:31,comunidad:'',direccion:'LAS LOMAS',parroquia:'SAN RAFAEL',fecha:'2026-01-16'},
    {id:3,personas:40,calificadas:0,sin_disc:0,medicamentos:120,f:28,m:12,comunidad:'',direccion:'LOS CANITOS DE GUASINA',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-01-23'},
    {id:4,personas:29,calificadas:0,sin_disc:0,medicamentos:177,f:45,m:14,comunidad:'',direccion:'DELFIN MENDOZA',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-01-29'},
    {id:5,personas:24,calificadas:0,sin_disc:0,medicamentos:72,f:18,m:6,comunidad:'',direccion:'JANOKOSEBE',parroquia:'MARISCAL ANTONIO JOSE DE SUCRE',fecha:'2026-02-06'},
    {id:6,personas:150,calificadas:0,sin_disc:0,medicamentos:450,f:90,m:60,comunidad:'CENTRO DR. RAUL MEZA',direccion:'PALOMA',parroquia:'MARISCAL ANTONIO JOSE DE SUCRE',fecha:'2026-02-07'},
    {id:7,personas:144,calificadas:0,sin_disc:0,medicamentos:576,f:93,m:51,comunidad:'',direccion:'WAJASANUKA',parroquia:'JUAN MILLAN',fecha:'2026-02-10'},
    {id:8,personas:58,calificadas:0,sin_disc:21,medicamentos:58,f:33,m:25,comunidad:'DELFIN MENDOZA',direccion:'SALA AUTOGOBIERNO CORAZON DE MI PATRIA',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-02-23'},
    {id:9,personas:180,calificadas:0,sin_disc:0,medicamentos:540,f:100,m:80,comunidad:'',direccion:'ESCUELA TECNICA AGROPECUARIA DE TUCUPITA',parroquia:'SAN RAFAEL',fecha:'2026-02-26'},
    {id:10,personas:60,calificadas:2,sin_disc:42,medicamentos:180,f:40,m:20,comunidad:'HACIENDA DEL MEDIO',direccion:'SALA AUTOGOBIERNO POPULAR COMUNAL',parroquia:'JOSE VIDAL MARCANO',fecha:'2026-03-11'},
    {id:11,personas:96,calificadas:1,sin_disc:87,medicamentos:96,f:56,m:40,comunidad:'',direccion:'GUASINA',parroquia:'JOSE VIDAL MARCANO',fecha:'2026-03-20'}
  ],
  visitas: [
    {id:1,personas:2,calificadas:0,sin_disc:0,f:2,m:0,comunidad:'LAS LOMAS',lugar:'JORNADA',parroquia:'SAN RAFAEL',fecha:'2026-01-16'},
    {id:2,personas:12,calificadas:0,sin_disc:0,f:8,m:4,comunidad:'LOS CANITOS DE GUASINA',lugar:'JORNADA',parroquia:'LEONARDO RUIZ PINEDA',fecha:'2026-01-23'},
    {id:3,personas:3,calificadas:0,sin_disc:0,f:2,m:1,comunidad:'JANOKOSEBE',lugar:'JORNADA',parroquia:'MARISCAL ANTONIO JOSE DE SUCRE',fecha:'2026-02-06'},
    {id:4,personas:3,calificadas:0,sin_disc:0,f:2,m:1,comunidad:'PALOMA',lugar:'JORNADA',parroquia:'MARISCAL ANTONIO JOSE DE SUCRE',fecha:'2026-02-07'},
    {id:5,personas:10,calificadas:0,sin_disc:0,f:6,m:4,comunidad:'DELFIN MENDOZA',lugar:'JORNADA',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-02-23'},
    {id:6,personas:4,calificadas:0,sin_disc:0,f:1,m:3,comunidad:'HACIENDA DEL MEDIO',lugar:'JORNADA',parroquia:'JOSE VIDAL MARCANO',fecha:'2026-03-11'},
    {id:7,personas:9,calificadas:0,sin_disc:0,f:5,m:4,comunidad:'GUASINA',lugar:'JORNADA',parroquia:'JOSE VIDAL MARCANO',fecha:'2026-03-20'}
  ],
  actividades: [
    {id:1,personas:37,pcd:0,calificadas:0,sin_disc:0,f:30,m:7,comunidad:'',lugar:'AUDITORIO MATERNO INFANTIL - VOLANTES INFORMATIVOS SINDROME HEMIPLEJIA',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',fecha:'2026-01-21'}
  ],
  jornadas_cal: [],
  adultos: [],
  amor: [],
  clasificados: [
    {id:1,nombre:'NESTOR GREGORIO MAYORGA',edad:63,sexo:'M',cedula:'8927192',telefono:'4148895240/4249227551',direccion:'MANZANA 4',comunidad:'MONTE CALVARIO',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',discapacidad:'NEUROLOGICO',porcentaje:'15%',fecha:'1961-12-04'},
    {id:2,nombre:'OSWALDO JOSE MARQUEZ',edad:54,sexo:'M',cedula:'13744560',telefono:'4246401015/04249557308',direccion:'VIA ORILLA DEL RIO CASA 28',comunidad:'',parroquia:'SAN RAFAEL',discapacidad:'MENTAL',porcentaje:'',fecha:'1971-07-09'},
    {id:3,nombre:'LIOMERIS LISBETH LEON RODRIGUEZ',edad:47,sexo:'F',cedula:'13743136',telefono:'4120853754/4263832201',direccion:'CALLE LAS ARRIOJOS',comunidad:'SAN MIGUEL',parroquia:'LEONARDO RUIZ PINEDA',discapacidad:'MUSCULOESQUELETICO',porcentaje:'',fecha:'1978-08-14'},
    {id:4,nombre:'VICTOR BLADIMIR ACOSTA',edad:72,sexo:'M',cedula:'4512109',telefono:'4148068950/04122186511',direccion:'CALLE N3 CASA N5',comunidad:'LA PERIMETRAL',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',discapacidad:'VISUAL',porcentaje:'',fecha:'1954-09-21'},
    {id:5,nombre:'LISNARDY ANDREINA OCHOA GONZALEZ',edad:24,sexo:'F',cedula:'28713329',telefono:'04168910595/04122669018',direccion:'CARRETERA NACIONAL',comunidad:'PALOMA',parroquia:'MARISCAL ANTONIO JOSE DE SUCRE',discapacidad:'VISUAL',porcentaje:'',fecha:'2001-11-20'},
    {id:6,nombre:'TERESA DEL CARMEN BARRERA CABRERA',edad:73,sexo:'F',cedula:'4514879',telefono:'04125660213/04121099909',direccion:'CALLE 7 CASA 33',comunidad:'DELFIN MENDOZA',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',discapacidad:'NEUROMUSCULOESQUELETICO',porcentaje:'',fecha:'1953-10-22'},
    {id:7,nombre:'SALOMON RAFAEL DEL JESUS CARRENO MORENO',edad:8,sexo:'M',cedula:'ACTA 2990/LIBRO 4/2017',telefono:'04160305036/04148594062',direccion:'CARRELA 3 DIAGONAL A GALLERA',comunidad:'SANTA CRUZ',parroquia:'LEONARDO RUIZ PINEDA',discapacidad:'NEUROLOGICO',porcentaje:'',fecha:'2017-12-21'},
    {id:8,nombre:'LEIDA ROSI CONTRERAS BLANCO',edad:47,sexo:'F',cedula:'14339398',telefono:'041287211135/04140978436',direccion:'URB LA PAZ VERDA 4 CASA 23',comunidad:'URB LA PAZ',parroquia:'JOSE VIDAL MARCANO',discapacidad:'NEUROLOGICO',porcentaje:'',fecha:'1978-03-27'},
    {id:9,nombre:'ANGEL ANTONIO GARCIA HERRERA',edad:23,sexo:'M',cedula:'31500443',telefono:'04121176520/04264117618',direccion:'CALLE N4',comunidad:'PALOMAR',parroquia:'ANTONIO JOSE DE SUCRE',discapacidad:'VISUAL',porcentaje:'',fecha:'2002-10-26'},
    {id:10,nombre:'ZENAIDA DEL CARMEN MARCANO GONZALEZ',edad:56,sexo:'F',cedula:'9860516',telefono:'04269660091/04249134193',direccion:'CALLE PRINCIPAL DETRAS DEL MERCADO',comunidad:'SECTOR LA CAZONA',parroquia:'MONSENOR ARGIMIRO GARCIA DE ESPINOZA',discapacidad:'MUSCULOESQUELETICO',porcentaje:'',fecha:'1969-07-02'},
    {id:11,nombre:'MIGDALIA MILAGROS MENDOZA ASTUDILLO',edad:50,sexo:'F',cedula:'21082034',telefono:'',direccion:'SECTOR N1 VEREDA N3',comunidad:'HACIENDA DEL MEDIO',parroquia:'JOSE VIDAL MARCANO',discapacidad:'NEUROLOGICO',porcentaje:'40%',fecha:'1975-08-18'},
    {id:12,nombre:'ASDRUBAL GERMAN CABEZA LANDAETA',edad:35,sexo:'M',cedula:'20854146',telefono:'4122522310',direccion:'GUASINA SECTOR III VIA PRINCIPAL',comunidad:'GUASINA SECTOR III',parroquia:'JOSE VIDAL MARCANO',discapacidad:'MUSCULOESQUELETICO',porcentaje:'',fecha:'1991-01-25'},
    {id:13,nombre:'ORLANDO SALVADOR BASTARDO FIGUEROA',edad:74,sexo:'M',cedula:'4619811',telefono:'4129964734',direccion:'PINTO SALINAS CALLE 01',comunidad:'PINTO SALINAS',parroquia:'JOSE VIDAL MARCANO',discapacidad:'MUSCULOESQUELETICO',porcentaje:'',fecha:'1951-07-13'},
    {id:14,nombre:'LEONCIA FELIPA FIGUERA MENDOZA',edad:86,sexo:'F',cedula:'1386447',telefono:'4163991214',direccion:'GUASINA AVENIDA PRINCIPAL',comunidad:'GUASINA',parroquia:'JOSE VIDAL MARCANO',discapacidad:'MUSCULOESQUELETICO',porcentaje:'',fecha:'1939-04-11'}
  ]
};

window.NEXT_ID = {};
['sesiones','talleres','consultas','jornadas','visitas','actividades','jornadas_cal','adultos','amor','clasificados'].forEach(function(k){
  NEXT_ID[k] = 1;
  (DB[k] || []).forEach(function(r){ if(r.id >= NEXT_ID[k]) NEXT_ID[k] = r.id + 1; });
});

// sortKeys mapea cada columna de cols a la propiedad del objeto para ordenar
window.MODULES = [
  {
    key:'sesiones', label:'Sesiones Educativas', ico:'S', color:'#1e6fbf',
    cols:['N','Personas','F','M','Comunidad','Lugar','Parroquia','Fecha'],
    sortKeys:[null,'personas','f','m','comunidad','lugar','parroquia','fecha'],
    fields:[
      {k:'personas',l:'Personas atendidas',t:'number',req:true},
      {k:'f',l:'Femenino',t:'number',req:true},
      {k:'m',l:'Masculino',t:'number',req:true},
      {k:'comunidad',l:'Comunidad',t:'text',full:true},
      {k:'lugar',l:'Lugar / Institucion',t:'text',req:true,full:true},
      {k:'parroquia',l:'Parroquia',t:'text',req:true,full:true,list:'dl-parroquias'},
      {k:'fecha',l:'Fecha',t:'date',req:true}
    ],
    row:function(r,i){ return [i+1,r.personas||0,r.f||0,r.m||0,r.comunidad||'-',r.lugar||'-',r.parroquia||'-',fd(r.fecha)]; },
    sum:function(d){ return ['TOTAL',sv(d,'personas'),sv(d,'f'),sv(d,'m'),'','','','']; },
    locKey:'lugar'
  },
  {
    key:'talleres', label:'Talleres de Formacion', ico:'T', color:'#7c3aed',
    cols:['N','Personas','PcD','F','M','Tema','Direccion','Parroquia','Fecha'],
    sortKeys:[null,'personas','pcd','f','m','tema','direccion','parroquia','fecha'],
    fields:[
      {k:'personas',l:'Personas atendidas',t:'number',req:true},
      {k:'pcd',l:'PcD atendidos',t:'number'},
      {k:'f',l:'Femenino',t:'number',req:true},
      {k:'m',l:'Masculino',t:'number',req:true},
      {k:'comunidad',l:'Comunidad',t:'text'},
      {k:'tema',l:'Tema del taller',t:'text',req:true,full:true},
      {k:'direccion',l:'Direccion / Sede',t:'text',req:true,full:true},
      {k:'parroquia',l:'Parroquia',t:'text',req:true,full:true,list:'dl-parroquias'},
      {k:'fecha',l:'Fecha',t:'date',req:true}
    ],
    row:function(r,i){ return [i+1,r.personas||0,r.pcd||0,r.f||0,r.m||0,r.tema||'-',r.direccion||'-',r.parroquia||'-',fd(r.fecha)]; },
    sum:function(d){ return ['TOTAL',sv(d,'personas'),sv(d,'pcd'),sv(d,'f'),sv(d,'m'),'','','','']; },
    locKey:'direccion'
  },
  {
    key:'consultas', label:'Consultas de Calificacion', ico:'CC', color:'#0891b2',
    cols:['N','Atendidas','Calificadas','Sin Disc','F','M','Direccion','Parroquia','Fecha'],
    sortKeys:[null,'personas','calificadas','sin_disc','f','m','direccion','parroquia','fecha'],
    fields:[
      {k:'personas',l:'Personas atendidas',t:'number',req:true},
      {k:'calificadas',l:'Calificadas',t:'number'},
      {k:'sin_disc',l:'Sin discapacidad',t:'number'},
      {k:'f',l:'Femenino',t:'number',req:true},
      {k:'m',l:'Masculino',t:'number',req:true},
      {k:'comunidad',l:'Comunidad',t:'text'},
      {k:'direccion',l:'Direccion',t:'text',req:true,full:true},
      {k:'parroquia',l:'Parroquia',t:'text',req:true,full:true,list:'dl-parroquias'},
      {k:'fecha',l:'Fecha',t:'date',req:true}
    ],
    row:function(r,i){ return [i+1,r.personas||0,r.calificadas||0,r.sin_disc||0,r.f||0,r.m||0,r.direccion||'-',r.parroquia||'-',fd(r.fecha)]; },
    sum:function(d){ return ['TOTAL',sv(d,'personas'),sv(d,'calificadas'),sv(d,'sin_disc'),sv(d,'f'),sv(d,'m'),'','','']; },
    locKey:'direccion'
  },
  {
    key:'jornadas', label:'Jornadas de Salud Integral', ico:'J', color:'#059669',
    cols:['N','Atendidas','Calific','Sin Disc','Medicam','F','M','Comunidad','Direccion','Parroquia','Fecha'],
    sortKeys:[null,'personas','calificadas','sin_disc','medicamentos','f','m','comunidad','direccion','parroquia','fecha'],
    fields:[
      {k:'personas',l:'Personas atendidas',t:'number',req:true},
      {k:'calificadas',l:'Calificadas',t:'number'},
      {k:'sin_disc',l:'Sin discapacidad',t:'number'},
      {k:'medicamentos',l:'Medicamentos entregados',t:'number'},
      {k:'f',l:'Femenino',t:'number',req:true},
      {k:'m',l:'Masculino',t:'number',req:true},
      {k:'comunidad',l:'Comunidad',t:'text'},
      {k:'direccion',l:'Direccion / Sede',t:'text',req:true,full:true},
      {k:'parroquia',l:'Parroquia',t:'text',req:true,full:true,list:'dl-parroquias'},
      {k:'fecha',l:'Fecha',t:'date',req:true}
    ],
    row:function(r,i){ return [i+1,r.personas||0,r.calificadas||0,r.sin_disc||0,r.medicamentos||0,r.f||0,r.m||0,r.comunidad||'-',r.direccion||'-',r.parroquia||'-',fd(r.fecha)]; },
    sum:function(d){ return ['TOTAL',sv(d,'personas'),sv(d,'calificadas'),sv(d,'sin_disc'),sv(d,'medicamentos'),sv(d,'f'),sv(d,'m'),'','','','']; },
    locKey:'direccion'
  },
  {
    key:'visitas', label:'Visitas Casa a Casa', ico:'V', color:'#d97706',
    cols:['N','Atendidas','Calificadas','Sin Disc','F','M','Comunidad','Lugar','Parroquia','Fecha'],
    sortKeys:[null,'personas','calificadas','sin_disc','f','m','comunidad','lugar','parroquia','fecha'],
    fields:[
      {k:'personas',l:'Personas atendidas',t:'number',req:true},
      {k:'calificadas',l:'Calificadas',t:'number'},
      {k:'sin_disc',l:'Sin discapacidad',t:'number'},
      {k:'f',l:'Femenino',t:'number',req:true},
      {k:'m',l:'Masculino',t:'number',req:true},
      {k:'comunidad',l:'Comunidad',t:'text',full:true},
      {k:'lugar',l:'Lugar',t:'text',full:true},
      {k:'parroquia',l:'Parroquia',t:'text',req:true,full:true,list:'dl-parroquias'},
      {k:'fecha',l:'Fecha',t:'date',req:true}
    ],
    row:function(r,i){ return [i+1,r.personas||0,r.calificadas||0,r.sin_disc||0,r.f||0,r.m||0,r.comunidad||'-',r.lugar||'-',r.parroquia||'-',fd(r.fecha)]; },
    sum:function(d){ return ['TOTAL',sv(d,'personas'),sv(d,'calificadas'),sv(d,'sin_disc'),sv(d,'f'),sv(d,'m'),'','','','']; },
    locKey:'comunidad'
  },
  {
    key:'actividades', label:'Actividades Recreativas', ico:'A', color:'#dc2626',
    cols:['N','Atendidas','PcD','Calificadas','Sin Disc','F','M','Lugar','Parroquia','Fecha'],
    sortKeys:[null,'personas','pcd','calificadas','sin_disc','f','m','lugar','parroquia','fecha'],
    fields:[
      {k:'personas',l:'Personas atendidas',t:'number',req:true},
      {k:'pcd',l:'PcD',t:'number'},
      {k:'calificadas',l:'Calificadas',t:'number'},
      {k:'sin_disc',l:'Sin discapacidad',t:'number'},
      {k:'f',l:'Femenino',t:'number',req:true},
      {k:'m',l:'Masculino',t:'number',req:true},
      {k:'comunidad',l:'Comunidad',t:'text'},
      {k:'lugar',l:'Lugar / Actividad',t:'text',req:true,full:true},
      {k:'parroquia',l:'Parroquia',t:'text',req:true,full:true,list:'dl-parroquias'},
      {k:'fecha',l:'Fecha',t:'date',req:true}
    ],
    row:function(r,i){ return [i+1,r.personas||0,r.pcd||0,r.calificadas||0,r.sin_disc||0,r.f||0,r.m||0,r.lugar||'-',r.parroquia||'-',fd(r.fecha)]; },
    sum:function(d){ return ['TOTAL',sv(d,'personas'),sv(d,'pcd'),sv(d,'calificadas'),sv(d,'sin_disc'),sv(d,'f'),sv(d,'m'),'','','']; },
    locKey:'lugar'
  },
  {
    key:'jornadas_cal', label:'Jornadas de Clasificacion y Calificacion', ico:'JC', color:'#0f766e',
    cols:['N','Atendidas','Calificadas','Sin Disc','Medicam','F','M','Comunidad','Direccion','Parroquia','Fecha'],
    sortKeys:[null,'personas','calificadas','sin_disc','medicamentos','f','m','comunidad','direccion','parroquia','fecha'],
    fields:[
      {k:'personas',l:'Personas atendidas',t:'number',req:true},
      {k:'calificadas',l:'Calificadas',t:'number'},
      {k:'sin_disc',l:'Sin discapacidad',t:'number'},
      {k:'medicamentos',l:'Medicamentos',t:'number'},
      {k:'f',l:'Femenino',t:'number',req:true},
      {k:'m',l:'Masculino',t:'number',req:true},
      {k:'comunidad',l:'Comunidad',t:'text'},
      {k:'direccion',l:'Direccion',t:'text',full:true},
      {k:'parroquia',l:'Parroquia',t:'text',req:true,full:true,list:'dl-parroquias'},
      {k:'fecha',l:'Fecha',t:'date',req:true}
    ],
    row:function(r,i){ return [i+1,r.personas||0,r.calificadas||0,r.sin_disc||0,r.medicamentos||0,r.f||0,r.m||0,r.comunidad||'-',r.direccion||'-',r.parroquia||'-',fd(r.fecha)]; },
    sum:function(d){ return ['TOTAL',sv(d,'personas'),sv(d,'calificadas'),sv(d,'sin_disc'),sv(d,'medicamentos'),sv(d,'f'),sv(d,'m'),'','','','']; },
    locKey:'direccion'
  },
  {
    key:'adultos', label:'PcD Adultos Mayores', ico:'AM', color:'#9333ea',
    cols:['N','Atendidas','Calificadas','F','M','Comunidad','Direccion','Parroquia','Fecha'],
    sortKeys:[null,'personas','calificadas','f','m','comunidad','direccion','parroquia','fecha'],
    fields:[
      {k:'personas',l:'Personas atendidas',t:'number',req:true},
      {k:'calificadas',l:'Calificadas',t:'number'},
      {k:'f',l:'Femenino',t:'number',req:true},
      {k:'m',l:'Masculino',t:'number',req:true},
      {k:'comunidad',l:'Comunidad',t:'text'},
      {k:'direccion',l:'Direccion',t:'text',full:true},
      {k:'parroquia',l:'Parroquia',t:'text',req:true,full:true,list:'dl-parroquias'},
      {k:'fecha',l:'Fecha',t:'date',req:true}
    ],
    row:function(r,i){ return [i+1,r.personas||0,r.calificadas||0,r.f||0,r.m||0,r.comunidad||'-',r.direccion||'-',r.parroquia||'-',fd(r.fecha)]; },
    sum:function(d){ return ['TOTAL',sv(d,'personas'),sv(d,'calificadas'),sv(d,'f'),sv(d,'m'),'','','','']; },
    locKey:'direccion'
  },
  {
    key:'amor', label:'Plan de Amor en Accion', ico:'PA', color:'#e11d48',
    cols:['N','Atendidas','Calificadas','F','M','Comunidad','Direccion','Parroquia','Fecha','Cantidad'],
    sortKeys:[null,'personas','calificadas','f','m','comunidad','direccion','parroquia','fecha','cantidad'],
    fields:[
      {k:'personas',l:'Personas atendidas',t:'number',req:true},
      {k:'calificadas',l:'Calificadas',t:'number'},
      {k:'f',l:'Femenino',t:'number',req:true},
      {k:'m',l:'Masculino',t:'number',req:true},
      {k:'comunidad',l:'Comunidad',t:'text'},
      {k:'direccion',l:'Direccion',t:'text',full:true},
      {k:'parroquia',l:'Parroquia',t:'text',req:true,full:true,list:'dl-parroquias'},
      {k:'fecha',l:'Fecha',t:'date',req:true},
      {k:'cantidad',l:'Cantidad',t:'number'}
    ],
    row:function(r,i){ return [i+1,r.personas||0,r.calificadas||0,r.f||0,r.m||0,r.comunidad||'-',r.direccion||'-',r.parroquia||'-',fd(r.fecha),r.cantidad||0]; },
    sum:function(d){ return ['TOTAL',sv(d,'personas'),sv(d,'calificadas'),sv(d,'f'),sv(d,'m'),'','','','',sv(d,'cantidad')]; },
    locKey:'direccion'
  }
];
