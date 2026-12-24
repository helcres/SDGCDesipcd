/**
 * SDGC DESIPcD - Conector Google Drive para Gestor de Archivos y Fotos
 *
 * Pasos de instalacion (una sola vez):
 * 1. Abre https://script.google.com con tu cuenta Google (15 GB gratis).
 * 2. Crea un proyecto nuevo, borra el codigo por defecto y pega este archivo.
 * 3. Pulsa "Implementar" -> "Nueva implementacion" -> tipo "Aplicacion web".
 *    - Ejecutar como: Yo (tu cuenta)
 *    - Quien tiene acceso: Cualquier persona
 * 4. Autoriza permisos de Drive, copia la URL terminada en /exec y pegala
 *    en la web: Gestor -> Configurar Google Drive.
 */

var ROOT_FOLDER_NAME = 'SDGC_DESIPcD_Archivos';

/**
 * Ejecuta esta funcion una sola vez desde el editor de Apps Script
 * si deseas forzar el cuadro de autorizacion de permisos de Google Drive.
 */
function autorizarPermisosDrive() {
  var root = getOrCreateFolder(null, ROOT_FOLDER_NAME);
  Logger.log('Carpeta lista: ' + root.getName() + ' (ID: ' + root.getId() + ')');
  return root.getId();
}

function getOrCreateFolder(parent, name) {
  var clean = String(name || 'GENERAL').trim() || 'GENERAL';
  var iter = parent ? parent.getFoldersByName(clean) : DriveApp.getFoldersByName(clean);
  if (iter.hasNext()) {
    return iter.next();
  }
  return parent ? parent.createFolder(clean) : DriveApp.createFolder(clean);
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    var root = getOrCreateFolder(null, ROOT_FOLDER_NAME);
    return jsonOut({
      ok: true,
      folderName: root.getName(),
      message: 'Conector SDGC DESIPcD activo'
    });
  } catch (err) {
    return jsonOut({ ok: false, msg: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);
    var action = data.action || '';

    if (action === 'ping') {
      var root = getOrCreateFolder(null, ROOT_FOLDER_NAME);
      var limit = DriveApp.getStorageLimit();
      var used = DriveApp.getStorageUsed();
      return jsonOut({
        ok: true,
        folderName: root.getName(),
        freeBytes: (limit > 0) ? Math.max(0, limit - used) : -1
      });
    }

    if (action === 'upload') {
      if (!data.base64 || !data.name) {
        return jsonOut({ ok: false, msg: 'Faltan datos del archivo.' });
      }
      var rootFolder = getOrCreateFolder(null, ROOT_FOLDER_NAME);
      var targetFolder = getOrCreateFolder(rootFolder, data.categoria || 'GENERAL');
      var mimeType = data.mimeType || 'application/octet-stream';
      var bytes = Utilities.base64Decode(data.base64);
      var blob = Utilities.newBlob(bytes, mimeType, data.name);
      var file = targetFolder.createFile(blob);

      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

      var fileId = file.getId();
      return jsonOut({
        ok: true,
        fileId: fileId,
        name: file.getName(),
        mimeType: file.getMimeType(),
        size: file.getSize(),
        viewUrl: 'https://drive.google.com/file/d/' + fileId + '/view',
        previewUrl: 'https://drive.google.com/file/d/' + fileId + '/preview',
        thumbUrl: 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w800',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + fileId
      });
    }

    if (action === 'delete') {
      if (!data.fileId) {
        return jsonOut({ ok: false, msg: 'Falta fileId.' });
      }
      DriveApp.getFileById(data.fileId).setTrashed(true);
      return jsonOut({ ok: true });
    }

    return jsonOut({ ok: false, msg: 'Accion no soportada: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, msg: err.message || String(err) });
  }
}
