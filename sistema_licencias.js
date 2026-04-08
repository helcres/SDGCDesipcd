// ═══════════════════════════════════════════════════════════════════════
// ARCHIVO DE LICENCIAS — sistema_licencias.js
//
// CÓMO EDITAR:
//   - Cambia el texto a la DERECHA de los dos puntos para cambiar el nombre
//   - Cambia el texto a la IZQUIERDA (entre comillas) para cambiar el código
//   - Agrega líneas nuevas con coma al final (excepto la última)
//   - IMPORTANTE: cada nombre debe ir entre comillas simples ' '
//   - Guarda y sube a GitHub — Vercel aplica el cambio en ~1 minuto
//
// FORMATO:  'CODIGO': 'Nombre Completo',
// ═══════════════════════════════════════════════════════════════════════

window.USERS = {
  '14253': 'Manuel Aumaitre',
  '67890': 'Benis Guzman',
  '11111': 'Anais Vasquez'
};

// Las licencias validas se generan automaticamente desde USERS
window.LICENSES = Object.keys(window.USERS);
