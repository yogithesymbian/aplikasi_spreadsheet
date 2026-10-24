window.APP_CONFIG = Object.freeze({
  organizationName: "Cek Anggota",
  mode: "api",
  lookupPolicy: "NAME_OR_ID",
  endpoint: "https://script.google.com/macros/s/AKfycbzHMD3KXhWS2tu3y7aO-r1IskFYsUQYZcLKYaVQldIj720qZqj0ZbxMcV752SG-RqxIcw/exec",
  memberIdPattern: "^[A-Z]{3}-[0-9]{6}$",
  memberIdExample: "AGT-000123",
  requestTimeoutMs: 10000,
  demoRecords: Object.freeze([
    Object.freeze({ memberId: "AGT-000123", name: "Siti Rahmawati", status: "AKTIF" }),
    Object.freeze({ memberId: "AGT-000456", name: "Budi Santoso", status: "AKTIF" }),
    Object.freeze({ memberId: "AGT-000789", name: "Rina Kartika", status: "NONAKTIF" })
  ])
});
