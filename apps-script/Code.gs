const LOOKUP_POLICIES = ['NAME_ONLY', 'ID_ONLY', 'NAME_OR_ID', 'NAME_AND_ID'];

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
