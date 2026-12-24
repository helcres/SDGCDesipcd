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

function normalizeCategoryPath(rawPath) {
  var parts = String(rawPath || 'GENERAL')
    .split('/')
    .map(function(p) { return p.trim().replace(/\s+/g, ' ').toUpperCase(); })
    .filter(function(p) { return !!p; });
  return parts.length ? parts : ['GENERAL'];
}

function getOrCreateCategoryFolder(rootFolder, rawPath) {
  var parts = normalizeCategoryPath(rawPath);
  var current = rootFolder;
  for (var i = 0; i < parts.length; i++) {
    current = getOrCreateFolder(current, parts[i]);
  }
  return { folder: current, name: parts.join(' / ') };
}

function scanDriveTree(folder, prefix, depth, knownMap, out) {
  var catName = prefix || 'GENERAL';
  var files = folder.getFiles();
  var tz = Session.getScriptTimeZone() || 'GMT-4';
  while (files.hasNext()) {
    var file = files.next();
    if (file.isTrashed()) continue;
    var id = file.getId();
    var name = file.getName();
    out.presentIds.push(id);
    if (knownMap[id]) {
      out.existingFiles.push({
        fileId: id,
        name: name,
        categoria: catName
      });
    } else {
      try {
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (errShare) {}
      var mimeType = file.getMimeType() || 'application/octet-stream';
      var fecha = '';
      try {
        fecha = Utilities.formatDate(file.getDateCreated(), tz, 'yyyy-MM-dd');
      } catch (errDate) {}
      out.newFiles.push({
        fileId: id,
        name: name,
        categoria: catName,
        descripcion: file.getDescription() || '',
        mimeType: mimeType,
        size: file.getSize() || 0,
        fecha: fecha,
        viewUrl: 'https://drive.google.com/file/d/' + id + '/view',
        previewUrl: 'https://drive.google.com/file/d/' + id + '/preview',
        thumbUrl: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w800',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + id
      });
    }
  }

  if (depth >= 3) return;
  var subs = folder.getFolders();
  while (subs.hasNext()) {
    var sub = subs.next();
    if (sub.isTrashed()) continue;
    var subName = String(sub.getName() || '').trim().replace(/\s+/g, ' ').toUpperCase();
    if (!subName) continue;
    var fullPath = prefix ? (prefix + ' / ' + subName) : subName;
    out.folders.push(fullPath);
    scanDriveTree(sub, fullPath, depth + 1, knownMap, out);
  }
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

    if (action === 'create_folder') {
      var catRaw = String(data.categoria || '').trim();
      if (!catRaw) {
        return jsonOut({ ok: false, msg: 'Falta el nombre de la carpeta.' });
      }
      var rootF = getOrCreateFolder(null, ROOT_FOLDER_NAME);
      var created = getOrCreateCategoryFolder(rootF, catRaw);
      return jsonOut({
        ok: true,
        folderName: created.name,
        folderId: created.folder.getId()
      });
    }

    if (action === 'list') {
      var listRoot = getOrCreateFolder(null, ROOT_FOLDER_NAME);
      var knownArr = Array.isArray(data.knownIds) ? data.knownIds : [];
      var knownMap = {};
      for (var k = 0; k < knownArr.length; k++) {
        if (knownArr[k]) knownMap[String(knownArr[k])] = true;
      }
      var out = {
        folders: [],
        presentIds: [],
        newFiles: [],
        existingFiles: []
      };
      scanDriveTree(listRoot, '', 0, knownMap, out);
      return jsonOut({
        ok: true,
        folders: out.folders,
        presentIds: out.presentIds,
        newFiles: out.newFiles,
        existingFiles: out.existingFiles
      });
    }

    if (action === 'upload') {
      if (!data.base64 || !data.name) {
        return jsonOut({ ok: false, msg: 'Faltan datos del archivo.' });
      }
      var rootFolder = getOrCreateFolder(null, ROOT_FOLDER_NAME);
      var catInfo = getOrCreateCategoryFolder(rootFolder, data.categoria || 'GENERAL');
      var targetFolder = catInfo.folder;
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
