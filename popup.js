const fields = ["name", "provincias", "offices", "tramites", "docType", "docNumber", "fullName", "nationality"];
const $ = id => document.getElementById(id);

let profiles = [];
let active = 0;
let selectedProvFilter = "__ALL__";
let selectedTramFilter = "__ALL__";

const blank = () => ({
  name: "Profile 1",
  provincias: "",
  offices: "",
  tramites: "",
  docType: "NIE",
  docNumber: "",
  fullName: "",
  nationality: ""
});

const norm = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const upper = v => String(v || "").toLocaleUpperCase("es-ES");
const lines = v => (v || "").split(/\r?\n|,/).map(x => x.trim()).filter(Boolean);

const adminWords = new Set([
  "provincia", "alicante", "barcelona", "madrid", "valencia", "malaga", "cadiz",
  "policia", "policia nacional", "extranjeria", "huellas", "tarjeta", "recogida",
  "asignacion", "certificados", "oficina", "tramite", "tramites", "nie", "dni", "pasaporte"
]);

function validDocument(type, value) {
  const v = upper(String(value || "").trim()).replace(/\s+/g, "");
  const t = norm(type);
  if (t === "nie") return /^[XYZ]\d{7}[A-Z]$/.test(v);
  if (t === "dni") return /^\d{8}[A-Z]$/.test(v);
  if (t === "pasaporte") return !!v && !/^[XYZ]\d{7}[A-Z]$/.test(v) && !/^\d{8}[A-Z]$/.test(v);
  return false;
}

function validHumanName(value, p) {
  const v = upper(String(value || "").trim());
  if (!v || /\d/.test(v) || !/^[\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*)+$/u.test(v)) return false;
  const n = norm(v);
  const known = [...lines(p?.provincias), ...lines(p?.offices), ...lines(p?.tramites)].map(norm);
  if (known.includes(n)) return false;
  const words = n.split(/\s+/);
  if (words.some(w => adminWords.has(w))) return false;
  return words.length >= 2;
}

function fuzzyMatch(a, b) {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  return na === nb || (na.length > 3 && nb.length > 3 && (na.includes(nb) || nb.includes(na)));
}

function getProfileProvinces(p) {
  return lines(p?.provincias || "").map(upper);
}

function getProfileTramites(p) {
  return lines(p?.tramites || "").map(upper);
}

function getAllProvinces() {
  const map = new Map();
  profiles.forEach(p => {
    getProfileProvinces(p).forEach(pr => {
      const k = norm(pr);
      if (k && !map.has(k)) map.set(k, pr);
    });
  });
  return [...map.values()].sort((a, b) => a.localeCompare(b, "es"));
}

function matchesProvince(p, provName) {
  if (!provName || provName === "__ALL__") return true;
  const provs = getProfileProvinces(p);
  if (provName === "__UNASSIGNED__") return provs.length === 0;
  return provs.some(pr => fuzzyMatch(pr, provName));
}

function matchesTramite(p, tramName) {
  if (!tramName || tramName === "__ALL__") return true;
  const trams = getProfileTramites(p);
  if (tramName === "__UNASSIGNED__") return trams.length === 0;
  return trams.some(tr => fuzzyMatch(tr, tramName));
}

function getTramitesForProvince(provName) {
  const map = new Map();
  profiles
    .filter(p => matchesProvince(p, provName))
    .forEach(p => {
      getProfileTramites(p).forEach(tr => {
        const k = norm(tr);
        if (k && !map.has(k)) map.set(k, tr);
      });
    });
  return [...map.values()].sort((a, b) => a.localeCompare(b, "es"));
}

function readForm() {
  return Object.fromEntries(fields.map(k => [k, upper($(k === "name" ? "profileName" : k).value.trim())]));
}

function writeForm(p) {
  for (const k of fields) {
    const el = $(k === "name" ? "profileName" : k);
    el.value = upper(p[k] ?? "");
  }
  updateValidationHints();
}

function updateValidationHints() {
  const current = readForm();
  const docHint = $("docHint");
  const nameHint = $("nameHint");

  if (!current.docNumber) {
    docHint.textContent = "";
    docHint.className = "val-hint";
  } else if (validDocument(current.docType, current.docNumber)) {
    docHint.textContent = `Valid ${current.docType || "document"} format.`;
    docHint.className = "val-hint ok";
  } else {
    const expected =
      current.docType === "NIE"
        ? "X/Y/Z + 7 digits + letter (e.g. Z2132963V)"
        : current.docType === "DNI"
          ? "8 digits + letter (e.g. 27336736J)"
          : "non-NIE/DNI sequence";
    docHint.textContent = `Invalid ${current.docType || "document"}: use ${expected}.`;
    docHint.className = "val-hint err";
  }

  if (!current.fullName) {
    nameHint.textContent = "";
    nameHint.className = "val-hint";
  } else if (validHumanName(current.fullName, current)) {
    nameHint.textContent = "Valid full name.";
    nameHint.className = "val-hint ok";
  } else {
    nameHint.textContent = "Use at least 2 letter words (no numbers or admin/province labels).";
    nameHint.className = "val-hint err";
  }
}

