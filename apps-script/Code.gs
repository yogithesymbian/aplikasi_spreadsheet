const LOOKUP_POLICIES = ['NAME_ONLY', 'ID_ONLY', 'NAME_OR_ID', 'NAME_AND_ID'];

/**
 * Jalankan satu kali setelah file template dikonversi menjadi Google Sheets.
 * Fungsi ini menyiapkan sheet, dropdown, format, properti, dan tab internal.
 */
function setupProject() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error('Buka Apps Script dari file Google Sheets melalui Extensions → Apps Script.');

  const headers = ['id_anggota', 'nama', 'status', 'updated_at', 'catatan_internal'];
  const anggota = spreadsheet.getSheetByName('Anggota') || spreadsheet.insertSheet('Anggota');
  anggota.getRange(1, 1, 1, headers.length).setValues([headers]);
  anggota.setFrozenRows(1);
  anggota.getRange('A:A').setNumberFormat('@');
  anggota.getRange('D:D').setNumberFormat('@');
  anggota.getRange(1, 1, 1, headers.length)
    .setBackground('#080808')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold');
  anggota.setColumnWidth(1, 150);
  anggota.setColumnWidth(2, 230);
  anggota.setColumnWidth(3, 120);
  anggota.setColumnWidth(4, 220);
  anggota.setColumnWidth(5, 260);

  const statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['AKTIF', 'NONAKTIF'], true)
    .setAllowInvalid(false)
    .setHelpText('Pilih AKTIF atau NONAKTIF.')
    .build();
  anggota.getRange(2, 3, Math.max(anggota.getMaxRows() - 1, 1), 1).setDataValidation(statusRule);

  const staging = ensureInternalSheet_(spreadsheet, 'Import_Staging', headers);
  const syncLog = ensureInternalSheet_(spreadsheet, 'Sync_Log', ['timestamp', 'source', 'status', 'row_count', 'message']);
  if (!staging.isSheetHidden()) staging.hideSheet();
  if (!syncLog.isSheetHidden()) syncLog.hideSheet();

  const properties = PropertiesService.getScriptProperties();
  properties.setProperties({
    SPREADSHEET_ID: spreadsheet.getId(),
    ACTIVE_SHEET_NAME: 'Anggota',
    LOOKUP_POLICY: properties.getProperty('LOOKUP_POLICY') || 'NAME_OR_ID',
    MEMBER_ID_PATTERN: properties.getProperty('MEMBER_ID_PATTERN') || '^[A-Z]{3}-[0-9]{6}$',
    DATA_VERSION: String(Date.now())
  });

  fillMissingTimestamps_(anggota);
  spreadsheet.setActiveSheet(anggota);
  spreadsheet.toast('Template siap. Edit hanya tab Anggota.', 'Cek Anggota', 8);
  return 'SETUP_OK';
}

/** Mengisi updated_at otomatis setiap ID, nama, atau status diedit. */
function onEdit(event) {
  if (!event || !event.range) return;
  const range = event.range;
  const sheet = range.getSheet();
  if (sheet.getName() !== 'Anggota' || range.getRow() < 2) return;

  const firstColumn = range.getColumn();
  const lastColumn = range.getLastColumn();
  if (firstColumn > 3 || lastColumn < 1) return;

  const firstRow = Math.max(range.getRow(), 2);
  const lastRow = range.getLastRow();
  for (let row = firstRow; row <= lastRow; row += 1) {
    const dataRange = sheet.getRange(row, 1, 1, 3);
    const values = dataRange.getDisplayValues()[0];
    const memberId = normalizeMemberId_(values[0]);
    const name = String(values[1] || '').trim().replace(/\s+/g, ' ');
    const status = String(values[2] || '').trim().toUpperCase();

    if (memberId !== values[0]) sheet.getRange(row, 1).setValue(memberId);
    if (name !== values[1]) sheet.getRange(row, 2).setValue(name);
    if (status !== values[2]) sheet.getRange(row, 3).setValue(status);

    const hasData = memberId || name || status;
    sheet.getRange(row, 4).setValue(hasData ? new Date().toISOString() : '');
  }

  PropertiesService.getScriptProperties().setProperty('DATA_VERSION', String(Date.now()));
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Cek Anggota')
    .addItem('Setup / perbaiki template', 'setupProject')
    .addToUi();
}

function ensureInternalSheet_(spreadsheet, name, headers) {
  const sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.setFrozenRows(1);
  return sheet;
}

