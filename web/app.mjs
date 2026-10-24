import { findDemoMember, normalizeMemberId, validateLookup } from "./core.mjs";

const config = window.APP_CONFIG || {};
const policy = config.lookupPolicy || "NAME_OR_ID";
const state = { method: policy === "ID_ONLY" ? "id" : policy === "NAME_AND_ID" ? "name_and_id" : "name", request: 0 };

const elements = {
  form: document.querySelector("#form-check"),
  switcher: document.querySelector("#method-switcher"),
  tabs: [...document.querySelectorAll(".method-tab")],
  namePanel: document.querySelector("#panel-name"),
  idPanel: document.querySelector("#panel-id"),
  nameInput: document.querySelector("#member-name"),
  idInput: document.querySelector("#member-id"),
  nameError: document.querySelector("#name-error"),
  idError: document.querySelector("#id-error"),
  submit: document.querySelector("#submit-button"),
  submitLabel: document.querySelector("#submit-label"),
  result: document.querySelector("#result-panel"),
  resultIcon: document.querySelector("#result-icon"),
  resultTitle: document.querySelector("#result-title"),
  resultName: document.querySelector("#result-name"),
  resultId: document.querySelector("#result-id"),
  resultMessage: document.querySelector("#result-message"),
  searchAgain: document.querySelector("#search-again"),
  announcer: document.querySelector("#status-announcer"),
  demoBadge: document.querySelector("#demo-badge"),
  demoHint: document.querySelector("#demo-hint")
};

function applyConfiguration() {
  document.querySelectorAll("[data-organization-name]").forEach((node) => {
    node.textContent = config.organizationName || "Cek Anggota";
  });
  document.querySelector("#current-year").textContent = new Date().getFullYear();
  elements.idInput.placeholder = `Contoh: ${config.memberIdExample || "AGT-000123"}`;

  if (config.mode === "demo") {
    elements.demoBadge.hidden = false;
    elements.demoHint.hidden = false;
  }

  if (policy === "NAME_ONLY") {
    elements.switcher.hidden = true;
    selectMethod("name", false);
  } else if (policy === "ID_ONLY") {
    elements.switcher.hidden = true;
    selectMethod("id", false);
  } else if (policy === "NAME_AND_ID") {
    elements.switcher.hidden = true;
    state.method = "name_and_id";
    elements.namePanel.hidden = false;
    elements.idPanel.hidden = false;
  } else {
    selectMethod("name", false);
  }
}

function selectMethod(method, focus = true) {
  state.method = method;
  const isName = method === "name";
  elements.tabs.forEach((tab) => {
    const active = tab.dataset.method === method;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  elements.namePanel.hidden = !isName;
  elements.idPanel.hidden = isName;
  clearErrors();
  hideResult();
  if (focus) (isName ? elements.nameInput : elements.idInput).focus();
}

function clearErrors() {
  elements.nameError.textContent = "";
  elements.idError.textContent = "";
  elements.nameInput.removeAttribute("aria-invalid");
  elements.idInput.removeAttribute("aria-invalid");
}

function showErrors(errors) {
  if (errors.name) {
    elements.nameError.textContent = errors.name;
    elements.nameInput.setAttribute("aria-invalid", "true");
  }
  if (errors.memberId) {
    elements.idError.textContent = errors.memberId;
    elements.idInput.setAttribute("aria-invalid", "true");
  }
  const first = errors.name ? elements.nameInput : elements.idInput;
  first.focus();
}

function setLoading(active) {
  elements.submit.disabled = active;
  elements.submit.classList.toggle("is-loading", active);
  elements.submitLabel.textContent = active ? "Sedang memeriksa…" : "Cek status";
  if (active) elements.announcer.textContent = "Sedang memeriksa data anggota.";
}

function hideResult() {
  elements.result.hidden = true;
  elements.result.classList.remove("is-not-found", "is-error");
}

function showResult(data, kind = data.found ? "found" : "not-found") {
  elements.result.hidden = false;
  elements.result.classList.toggle("is-not-found", kind === "not-found");
  elements.result.classList.toggle("is-error", kind === "error");

  if (kind === "found") {
    elements.resultIcon.textContent = "✓";
    elements.resultTitle.textContent = "Terdaftar";
    elements.resultName.textContent = data.displayName || "Anggota";
    elements.resultId.textContent = data.maskedMemberId ? `ID ${data.maskedMemberId}` : "";
    elements.resultMessage.textContent = "Data cocok dengan daftar anggota aktif.";
    elements.announcer.textContent = `${data.displayName || "Nama"} terdaftar sebagai anggota aktif.`;
  } else if (kind === "error") {
    elements.resultIcon.textContent = "!";
    elements.resultTitle.textContent = "Pencarian gagal";
    elements.resultName.textContent = "";
    elements.resultId.textContent = "";
    elements.resultMessage.textContent = data.message || "Koneksi bermasalah. Silakan coba lagi.";
    elements.announcer.textContent = "Pencarian gagal. Silakan coba lagi.";
  } else {
    elements.resultIcon.textContent = "×";
    elements.resultTitle.textContent = "Data tidak ditemukan";
    elements.resultName.textContent = "";
    elements.resultId.textContent = "";
    elements.resultMessage.textContent = "Periksa kembali ejaan atau ID. Jika data seharusnya terdaftar, hubungi admin.";
    elements.announcer.textContent = "Data tidak ditemukan.";
  }

  elements.result.focus({ preventScroll: true });
  elements.result.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function lookup(payload) {
  if (config.mode === "demo") {
    await new Promise((resolve) => setTimeout(resolve, 520));
    return findDemoMember(config.demoRecords || [], payload);
  }

  const apiPath = config.apiPath || "/api/member";
  const url = new URL(apiPath, window.location.origin);
  url.searchParams.set("method", payload.method);
  if (payload.name) url.searchParams.set("name", payload.name);
  if (payload.memberId) url.searchParams.set("memberId", normalizeMemberId(payload.memberId));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs || 10000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    });
    if (response.status === 429) throw new Error("Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.");
    if (!response.ok) throw new Error("Layanan pencarian sedang bermasalah.");
    const data = await response.json();
    if (typeof data?.ok !== "boolean" || typeof data?.found !== "boolean") throw new Error("Respons server tidak valid.");
    return data;
  } finally {
    clearTimeout(timer);
  }
}

elements.tabs.forEach((tab) => {
  tab.addEventListener("click", () => selectMethod(tab.dataset.method));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    selectMethod(state.method === "name" ? "id" : "name");
  });
});

elements.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearErrors();
  hideResult();

  const payload = {
    method: state.method,
    name: elements.nameInput.value,
    memberId: elements.idInput.value
  };
  const validation = validateLookup({ ...payload, policy, idPattern: config.memberIdPattern });
  if (!validation.valid) {
    showErrors(validation.errors);
    return;
  }

  const request = ++state.request;
  setLoading(true);
  try {
    const data = await lookup(payload);
    if (request !== state.request) return;
    showResult(data);
  } catch (error) {
    if (request !== state.request) return;
    const message = error?.name === "AbortError"
      ? "Server terlalu lama merespons. Silakan coba lagi."
      : error?.message || "Koneksi bermasalah. Silakan coba lagi.";
    showResult({ message }, "error");
  } finally {
    if (request === state.request) setLoading(false);
  }
});

elements.searchAgain.addEventListener("click", () => {
  state.request += 1;
  hideResult();
  const target = state.method === "id" ? elements.idInput : elements.nameInput;
  target.select();
  target.focus();
});

applyConfiguration();
