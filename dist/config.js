window.APP_CONFIG = Object.freeze({
  organizationName: "Cek Anggota",
  mode: "demo",
  lookupPolicy: "NAME_OR_ID",
  endpoint: "",
  memberIdPattern: "^[A-Z]{3}-[0-9]{6}$",
  memberIdExample: "AGT-000123",
  requestTimeoutMs: 10000,
  demoRecords: Object.freeze([
    Object.freeze({ memberId: "AGT-000123", name: "Siti Rahmawati", status: "AKTIF" }),
    Object.freeze({ memberId: "AGT-000456", name: "Budi Santoso", status: "AKTIF" }),
    Object.freeze({ memberId: "AGT-000789", name: "Rina Kartika", status: "NONAKTIF" })
  ])
});
