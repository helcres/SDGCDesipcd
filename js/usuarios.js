// ═══════════════════════════════════════════════════════════════════════════════
// MÓDULO ADMIN: GESTIÓN PRIVADA DE USUARIOS Y ACCESOS (SUPABASE RPC)
// ═══════════════════════════════════════════════════════════════════════════════

(function(){
  var _users = [];
  var _editUserId = null;

  function loadUsers(){
    if(!isAdmin() || !supa) return;
    var wrap = document.getElementById('usr-wrap');
    if(wrap) wrap.innerHTML = '<p style="padding:28px;text-align:center;color:var(--text3)">Cargando usuarios...</p>';

    supa.rpc('admin_listar_usuarios', { p_admin_codigo: currentUser }).then(function(res){
      if(res.error){
        if(wrap){
          wrap.innerHTML = '<div style="padding:26px;text-align:center;color:var(--danger)">No se pudo cargar la lista de usuarios: ' + esc(res.error.message) + '<br><span style="font-size:11.5px;color:var(--text3)">Verifica haber ejecutado <strong>supabase_usuarios.sql</strong> en Supabase.</span></div>';
        }
        return;
      }
      _users = Array.isArray(res.data) ? res.data : [];
      renderUsers();
    });
  }

  function renderUsers(){
    var bdg = document.getElementById('usr-bdg');
    if(bdg) bdg.textContent = _users.length + ' usuario' + (_users.length !== 1 ? 's' : '');

    var kpiEl = document.getElementById('usr-kpis');
    if(kpiEl){
      var totAct = _users.filter(function(u){ return u.activo; }).length;
      var totAdm = _users.filter(function(u){ return u.rol === 'admin'; }).length;
      kpiEl.innerHTML = [
        {l:'Total Usuarios',   v:_users.length, sub:'Registrados en Supabase', c:'#1e6fbf'},
        {l:'Accesos Activos',  v:totAct,        sub:'Habilitados para ingresar', c:'#059669'},
        {l:'Administradores',  v:totAdm,        sub:'Con control de accesos y auditoría', c:'#dc2626'}
      ].map(function(k){
        return '<div class="kpi" style="border-left-color:'+k.c+'"><div class="kpi-l">'+k.l+'</div><div class="kpi-v" style="color:'+k.c+'">'+k.v+'</div><div class="kpi-s">'+k.sub+'</div></div>';
      }).join('');
    }

    var wrap = document.getElementById('usr-wrap');
    if(!wrap) return;
    if(!_users.length){
      wrap.innerHTML = '<p style="padding:28px;text-align:center;color:var(--text3)">Sin usuarios registrados</p>';
      return;
    }

    var th = '<thead><tr><th>ID</th><th>Nombre Completo</th><th>Código (protegido)</th><th>Rol</th><th>Estado</th><th>Creado</th><th style="width:210px">Acciones</th></tr></thead>';
    var tb = '<tbody>' + _users.map(function(u){
      var rolBadge = u.rol === 'admin'
        ? '<span style="padding:2px 9px;border-radius:999px;font-size:10.5px;font-weight:700;background:var(--danger-bg);color:var(--danger)">Administrador</span>'
        : '<span style="padding:2px 9px;border-radius:999px;font-size:10.5px;font-weight:700;background:var(--accent-bg);color:var(--accent)">Usuario</span>';
      var stBadge = u.activo
        ? '<span class="ab-add">Activo</span>'
        : '<span class="ab-del">Inactivo</span>';
      var created = u.creado_en ? new Date(u.creado_en).toLocaleDateString('es-VE') : '—';
      return '<tr>'
        + '<td>#'+u.id+'</td>'
        + '<td style="font-weight:600">'+esc(u.nombre)+'</td>'
        + '<td><code style="font-family:var(--mono);background:var(--surface2);padding:3px 8px;border-radius:6px;font-size:11.5px">'+esc(u.codigo_hint||'***')+'</code></td>'
        + '<td>'+rolBadge+'</td>'
        + '<td>'+stBadge+'</td>'
        + '<td style="font-size:11.5px;color:var(--text2)">'+esc(created)+'</td>'
        + '<td><div class="td-act">'
        + '<button class="btn btn-secondary btn-sm" onclick="window._usrEdit('+u.id+')">Editar / Código</button>'
        + '<button class="btn btn-secondary btn-sm" onclick="window._usrToggle('+u.id+')">'+(u.activo ? 'Desactivar' : 'Activar')+'</button>'
        + '<button class="btn btn-danger btn-sm" onclick="window._usrDel('+u.id+')">Eliminar</button>'
        + '</div></td></tr>';
    }).join('') + '</tbody>';

    wrap.innerHTML = '<table class="dt">' + th + tb + '</table>';
  }

  function buildUserForm(u){
    var isEdit = !!u;
    u = u || {nombre:'', rol:'usuario', activo:true};
    return '<div class="fg">'
      + '<div class="fg-group full"><label class="fg-lbl">Nombre Completo<span class="req">*</span></label>'
      + '<input class="fg-ctrl" type="text" id="uf-nombre" value="'+esc(u.nombre)+'" placeholder="Ej: Maria Perez" required></div>'
      + '<div class="fg-group full"><label class="fg-lbl">'+(isEdit ? 'Nuevo Código de Acceso (dejar vacío para mantener el actual)' : 'Código de Acceso Propio')+(isEdit ? '' : '<span class="req">*</span>')+'</label>'
      + '<input class="fg-ctrl" type="text" id="uf-codigo" value="" placeholder="'+(isEdit ? 'Escribe solo si deseas cambiar su código (mín. 4 caracteres)' : 'Ej: 48291 o BENIS2026 (mín. 4 caracteres)')+'" style="font-family:var(--mono);letter-spacing:.08em" oninput="this.value=this.value.toUpperCase()"></div>'
      + '<div class="fg-group"><label class="fg-lbl">Rol en el Sistema</label>'
      + '<select class="fg-ctrl" id="uf-rol">'
      + '<option value="usuario"'+(u.rol==='usuario'?' selected':'')+'>Usuario estándar</option>'
      + '<option value="admin"'+(u.rol==='admin'?' selected':'')+'>Administrador</option></select></div>'
      + '<div class="fg-group"><label class="fg-lbl">Estado de Acceso</label>'
      + '<select class="fg-ctrl" id="uf-activo">'
      + '<option value="true"'+(u.activo!==false?' selected':'')+'>Activo (puede ingresar)</option>'
      + '<option value="false"'+(u.activo===false?' selected':'')+'>Inactivo (bloqueado)</option></select></div>'
      + '<div style="grid-column:1/-1;font-size:11.5px;color:var(--text3);background:var(--surface2);padding:9px 12px;border-radius:var(--rs)">'
      + 'El código se guarda cifrado con huella <strong>SHA-256</strong> directamente en Supabase y nunca aparece en el código fuente de la página.'
      + '</div></div>';
  }

  function openAddUser(){
    if(!isAdmin()) return;
    _editUserId = null;
    setModalFooterVisible(true);
    modalSaveHandler = saveUser;
    document.getElementById('m-title').textContent = 'Nuevo Usuario Autorizado';
    document.getElementById('m-sub').textContent   = 'Asignar nombre, código propio y permisos';
    document.getElementById('m-body').innerHTML    = buildUserForm(null);
    document.getElementById('modal').classList.add('open');
  }

  function openEditUser(id){
    if(!isAdmin()) return;
    var u = _users.find(function(x){ return Number(x.id) === Number(id); });
    if(!u){ showToast('Usuario no encontrado', 'err'); return; }
    _editUserId = u.id;
    setModalFooterVisible(true);
    modalSaveHandler = saveUser;
    document.getElementById('m-title').textContent = 'Editar Usuario #' + u.id;
    document.getElementById('m-sub').textContent   = u.nombre + ' (' + (u.codigo_hint || '***') + ')';
    document.getElementById('m-body').innerHTML    = buildUserForm(u);
    document.getElementById('modal').classList.add('open');
  }

  function saveUser(){
    var nombre = (document.getElementById('uf-nombre').value || '').trim();
    var codigo = (document.getElementById('uf-codigo').value || '').trim().toUpperCase();
    var rol    = document.getElementById('uf-rol').value;
    var activo = document.getElementById('uf-activo').value === 'true';

    if(!nombre){ showToast('El nombre es obligatorio', 'err'); return; }
    if(_editUserId === null && codigo.length < 4){
      showToast('El código debe tener al menos 4 caracteres', 'err');
      return;
    }
    if(_editUserId !== null && codigo !== '' && codigo.length < 4){
      showToast('El nuevo código debe tener al menos 4 caracteres', 'err');
      return;
    }

    var targetId = _editUserId;
    closeModal();
    showToast('Guardando usuario...');

    supa.rpc('admin_guardar_usuario', {
      p_admin_codigo: currentUser,
      p_id:           targetId,
      p_nombre:       nombre,
      p_nuevo_codigo: codigo,
      p_rol:          rol,
      p_activo:       activo
    }).then(function(res){
      if(res.error){
        showToast('Error: ' + res.error.message, 'err');
        return;
      }
      var d = res.data || {};
      if(!d.ok){
        showToast(d.msg || 'No se pudo guardar', 'err');
        return;
      }
      if(d.updated_self){
        currentUserName = nombre;
        sessionStorage.setItem('desipcd_name', nombre);
        if(codigo){
          currentUser = codigo;
          sessionStorage.setItem('desipcd_user', codigo);
        }
        document.getElementById('user-badge').textContent = currentUserName + (isAdmin() ? ' (Admin)' : '');
      }
      logAudit(targetId ? 'EDITAR' : 'AGREGAR', 'Usuarios', nombre + ' (' + rol + ')');
      showToast(targetId ? 'Usuario actualizado' : 'Usuario creado');
      loadUsers();
    });
  }

  function toggleUserActive(id){
    if(!isAdmin()) return;
    var u = _users.find(function(x){ return Number(x.id) === Number(id); });
    if(!u) return;
    var nextState = !u.activo;
    supa.rpc('admin_guardar_usuario', {
      p_admin_codigo: currentUser,
      p_id:           u.id,
      p_nombre:       u.nombre,
      p_nuevo_codigo: '',
      p_rol:          u.rol,
      p_activo:       nextState
    }).then(function(res){
      if(res.error){ showToast('Error: ' + res.error.message, 'err'); return; }
      var d = res.data || {};
      if(!d.ok){ showToast(d.msg || 'Acción no permitida', 'err'); return; }
      logAudit('EDITAR', 'Usuarios', u.nombre + ' -> ' + (nextState ? 'Activo' : 'Inactivo'));
      showToast(u.nombre + (nextState ? ' activado' : ' desactivado'));
      loadUsers();
    });
  }

  function execDeleteUser(id){
    showToast('Eliminando usuario...');
    supa.rpc('admin_eliminar_usuario', {
      p_admin_codigo: currentUser,
      p_id:           id
    }).then(function(res){
      if(res.error){ showToast('Error: ' + res.error.message, 'err'); return; }
      var d = res.data || {};
      if(!d.ok){ showToast(d.msg || 'No se pudo eliminar', 'err'); return; }
      logAudit('ELIMINAR', 'Usuarios', 'Usuario #' + id);
      showToast('Usuario eliminado');
      loadUsers();
    });
  }

  window._usrLoad       = loadUsers;
  window._usrOpenAdd    = openAddUser;
  window._usrEdit       = openEditUser;
  window._usrToggle     = toggleUserActive;
  window._usrDel        = function(id){ confirmDelete(id, 'usuarios_sistema'); };
  window._usrExecDelete = execDeleteUser;
})();