// Keep every editable profile text field uppercase as the user types.
for (const id of ["profileName", "provincias", "offices", "tramites", "docNumber", "fullName", "nationality"]) {
  const el = $(id);
  el.addEventListener("input", () => {
    const a = el.selectionStart;
    const b = el.selectionEnd;
    const v = upper(el.value);
    if (el.value !== v) {
      el.value = v;
      try { el.setSelectionRange(a, b); } catch (_) {}
    }
    updateValidationHints();
  });
}
$("docType").addEventListener("change", updateValidationHints);

function render() {
  // 1. Provincia filter
  const provFilterEl = $("provinceFilter");
  const allProvs = getAllProvinces();
  const provUnassignedCount = profiles.filter(p => matchesProvince(p, "__UNASSIGNED__")).length;

  if (
    selectedProvFilter !== "__ALL__" &&
    selectedProvFilter !== "__UNASSIGNED__" &&
    !allProvs.some(pr => fuzzyMatch(pr, selectedProvFilter))
  ) {
    selectedProvFilter = "__ALL__";
  }

  provFilterEl.innerHTML = "";
  const allProvOpt = document.createElement("option");
  allProvOpt.value = "__ALL__";
  allProvOpt.textContent = `ALL PROVINCES (${profiles.length})`;
  provFilterEl.append(allProvOpt);

  allProvs.forEach(pr => {
    const cnt = profiles.filter(p => matchesProvince(p, pr)).length;
    const o = document.createElement("option");
    o.value = pr;
    o.textContent = `${pr} (${cnt})`;
    provFilterEl.append(o);
  });

  if (provUnassignedCount > 0) {
    const uOpt = document.createElement("option");
    uOpt.value = "__UNASSIGNED__";
    uOpt.textContent = `NO PROVINCE (${provUnassignedCount})`;
    provFilterEl.append(uOpt);
  }
  provFilterEl.value = selectedProvFilter;

  // 2. Trámite filter (scoped to selected provincia)
  const tramFilterEl = $("tramiteFilter");
  const provTrams = getTramitesForProvince(selectedProvFilter);
  const provTotal = profiles.filter(p => matchesProvince(p, selectedProvFilter)).length;
  const tramUnassignedCount = profiles.filter(
    p => matchesProvince(p, selectedProvFilter) && matchesTramite(p, "__UNASSIGNED__")
  ).length;

  if (
    selectedTramFilter !== "__ALL__" &&
    selectedTramFilter !== "__UNASSIGNED__" &&
    !provTrams.some(tr => fuzzyMatch(tr, selectedTramFilter))
  ) {
    selectedTramFilter = "__ALL__";
  }

  tramFilterEl.innerHTML = "";
  const allTramOpt = document.createElement("option");
  allTramOpt.value = "__ALL__";
  allTramOpt.textContent = `ALL TRÁMITES (${provTotal})`;
  tramFilterEl.append(allTramOpt);

  provTrams.forEach(tr => {
    const cnt = profiles.filter(p => matchesProvince(p, selectedProvFilter) && matchesTramite(p, tr)).length;
    const o = document.createElement("option");
    o.value = tr;
    o.textContent = `${tr} (${cnt})`;
    tramFilterEl.append(o);
  });

  if (tramUnassignedCount > 0) {
    const uOpt = document.createElement("option");
    uOpt.value = "__UNASSIGNED__";
    uOpt.textContent = `NO TRÁMITE (${tramUnassignedCount})`;
    tramFilterEl.append(uOpt);
  }
  tramFilterEl.value = selectedTramFilter;

  // 3. Matching NIE / Name entries
  const filtered = profiles
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => matchesProvince(p, selectedProvFilter) && matchesTramite(p, selectedTramFilter));

  if (filtered.length && !filtered.some(({ i }) => i === active)) {
    active = filtered[0].i;
  }

  const selectEl = $("profileSelect");
  selectEl.innerHTML = "";
  filtered.forEach(({ p, i }) => {
    const o = document.createElement("option");
    o.value = i;
    const label = p.fullName || p.name || `Profile ${i + 1}`;
    const doc = p.docNumber ? ` — ${p.docType || "DOC"}: ${p.docNumber}` : "";
    const extraTags = [];
    if (selectedProvFilter === "__ALL__" && getProfileProvinces(p)[0]) extraTags.push(getProfileProvinces(p)[0]);
    if (selectedTramFilter === "__ALL__" && getProfileTramites(p)[0]) extraTags.push(getProfileTramites(p)[0]);
    o.textContent = `${label}${doc}${extraTags.length ? ` [${extraTags.join(" / ")}]` : ""}`;
    selectEl.append(o);
  });

  if (filtered.length) {
    selectEl.value = String(active);
  }
  writeForm(profiles[active] || blank());
}

