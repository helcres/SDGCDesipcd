// ═══════════════════════════════════════════════════════════════
// ARCHIVO DE LICENCIAS — sistema_licencias.js
// Modifica este archivo para gestionar los accesos al sistema.
// Copia ambos archivos (HTML + JS) en la misma carpeta.
// ═══════════════════════════════════════════════════════════════

window.USERS = {
  '12345': 'Manuel Aumaitre',
  '67890': 'Benis Guzman',
  '11111': 'Anais Vasquéz',
};

// Las licencias validas se extraen automaticamente de USERS
window.LICENSES = Object.keys(window.USERS);
