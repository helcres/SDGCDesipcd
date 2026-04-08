// ═══════════════════════════════════════════════════════════════
// ARCHIVO DE LICENCIAS — sistema_licencias.js
// Modifica este archivo para gestionar los accesos al sistema.
// Copia ambos archivos (HTML + JS) en la misma carpeta.
// ═══════════════════════════════════════════════════════════════

window.USERS = {
  '12345': 'Administrador General',
  '67890': 'Coordinador de Salud',
  '11111': 'Licenciada Martinez',
  '22222': 'Dr. Rodriguez',
  '33333': 'Enfermera Lopez',
  'ADMIN1': 'Admin Principal',
  'ADMIN2': 'Admin Secundario',
  'SALUD1': 'Equipo Salud 1',
  'SALUD2': 'Equipo Salud 2',
  'DIREC1': 'Directora Estadal'
};

// Las licencias validas se extraen automaticamente de USERS
window.LICENSES = Object.keys(window.USERS);
