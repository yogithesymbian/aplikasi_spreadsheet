function syncExcelToSheet() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sinkronisasi lain masih berjalan.');

  const properties = PropertiesService.getScriptProperties();
  const sourceId = properties.getProperty('SOURCE_XLSX_FILE_ID');
  const spreadsheetId = properties.getProperty('SPREADSHEET_ID');
  const activeName = properties.getProperty('ACTIVE_SHEET_NAME') || 'Anggota';
  const stagingName = properties.getProperty('STAGING_SHEET_NAME') || 'Import_Staging';
  let temporaryId = '';
  let destination;

  try {
    if (!sourceId || !spreadsheetId) throw new Error('SOURCE_XLSX_FILE_ID atau SPREADSHEET_ID belum diatur.');
    destination = SpreadsheetApp.openById(spreadsheetId);
    const metadata = Drive.Files.get(sourceId, { fields: 'id,name,modifiedTime' });
    if (metadata.modifiedTime === properties.getProperty('LAST_SOURCE_UPDATED')) return;

    const blob = DriveApp.getFileById(sourceId).getBlob();
    const temporary = Drive.Files.create(
      { name: 'cek-anggota-import-' + Date.now(), mimeType: MimeType.GOOGLE_SHEETS },
      blob,
      { fields: 'id' }
    );
    temporaryId = temporary.id;
    const imported = SpreadsheetApp.openById(temporaryId).getSheets()[0].getDataRange().getDisplayValues();
    const canonical = validateAndCanonicalize_(imported);

    const staging = destination.getSheetByName(stagingName) || destination.insertSheet(stagingName);
    replaceSheetValues_(staging, canonical);
    SpreadsheetApp.flush();

    const active = destination.getSheetByName(activeName) || destination.insertSheet(activeName);
    replaceSheetValues_(active, canonical);
    properties.setProperties({
      LAST_SOURCE_UPDATED: metadata.modifiedTime,
      DATA_VERSION: String(Date.now())
    });
    appendSyncLog_(destination, metadata.name || sourceId, 'SUCCESS', canonical.length - 1, 'Sinkronisasi selesai.');
  } catch (error) {
    if (destination) appendSyncLog_(destination, sourceId || 'unknown', 'FAILED', 0, error.message || String(error));
    throw error;
  } finally {
    if (temporaryId) {
      try { DriveApp.getFileById(temporaryId).setTrashed(true); } catch (cleanupError) { console.error(cleanupError); }
    }
    lock.releaseLock();
  }
}

function installSyncTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(function (trigger) { return trigger.getHandlerFunction() === 'syncExcelToSheet'; })
    .forEach(function (trigger) { ScriptApp.deleteTrigger(trigger); });
  ScriptApp.newTrigger('syncExcelToSheet').timeBased().everyMinutes(15).create();
}
