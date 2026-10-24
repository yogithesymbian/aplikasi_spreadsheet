function validateAndCanonicalize_(values) {
  if (!values || values.length < 2) throw new Error('File sumber tidak memiliki data.');
  const headers = values[0].map(normalizeHeader_);
  const required = ['id_anggota', 'nama', 'status', 'updated_at'];
  const indexes = {};
  required.forEach(function (header) {
    const index = headers.indexOf(header);
    if (index < 0) throw new Error('Header wajib tidak ditemukan: ' + header);
    indexes[header] = index;
  });

  const idPatternText = PropertiesService.getScriptProperties().getProperty('MEMBER_ID_PATTERN') || '^[A-Z]{3}-[0-9]{6}$';
  const idPattern = new RegExp(idPatternText);
  const seenIds = {};
  const output = [required];

  values.slice(1).forEach(function (row, offset) {
    const rowNumber = offset + 2;
    if (row.every(function (cell) { return String(cell || '').trim() === ''; })) return;
    const id = normalizeMemberId_(row[indexes.id_anggota]);
    const name = String(row[indexes.nama] || '').trim().replace(/\s+/g, ' ');
    const status = String(row[indexes.status] || '').trim().toUpperCase();
    const updatedAt = String(row[indexes.updated_at] || '').trim();

    if (!idPattern.test(id)) throw new Error('Format ID tidak valid pada baris ' + rowNumber + '.');
    if (seenIds[id]) throw new Error('ID duplikat pada baris ' + rowNumber + '.');
    if (normalizeName_(name).length < 3) throw new Error('Nama tidak valid pada baris ' + rowNumber + '.');
    if (['AKTIF', 'NONAKTIF'].indexOf(status) === -1) throw new Error('Status tidak valid pada baris ' + rowNumber + '.');
    if (!updatedAt) throw new Error('updated_at kosong pada baris ' + rowNumber + '.');

    seenIds[id] = true;
    output.push([id, name, status, updatedAt]);
  });

  if (output.length < 2) throw new Error('Tidak ada baris anggota yang valid.');
  return output;
}

function replaceSheetValues_(sheet, values) {
  sheet.clearContents();
  sheet.getRange(1, 1, values.length, values[0].length).setValues(values);
  sheet.setFrozenRows(1);
  sheet.getRange(2, 1, Math.max(1, values.length - 1), 1).setNumberFormat('@');
}

function appendSyncLog_(spreadsheet, source, status, rowCount, message) {
  const sheet = spreadsheet.getSheetByName('Sync_Log') || spreadsheet.insertSheet('Sync_Log');
  if (sheet.getLastRow() === 0) sheet.appendRow(['timestamp', 'source', 'status', 'row_count', 'message']);
  sheet.appendRow([new Date().toISOString(), source, status, rowCount, String(message || '').slice(0, 500)]);
}
