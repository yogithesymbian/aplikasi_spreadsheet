import test from "node:test";
import assert from "node:assert/strict";
import {
  findDemoMember,
  maskMemberId,
  normalizeMemberId,
  normalizeName,
  validateLookup
} from "../dist/core.mjs";

const records = [
  { memberId: "AGT-000123", name: "Siti Rahmawati", status: "AKTIF" },
  { memberId: "AGT-000456", name: "Budi Santoso", status: "NONAKTIF" }
];

test("normalisasi nama merapikan Unicode, kapitalisasi, dan spasi", () => {
  assert.equal(normalizeName("  SITI   Rahmawati  "), "siti rahmawati");
  assert.equal(normalizeName("Ａｎｄｉ"), "andi");
});

test("normalisasi ID mempertahankan nol di depan", () => {
  assert.equal(normalizeMemberId(" agt-000123 "), "AGT-000123");
  assert.equal(maskMemberId("AGT-000123"), "AGT-•••123");
});

test("validasi mengikuti metode pencarian", () => {
  const id = validateLookup({
    method: "id",
    memberId: "AGT-000123",
    policy: "NAME_OR_ID",
    idPattern: "^[A-Z]{3}-[0-9]{6}$"
  });
  assert.equal(id.valid, true);

  const invalid = validateLookup({
    method: "id",
    memberId: "123",
    policy: "NAME_OR_ID",
    idPattern: "^[A-Z]{3}-[0-9]{6}$"
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.memberId);
});

test("demo lookup hanya mengembalikan anggota aktif exact-match", () => {
  const found = findDemoMember(records, { method: "name", name: "siti rahmawati" });
  assert.equal(found.found, true);
  assert.equal(found.maskedMemberId, "AGT-•••123");

  const inactive = findDemoMember(records, { method: "id", memberId: "AGT-000456" });
  assert.equal(inactive.found, false);
});