function persist(msg, extra = {}) {
  chrome.storage.local.set({ profiles, activeProfile: active, ...extra }, () => {
    $("status").textContent = msg;
  });
}

chrome.storage.local.get({ profiles: [], activeProfile: 0, prefs: null, lastProvince: "", lastTramite: "" }, d => {
  profiles = Array.isArray(d.profiles) ? d.profiles : [];
  if (!profiles.length && d.prefs) {
    profiles = [{ ...blank(), ...d.prefs, name: "Profile 1" }];
  }
  if (!profiles.length) profiles = [blank()];
  active = Math.min(d.activeProfile || 0, profiles.length - 1);
  if (d.lastProvince) {
    const matchProv = getAllProvinces().find(pr => fuzzyMatch(pr, d.lastProvince));
    if (matchProv) selectedProvFilter = matchProv;
  }
  if (d.lastTramite) {
    const matchTram = getTramitesForProvince(selectedProvFilter).find(tr => fuzzyMatch(tr, d.lastTramite));
    if (matchTram) selectedTramFilter = matchTram;
  }
  render();
});

$("provinceFilter").addEventListener("change", () => {
  profiles[active] = readForm();
  selectedProvFilter = $("provinceFilter").value;
  selectedTramFilter = "__ALL__";
  const extra = { lastTramite: "" };
  if (selectedProvFilter !== "__ALL__" && selectedProvFilter !== "__UNASSIGNED__") {
    extra.lastProvince = selectedProvFilter;
  }
  render();
  persist("Filtered by provincia.", extra);
});

$("tramiteFilter").addEventListener("change", () => {
  profiles[active] = readForm();
  selectedTramFilter = $("tramiteFilter").value;
  const extra = {};
  if (selectedTramFilter === "__ALL__" || selectedTramFilter === "__UNASSIGNED__") {
    extra.lastTramite = "";
  } else {
    extra.lastTramite = selectedTramFilter;
  }
  render();
  persist("Filtered by trámite.", extra);
});

$("profileSelect").addEventListener("change", () => {
  profiles[active] = readForm();
  active = Number($("profileSelect").value);
  render();
  persist("Entry switched.");
});

$("addSameProv").addEventListener("click", () => {
  const current = readForm();
  profiles[active] = current;
  const prov =
    selectedProvFilter !== "__ALL__" && selectedProvFilter !== "__UNASSIGNED__"
      ? selectedProvFilter
      : current.provincias;
  const tram =
    selectedTramFilter !== "__ALL__" && selectedTramFilter !== "__UNASSIGNED__"
      ? selectedTramFilter
      : current.tramites;
  const firstProv = lines(prov)[0] || "PROVINCE";
  const firstTram = lines(tram)[0] || "";
  const count = profiles.filter(p => matchesProvince(p, firstProv) && (!firstTram || matchesTramite(p, firstTram))).length + 1;

  profiles.push({
    name: `${firstProv} #${count}`,
    provincias: prov,
    offices: current.offices,
    tramites: tram,
    docType: current.docType || "NIE",
    docNumber: "",
    fullName: "",
    nationality: current.nationality
  });
  active = profiles.length - 1;
  if (firstProv !== "PROVINCE") selectedProvFilter = upper(firstProv);
  if (firstTram) selectedTramFilter = upper(firstTram);
  render();
  const extra = {};
  if (firstProv !== "PROVINCE") extra.lastProvince = upper(firstProv);
  if (firstTram) extra.lastTramite = upper(firstTram);
  persist(`New entry added under ${firstProv}${firstTram ? " › " + firstTram : ""}. Enter NIE & Name and save.`, extra);
  $("docNumber").focus();
});

$("add").addEventListener("click", () => {
  profiles[active] = readForm();
  profiles.push({ ...blank(), name: `Profile ${profiles.length + 1}` });
  active = profiles.length - 1;
  selectedProvFilter = "__ALL__";
  selectedTramFilter = "__ALL__";
  render();
  persist("New profile added. Fill it in and save.");
});

$("delete").addEventListener("click", () => {
  if (profiles.length === 1) {
    profiles = [blank()];
    active = 0;
  } else {
    profiles.splice(active, 1);
    active = Math.max(0, active - 1);
  }
  render();
  persist("Entry deleted.");
});

$("save").addEventListener("click", () => {
  const data = readForm();
  profiles[active] = data;
  const firstProv = getProfileProvinces(data)[0] || "";
  const firstTram = getProfileTramites(data)[0] || "";
  const extra = {};
  if (firstProv) extra.lastProvince = firstProv;
  if (firstTram) extra.lastTramite = firstTram;
  render();
  persist("Profile saved on this device.", extra);
});