function fillMissingTimestamps_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const values = sheet.getRange(2, 1, lastRow - 1, 4).getDisplayValues();
  const now = new Date().toISOString();
  const timestamps = values.map(function (row) {
    return [row[3] || (row[0] || row[1] || row[2] ? now : '')];
  });
  sheet.getRange(2, 4, timestamps.length, 1).setValues(timestamps);
}

function doGet(event) {
  try {
    const params = (event && event.parameter) || {};
    const config = getConfig_();
    const method = String(params.method || '').toLowerCase();
    const name = normalizeName_(params.name);
    const memberId = normalizeMemberId_(params.memberId);

    validateRequest_(config, method, name, memberId);
    const result = findMember_(config, method, name, memberId);
    return json_(result);
  } catch (error) {
    console.error(error && error.stack ? error.stack : String(error));
    return json_({ ok: false, found: false, error: 'INVALID_REQUEST' });
  }
}

function getConfig_() {
  const properties = PropertiesService.getScriptProperties();
  const policy = properties.getProperty('LOOKUP_POLICY') || 'NAME_OR_ID';
  if (LOOKUP_POLICIES.indexOf(policy) === -1) throw new Error('LOOKUP_POLICY tidak valid.');
  const spreadsheetId = properties.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) throw new Error('SPREADSHEET_ID belum diatur.');
  return {
    spreadsheetId: spreadsheetId,
    sheetName: properties.getProperty('ACTIVE_SHEET_NAME') || 'Anggota',
    policy: policy,
    idPattern: properties.getProperty('MEMBER_ID_PATTERN') || '^[A-Z]{3}-[0-9]{6}$',
    dataVersion: properties.getProperty('DATA_VERSION') || '1'
  };
}

function validateRequest_(config, method, name, memberId) {
  const allowed = {
    NAME_ONLY: ['name'],
    ID_ONLY: ['id'],
    NAME_OR_ID: ['name', 'id'],
    NAME_AND_ID: ['name_and_id']
  }[config.policy];
  if (allowed.indexOf(method) === -1) throw new Error('Metode lookup tidak diizinkan.');
  if ((method === 'name' || method === 'name_and_id') && (name.length < 3 || name.length > 120)) {
    throw new Error('Nama tidak valid.');
  }
  if (method === 'id' || method === 'name_and_id') {
    if (!memberId || memberId.length > 64 || !new RegExp(config.idPattern).test(memberId)) {
      throw new Error('ID anggota tidak valid.');
    }
  }
}

function findMember_(config, method, name, memberId) {
  const cache = CacheService.getScriptCache();
  const cacheKey = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, [config.dataVersion, method, name, memberId].join('|'))
  );
  const cached = cache.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const sheet = SpreadsheetApp.openById(config.spreadsheetId).getSheetByName(config.sheetName);
  if (!sheet) throw new Error('Sheet anggota tidak ditemukan.');
  const values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) return { ok: true, found: false, status: 'TIDAK_DITEMUKAN' };

  const headers = values[0].map(normalizeHeader_);
  const idIndex = headers.indexOf('id_anggota');
  const nameIndex = headers.indexOf('nama');
  const statusIndex = headers.indexOf('status');
  if ([idIndex, nameIndex, statusIndex].some(function (index) { return index < 0; })) {
    throw new Error('Header wajib tidak lengkap.');
  }

  const matches = values.slice(1).filter(function (row) {
    if (String(row[statusIndex]).trim().toUpperCase() !== 'AKTIF') return false;
    const rowName = normalizeName_(row[nameIndex]);
    const rowId = normalizeMemberId_(row[idIndex]);
    if (method === 'id') return rowId === memberId;
    if (method === 'name_and_id') return rowName === name && rowId === memberId;
    return rowName === name;
  });

  const result = matches.length === 1
    ? {
        ok: true,
        found: true,
        displayName: String(matches[0][nameIndex]).trim(),
        maskedMemberId: maskMemberId_(matches[0][idIndex]),
        status: 'TERDAFTAR'
      }
    : { ok: true, found: false, status: 'TIDAK_DITEMUKAN' };

  cache.put(cacheKey, JSON.stringify(result), 60);
  return result;
}

function normalizeName_(value) {
  return String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID');
}

function normalizeMemberId_(value) {
  return String(value || '').normalize('NFKC').trim().toUpperCase();
}

function normalizeHeader_(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, '_');
}

function maskMemberId_(value) {
  const id = normalizeMemberId_(value);
  if (!id) return '';
  const dash = id.indexOf('-');
  const prefix = dash >= 0 ? id.slice(0, dash + 1) : id.slice(0, Math.min(3, id.length));
  return prefix + '•••' + id.slice(-3);
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}
