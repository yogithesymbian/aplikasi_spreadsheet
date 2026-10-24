export const LOOKUP_POLICIES = Object.freeze([
  "NAME_ONLY",
  "ID_ONLY",
  "NAME_OR_ID",
  "NAME_AND_ID"
]);

export function normalizeName(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/gu, " ")
    .toLocaleLowerCase("id-ID");
}

export function normalizeMemberId(value) {
  return String(value ?? "").normalize("NFKC").trim().toUpperCase();
}

export function maskMemberId(value) {
  const id = normalizeMemberId(value);
  if (!id) return "";
  const suffix = id.slice(-3);
  const prefixEnd = id.indexOf("-") >= 0 ? id.indexOf("-") + 1 : Math.min(3, id.length);
  const prefix = id.slice(0, prefixEnd);
  return `${prefix}•••${suffix}`;
}

export function validateLookup({ method, name, memberId, policy, idPattern }) {
  const errors = {};
  const allowed = LOOKUP_POLICIES.includes(policy) ? policy : "NAME_OR_ID";
  const needsName = allowed === "NAME_AND_ID" || method === "name";
  const needsId = allowed === "NAME_AND_ID" || method === "id";

  if ((allowed === "NAME_ONLY" && method !== "name") || (allowed === "ID_ONLY" && method !== "id")) {
    errors.form = "Metode pencarian tidak tersedia.";
  }

  if (needsName) {
    const normalized = normalizeName(name);
    if (normalized.length < 3) errors.name = "Masukkan minimal 3 karakter nama.";
    else if (normalized.length > 120) errors.name = "Nama terlalu panjang.";
  }

  if (needsId) {
    const normalized = normalizeMemberId(memberId);
    if (!normalized) errors.memberId = "Masukkan ID anggota.";
    else if (normalized.length > 64) errors.memberId = "ID anggota terlalu panjang.";
    else if (idPattern) {
      try {
        if (!new RegExp(idPattern, "u").test(normalized)) errors.memberId = "Format ID anggota belum sesuai.";
      } catch {
        errors.form = "Konfigurasi pola ID tidak valid.";
      }
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function findDemoMember(records, { method, name, memberId }) {
  const active = records.filter((record) => record.status === "AKTIF");
  const normalizedName = normalizeName(name);
  const normalizedId = normalizeMemberId(memberId);

  let matches;
  if (method === "name_and_id") {
    matches = active.filter(
      (record) => normalizeName(record.name) === normalizedName && normalizeMemberId(record.memberId) === normalizedId
    );
  } else if (method === "id") {
    matches = active.filter((record) => normalizeMemberId(record.memberId) === normalizedId);
  } else {
    matches = active.filter((record) => normalizeName(record.name) === normalizedName);
  }

  if (matches.length !== 1) return { ok: true, found: false, status: "TIDAK_DITEMUKAN" };
  const member = matches[0];
  return {
    ok: true,
    found: true,
    displayName: member.name,
    maskedMemberId: maskMemberId(member.memberId),
    status: "TERDAFTAR"
  };
}
