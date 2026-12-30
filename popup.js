const fields = ["name", "provincias", "offices", "tramites", "docType", "docNumber", "fullName", "birthYear", "cardExpiry", "nationality"];
const $ = id => document.getElementById(id);

let profiles = [];
let active = 0;
let selectedProvFilter = "__ALL__";
let selectedTramFilter = "__ALL__";
let globalSettings = {
  offices: "cualquier",
  officesInitialized: false,
  defaultCountry: "ANGOLA",
  phones: [],
  emails: [],
  phone: "",
  email: "",
  autoNextOffice: true
};

const blank = () => ({
  name: "Profile 1",
  provincias: "",
  offices: "",
  tramites: "",
  docType: "NIE",
  docNumber: "",
  fullName: "",
  birthYear: "",
  cardExpiry: "",
  nationality: "",
  phone: "",
  email: ""
});

const norm = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const normCompact = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const upper = v => String(v || "").toLocaleUpperCase("es-ES");
const lines = v => (v || "").split(/\r?\n|,/).map(x => x.trim()).filter(Boolean);

const SPAIN_PROVINCES = [
  "SANTA CRUZ DE TENERIFE", "PALMAS (LAS)", "LAS PALMAS", "ILLES BALEARS", "ISLAS BALEARES",
  "CORUÑA (A)", "A CORUÑA", "LA CORUÑA", "CIUDAD REAL", "RIOJA (LA)", "LA RIOJA",
  "BALEARES", "ALBACETE", "ALICANTE", "ALMERÍA", "ALMERIA", "ARABA", "ÁLAVA", "ALAVA",
  "ASTURIAS", "ÁVILA", "AVILA", "BADAJOZ", "BARCELONA", "BIZKAIA", "VIZCAYA", "BURGOS",
  "CÁCERES", "CACERES", "CÁDIZ", "CADIZ", "CANTABRIA", "CASTELLÓN", "CASTELLON",
  "CEUTA", "CÓRDOBA", "CORDOBA", "CUENCA", "GIPUZKOA", "GUIPÚZCOA", "GUIPUZCOA",
  "GIRONA", "GERONA", "GRANADA", "GUADALAJARA", "HUELVA", "HUESCA", "JAÉN", "JAEN",
  "LEÓN", "LEON", "LLEIDA", "LÉRIDA", "LERIDA", "LUGO", "MADRID", "MÁLAGA", "MALAGA",
  "MELILLA", "MURCIA", "NAVARRA", "OURENSE", "ORENSE", "PALENCIA", "PONTEVEDRA",
  "SALAMANCA", "SEGOVIA", "SEVILLA", "SORIA", "TARRAGONA", "TERUEL", "TOLEDO",
  "VALENCIA", "VALLADOLID", "ZAMORA", "ZARAGOZA"
].sort((a, b) => b.length - a.length);

function splitTrailingProvince(rawLeft, smashedOnly = false) {
  const trimmed = String(rawLeft || "").trim();
  if (!trimmed) return { prevName: "", prov: "" };
  const lowLeft = normCompact(trimmed);
  for (const p of SPAIN_PROVINCES) {
    const lp = normCompact(p);
    if (lowLeft === lp) {
      return { prevName: "", prov: upper(trimmed) };
    }
    if (lowLeft.length > lp.length && lowLeft.endsWith(lp)) {
      const cutIdx = trimmed.length - p.length;
      const rawBefore = trimmed.slice(0, cutIdx);
      const prevPart = rawBefore.trim();
      const provPart = trimmed.slice(cutIdx).trim();
      const beforeChar = rawBefore[rawBefore.length - 1] || "";
      const firstProvChar = provPart[0] || "";
      const hasSpaceBefore = /\s/.test(beforeChar);
      if (smashedOnly && hasSpaceBefore) continue;
      const isBoundary =
        hasSpaceBefore ||
        (/[a-zñáéíóúü0-9]/.test(beforeChar) && /[A-ZÁÉÍÓÚÑ]/.test(firstProvChar)) ||
        (/[A-ZÁÉÍÓÚÑ]/.test(beforeChar) && /[A-ZÁÉÍÓÚÑ]/.test(firstProvChar) && /[a-záéíóúñ]/.test(provPart[1] || "")) ||
        (!smashedOnly && prevPart.length >= 4);
      if (prevPart && isBoundary) {
        return { prevName: prevPart, prov: upper(provPart) };
      }
    }
  }
  return { prevName: trimmed, prov: "" };
}

function detectDocType(docNum) {
  const v = upper(String(docNum || "").trim()).replace(/\s+/g, "");
  if (/^[XYZ]\d{7}[A-Z]$/.test(v)) return "NIE";
  if (/^\d{8}[A-Z]$/.test(v)) return "DNI";
  return "PASAPORTE";
}

function normalizeYear(raw) {
  const d = String(raw || "").replace(/\D/g, "");
  return /^(?:19|20)\d{2}$/.test(d) ? d : "";
}

function normalizeExpiry(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  let m = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (m) return `${m[3].padStart(2, "0")}/${m[2].padStart(2, "0")}/${m[1]}`;
  m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) return `${m[1].padStart(2, "0")}/${m[2].padStart(2, "0")}/${m[3]}`;
  const d = s.replace(/\D/g, "");
  if (d.length === 8) return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
  return s;
}

function validExpiry(raw) {
  const n = normalizeExpiry(raw);
  const m = n.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return false;
  const day = Number(m[1]);
  const mon = Number(m[2]);
  const yr = Number(m[3]);
  return day >= 1 && day <= 31 && mon >= 1 && mon <= 12 && yr >= 1990 && yr <= 2100;
}

function isOfficeLike(val) {
  const clean = String(val || "").trim();
  if (!clean) return false;
  if (/^any\s*office$/i.test(clean) || /^cualquier/i.test(clean)) return true;
  return /\b(?:oex|oficina|comisaria|sede|cnp|ebani|policia|brigada|avda|calle|c\/)\b/i.test(clean) || /\d/.test(clean);
}

function assignTailExtras(rec, extras) {
  const nameNorm = norm(rec.fullName || "");
  (extras || []).forEach(val => {
    const clean = String(val || "").trim();
    if (!clean) return;
    if (nameNorm && norm(clean) === nameNorm) return;
    if (!rec.birthYear && /^(?:19|20)\d{2}$/.test(clean)) {
      rec.birthYear = clean;
    } else if (!rec.cardExpiry && validExpiry(clean)) {
      rec.cardExpiry = normalizeExpiry(clean);
    } else if (isOfficeLike(clean)) {
      if (!rec.offices) {
        rec.offices = /^any\s*office$/i.test(clean) ? "cualquier" : upper(clean);
      }
    } else if (!rec.nationality) {
      rec.nationality = upper(clean);
    }
  });
}

function parseBulkEntries(rawText, defaultProv = "", defaultTram = "") {
  let text = String(rawText || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!text) return [];
  text = text.replace(/\t+/g, ",");
  if (!text.includes(",") && text.includes(";")) text = text.replace(/;/g, ",");
  text = text.replace(
    /^\s*provincia\s*,\s*tr[aá]mite\s*,\s*(?:nie|dni|doc(?:ument)?|document\s*number|pasaporte|passport)(?:\s*\/\s*(?:nie|dni|pasaporte|passport))?\s*,\s*(?:full\s*)?(?:name|nombre)(?:\s*,\s*(?:passport\s*name|date\s*of\s*birth|dob|nacimiento|birth\s*year|a[ñn]o(?:\s*de\s*nacimiento)?|expiry(?:\s*date)?|card\s*expiry|fecha(?:\s*de)?\s*caducidad|caducidad|office|oficina|nationality|nacionalidad|pa[ií]s|phone|tel[eé]fono|email))*\s*/i,
    ""
  );

  const docRe = /,\s*([XYZxyz]\d{7}[A-Za-z]|\d{8}[A-Za-z]|(?=(?:[A-Za-z]*\d){4})[A-Za-z0-9]{6,15})\s*,(?=\s*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ])/g;
  const matches = [...text.matchAll(docRe)];

  if (matches.length > 0) {
    const results = [];
    let currentProv = upper(defaultProv);
    let currentTram = upper(defaultTram);

    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const docNumber = upper(m[1]).replace(/\s+/g, "");
      const docType = detectDocType(docNumber);
      const segStart = i === 0 ? 0 : matches[i - 1].index + matches[i - 1][0].length;
      const between = text.slice(segStart, m.index).trim();

      let prevName = "";
      let prevExtras = [];
      let thisProv = "";
      let thisTram = "";

      if (i === 0) {
        const parts = between.split(",").map(s => s.trim()).filter(Boolean);
        if (parts.length >= 2) {
          const pSplit = splitTrailingProvince(parts[parts.length - 2], true);
          thisProv = pSplit.prov || upper(parts[parts.length - 2]);
          thisTram = upper(parts[parts.length - 1]);
        } else if (parts.length === 1) {
          thisTram = upper(parts[0]);
        }
      } else if (between.includes("\n")) {
        const nlIdx = between.lastIndexOf("\n");
        const prevTail = between.slice(0, nlIdx).trim();
        const nextPrefix = between.slice(nlIdx + 1).trim();
        const prevParts = prevTail.split(",").map(s => s.trim()).filter(Boolean);
        prevName = prevParts[0] || "";
        prevExtras = prevParts.slice(1);
        const nextParts = nextPrefix.split(",").map(s => s.trim()).filter(Boolean);
        if (nextParts.length >= 2) {
          const pSplit = splitTrailingProvince(nextParts[nextParts.length - 2], true);
          thisProv = pSplit.prov || upper(nextParts[nextParts.length - 2]);
          thisTram = upper(nextParts[nextParts.length - 1]);
        } else if (nextParts.length === 1) {
          thisTram = upper(nextParts[0]);
        }
      } else {
        const parts = between.split(",").map(s => s.trim()).filter(Boolean);
        if (parts.length >= 3) {
          prevName = parts[0];
          thisTram = upper(parts[parts.length - 1]);
          const provCand = parts[parts.length - 2];
          const exactCheck = splitTrailingProvince(provCand, false);
          if (!exactCheck.prevName && exactCheck.prov) {
            thisProv = exactCheck.prov;
            prevExtras = parts.slice(1, -2);
          } else {
            const smashed = splitTrailingProvince(provCand, true);
            if (smashed.prov) {
              thisProv = smashed.prov;
              prevExtras = [...parts.slice(1, -2), ...(smashed.prevName ? [smashed.prevName] : [])];
            } else {
              prevExtras = parts.slice(1, -1);
            }
          }
        } else if (parts.length === 2) {
          thisTram = upper(parts[1]);
          const split = splitTrailingProvince(parts[0], false);
          prevName = split.prevName;
          thisProv = split.prov;
        } else if (parts.length === 1) {
          prevName = parts[0];
        }
      }

      if (i > 0 && results.length) {
        const prev = results[results.length - 1];
        prev.fullName = upper(prevName.trim());
        prev.name = prev.fullName || `${prev.provincias} ${prev.docNumber}`;
        assignTailExtras(prev, prevExtras);
      }

      const resolvedProv = thisProv || currentProv;
      const resolvedTram = thisTram || currentTram;
      if (thisProv) currentProv = thisProv;
      if (thisTram) currentTram = thisTram;

      results.push({
        name: "",
        provincias: resolvedProv,
        offices: "",
        tramites: resolvedTram,
        docType,
        docNumber,
        fullName: "",
        nationality: "",
        birthYear: "",
        cardExpiry: "",
        phone: "",
        email: ""
      });
    }

    const lastMatch = matches[matches.length - 1];
    const tail = text.slice(lastMatch.index + lastMatch[0].length).trim();
    if (tail && results.length) {
      const firstLine = tail.split("\n")[0].trim();
      const tailParts = firstLine.split(",").map(s => s.trim()).filter(Boolean);
      const lastRec = results[results.length - 1];
      lastRec.fullName = upper(tailParts[0] || "");
      lastRec.name = lastRec.fullName || `${lastRec.provincias} ${lastRec.docNumber}`;
      assignTailExtras(lastRec, tailParts.slice(1));
    }
    return results.filter(r => r.docNumber);
  }

  const parsed = [];
  let lastP = upper(defaultProv);
  let lastT = upper(defaultTram);
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || /^provincia\s*,/i.test(line)) continue;
    const parts = line.split(",").map(s => s.trim());
    if (parts.length < 3) continue;
    const pVal = upper(parts[0] || lastP);
    const tVal = upper(parts[1] || lastT);
    const docVal = upper(parts[2] || "").replace(/\s+/g, "");
    const nameVal = upper(parts[3] || "");
    if (!docVal && !nameVal) continue;
    if (pVal) lastP = pVal;
    if (tVal) lastT = tVal;
    const rec = {
      name: nameVal || `${pVal} ${docVal}`,
      provincias: pVal,
      offices: "",
      tramites: tVal,
      docType: detectDocType(docVal),
      docNumber: docVal,
      fullName: nameVal,
      nationality: "",
      birthYear: "",
      cardExpiry: "",
      phone: "",
      email: ""
    };
    assignTailExtras(rec, parts.slice(4));
    parsed.push(rec);
  }
  return parsed;
}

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

function parsePhonesAndEmails(rawText) {
  const text = String(rawText || "");
  const emails = [];
  const emailSeen = new Set();
  const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
  (text.match(emailRe) || []).forEach(em => {
    const clean = em.trim();
    const key = clean.toLowerCase();
    if (clean && !emailSeen.has(key)) {
      emailSeen.add(key);
      emails.push(clean);
    }
  });

  const withoutEmails = text.replace(emailRe, " ");
  const phones = [];
  const phoneSeen = new Set();
  (withoutEmails.match(/(?:\+?\d[\d\s-]{5,18}\d)/g) || []).forEach(ph => {
    const digits = ph.replace(/\D/g, "");
    if (digits.length >= 7 && digits.length <= 15 && !phoneSeen.has(digits)) {
      phoneSeen.add(digits);
      phones.push(digits);
    }
  });

  return { phones, emails };
}

function getSavedPhones() {
  const out = Array.isArray(globalSettings.phones) ? [...globalSettings.phones] : [];
  const legacy = String((globalSettings.phone || "").trim()).replace(/\D/g, "");
  if (legacy && !out.includes(legacy)) out.push(legacy);
  return out;
}

function getSavedEmails() {
  const out = Array.isArray(globalSettings.emails) ? [...globalSettings.emails] : [];
  const legacy = String((globalSettings.email || "").trim());
  if (legacy && !out.some(e => e.toLowerCase() === legacy.toLowerCase())) out.push(legacy);
  return out;
}

function readForm() {
  return Object.fromEntries(
    fields.map(k => {
      const el = $(k === "name" ? "profileName" : k);
      return [k, upper((el?.value || "").trim())];
    })
  );
}

function writeForm(p) {
  for (const k of fields) {
    const el = $(k === "name" ? "profileName" : k);
    if (!el) continue;
    el.value = upper(p[k] ?? "");
  }
  updateValidationHints();
}

function renderContactChips() {
  const phones = getSavedPhones();
  const emails = getSavedEmails();
  const countsEl = $("contactCounts");
  const chipsEl = $("contactChips");
  if (countsEl) {
    countsEl.textContent = `Saved: ${phones.length} ${phones.length === 1 ? "phone" : "phones"} · ${emails.length} ${emails.length === 1 ? "email" : "emails"}`;
  }
  if (!chipsEl) return;
  chipsEl.innerHTML = "";

  phones.forEach((ph, i) => {
    const span = document.createElement("span");
    span.className = "chip";
    span.textContent = ph + " ";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-del";
    btn.textContent = "×";
    btn.title = "Remove phone";
    btn.addEventListener("click", () => {
      const next = getSavedPhones();
      next.splice(i, 1);
      globalSettings = { ...globalSettings, phones: next, phone: "" };
      renderContactChips();
      persist("Phone removed.", { globalSettings });
    });
    span.append(btn);
    chipsEl.append(span);
  });

  emails.forEach((em, i) => {
    const span = document.createElement("span");
    span.className = "chip email";
    span.textContent = em + " ";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-del";
    btn.textContent = "×";
    btn.title = "Remove email";
    btn.addEventListener("click", () => {
      const next = getSavedEmails();
      next.splice(i, 1);
      globalSettings = { ...globalSettings, emails: next, email: "" };
      renderContactChips();
      persist("Email removed.", { globalSettings });
    });
    span.append(btn);
    chipsEl.append(span);
  });
}

function writeGlobalSettings() {
  $("globalOffices").value = globalSettings.offices || "";
  if ($("defaultCountry")) $("defaultCountry").value = typeof globalSettings.defaultCountry === "string" ? globalSettings.defaultCountry : "ANGOLA";
  $("autoNextOffice").checked = globalSettings.autoNextOffice !== false;
  renderContactChips();
}

function importContactList(raw, alsoSaveOffice = true) {
  const parsed = parsePhonesAndEmails(raw);
  const nextPhones = getSavedPhones();
  const nextEmails = getSavedEmails();
  let addedP = 0;
  let addedE = 0;

  parsed.phones.forEach(ph => {
    if (!nextPhones.includes(ph)) {
      nextPhones.push(ph);
      addedP++;
    }
  });
  parsed.emails.forEach(em => {
    if (!nextEmails.some(x => x.toLowerCase() === em.toLowerCase())) {
      nextEmails.push(em);
      addedE++;
    }
  });

  globalSettings = {
    offices: alsoSaveOffice ? ($("globalOffices").value || "").trim() : globalSettings.offices,
    officesInitialized: alsoSaveOffice ? true : !!globalSettings.officesInitialized,
    defaultCountry: alsoSaveOffice && $("defaultCountry") ? upper(($("defaultCountry").value ?? "").trim()) : (globalSettings.defaultCountry ?? "ANGOLA"),
    phones: nextPhones,
    emails: nextEmails,
    phone: "",
    email: "",
    autoNextOffice: alsoSaveOffice ? !!$("autoNextOffice").checked : globalSettings.autoNextOffice
  };
  $("contactListInput").value = "";
  renderContactChips();
  const msg = addedP || addedE
    ? `Saved! +${addedP} phone, +${addedE} email (${nextPhones.length} phones, ${nextEmails.length} emails total).`
    : "Office, Phone & Email settings saved.";
  persist(msg, { globalSettings });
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

  const dateHint = $("dateHint");
  if (dateHint) {
    const msgs = [];
    if (current.birthYear && !normalizeYear(current.birthYear)) msgs.push("Birth year: 4 digits (e.g. 1992)");
    if (current.cardExpiry && !validExpiry(current.cardExpiry)) msgs.push("Expiry: dd/mm/aaaa (e.g. 15/08/2026)");
    if (msgs.length) {
      dateHint.textContent = msgs.join(" · ");
      dateHint.className = "val-hint err";
    } else if (current.birthYear || current.cardExpiry) {
      dateHint.textContent = "Birth year / expiry format looks good.";
      dateHint.className = "val-hint ok";
    } else {
      dateHint.textContent = "";
      dateHint.className = "val-hint";
    }
  }
}

// Keep every editable non-email/non-phone profile text field uppercase as the user types.
for (const id of ["profileName", "provincias", "offices", "tramites", "docNumber", "fullName", "birthYear", "cardExpiry", "nationality"]) {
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

function updateBulkPreview() {
  const raw = $("bulkInput").value;
  const preview = $("bulkPreview");
  if (!raw.trim()) {
    preview.textContent = "";
    preview.className = "val-hint";
    return;
  }
  const defP = selectedProvFilter !== "__ALL__" && selectedProvFilter !== "__UNASSIGNED__" ? selectedProvFilter : "";
  const defT = selectedTramFilter !== "__ALL__" && selectedTramFilter !== "__UNASSIGNED__" ? selectedTramFilter : "";
  const items = parseBulkEntries(raw, defP, defT);
  if (!items.length) {
    preview.textContent = "No valid rows detected yet.";
    preview.className = "val-hint err";
    return;
  }
  const counts = new Map();
  items.forEach(it => {
    const k = it.provincias || "UNASSIGNED";
    counts.set(k, (counts.get(k) || 0) + 1);
  });
  preview.textContent = `Ready: ${items.length} entries (${[...counts.entries()].map(([k, v]) => `${k}: ${v}`).join(" · ")})`;
  preview.className = "val-hint ok";
}

function runBulkImport(raw) {
  const defP = selectedProvFilter !== "__ALL__" && selectedProvFilter !== "__UNASSIGNED__" ? selectedProvFilter : "";
  const defT = selectedTramFilter !== "__ALL__" && selectedTramFilter !== "__UNASSIGNED__" ? selectedTramFilter : "";
  const parsed = parseBulkEntries(raw, defP, defT);
  if (!parsed.length) {
    $("status").textContent = "Paste valid rows (Provincia,Tramite,NIE,Name) first.";
    return;
  }

  if (profiles.length === 1 && !profiles[0].docNumber && !profiles[0].fullName && !profiles[0].provincias) {
    profiles = [];
  }

  let added = 0;
  let updated = 0;
  const provCounts = new Map();
  parsed.forEach(item => {
    const pKey = item.provincias || "OTHER";
    provCounts.set(pKey, (provCounts.get(pKey) || 0) + 1);
    const existingIdx = item.docNumber
      ? profiles.findIndex(x => upper(x.docNumber).replace(/\s+/g, "") === upper(item.docNumber).replace(/\s+/g, ""))
      : -1;
    if (existingIdx >= 0) {
      profiles[existingIdx] = {
        ...profiles[existingIdx],
        ...item,
        offices: item.offices || profiles[existingIdx].offices,
        nationality: item.nationality || profiles[existingIdx].nationality,
        birthYear: item.birthYear || profiles[existingIdx].birthYear || "",
        cardExpiry: item.cardExpiry || profiles[existingIdx].cardExpiry || "",
        phone: profiles[existingIdx].phone || item.phone,
        email: profiles[existingIdx].email || item.email
      };
      updated++;
    } else {
      profiles.push(item);
      added++;
    }
  });

  const firstProv = parsed[0].provincias || "";
  const firstTram = parsed[0].tramites || "";
  if (firstProv) selectedProvFilter = firstProv;
  if (firstTram) selectedTramFilter = firstTram;
  active =
    parsed.length === 1
      ? profiles.findIndex(x => upper(x.docNumber).replace(/\s+/g, "") === upper(parsed[0].docNumber).replace(/\s+/g, ""))
      : 0;
  if (active < 0) active = 0;

  $("bulkInput").value = "";
  updateBulkPreview();
  render();
  const summary = [...provCounts.entries()].map(([pk, cnt]) => `${pk}: ${cnt}`).join(" · ");
  persist(`Auto-saved ${parsed.length} (${added} new${updated ? `, ${updated} updated` : ""}) — ${summary}`, {
    lastProvince: firstProv,
    lastTramite: firstTram
  });
}

$("bulkInput").addEventListener("input", updateBulkPreview);
$("bulkInput").addEventListener("paste", ev => {
  const pasted = ev.clipboardData?.getData("text") || "";
  if (!pasted.trim()) return;
  const defP = selectedProvFilter !== "__ALL__" && selectedProvFilter !== "__UNASSIGNED__" ? selectedProvFilter : "";
  const defT = selectedTramFilter !== "__ALL__" && selectedTramFilter !== "__UNASSIGNED__" ? selectedTramFilter : "";
  if (parseBulkEntries(pasted, defP, defT).length > 0) {
    ev.preventDefault();
    runBulkImport(pasted);
  }
});
$("bulkImport").addEventListener("click", () => runBulkImport($("bulkInput").value));

$("contactListInput").addEventListener("paste", ev => {
  const pasted = ev.clipboardData?.getData("text") || "";
  if (!pasted.trim()) return;
  const test = parsePhonesAndEmails(pasted);
  if (test.phones.length || test.emails.length) {
    ev.preventDefault();
    importContactList(pasted, true);
  }
});

$("saveSettings").addEventListener("click", () => {
  importContactList($("contactListInput").value, true);
});

function render() {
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
  writeGlobalSettings();
}

function persist(msg, extra = {}) {
  chrome.storage.local.set({ profiles, activeProfile: active, ...extra }, () => {
    $("status").textContent = msg;
  });
}

chrome.storage.local.get(
  {
    profiles: [],
    activeProfile: 0,
    prefs: null,
    lastProvince: "",
    lastTramite: "",
    globalSettings: { offices: "cualquier", officesInitialized: false, defaultCountry: "ANGOLA", phones: [], emails: [], phone: "", email: "", autoNextOffice: true }
  },
  d => {
    profiles = Array.isArray(d.profiles) ? d.profiles : [];
    if (!profiles.length && d.prefs) {
      profiles = [{ ...blank(), ...d.prefs, name: "Profile 1" }];
    }
    if (!profiles.length) profiles = [blank()];
    active = Math.min(d.activeProfile || 0, profiles.length - 1);
    const rawGs = d.globalSettings || {};
    const migratedPhones = Array.isArray(rawGs.phones) ? [...rawGs.phones] : [];
    const migratedEmails = Array.isArray(rawGs.emails) ? [...rawGs.emails] : [];
    if (rawGs.phone) {
      const dp = String(rawGs.phone).replace(/\D/g, "");
      if (dp && !migratedPhones.includes(dp)) migratedPhones.push(dp);
    }
    if (rawGs.email) {
      const de = String(rawGs.email).trim();
      if (de && !migratedEmails.some(e => e.toLowerCase() === de.toLowerCase())) migratedEmails.push(de);
    }
    const offInit = !!rawGs.officesInitialized;
    const resolvedMainOffice = typeof rawGs.offices === "string"
      ? (offInit || rawGs.offices.trim() ? rawGs.offices : "cualquier")
      : "cualquier";
    globalSettings = {
      offices: resolvedMainOffice,
      officesInitialized: offInit,
      defaultCountry: typeof rawGs.defaultCountry === "string" ? rawGs.defaultCountry : "ANGOLA",
      phones: migratedPhones,
      emails: migratedEmails,
      phone: "",
      email: "",
      autoNextOffice: rawGs.autoNextOffice !== false
    };
    if (d.lastProvince) {
      const matchProv = getAllProvinces().find(pr => fuzzyMatch(pr, d.lastProvince));
      if (matchProv) selectedProvFilter = matchProv;
    }
    if (d.lastTramite) {
      const matchTram = getTramitesForProvince(selectedProvFilter).find(tr => fuzzyMatch(tr, d.lastTramite));
      if (matchTram) selectedTramFilter = matchTram;
    }
    render();
  }
);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.globalSettings?.newValue) {
    const rawGs = changes.globalSettings.newValue;
    const offInit = !!rawGs.officesInitialized;
    const resolvedMainOffice = typeof rawGs.offices === "string"
      ? (offInit || rawGs.offices.trim() ? rawGs.offices : "cualquier")
      : "cualquier";
    globalSettings = {
      offices: resolvedMainOffice,
      officesInitialized: offInit,
      defaultCountry: typeof rawGs.defaultCountry === "string" ? rawGs.defaultCountry : "ANGOLA",
      phones: Array.isArray(rawGs.phones) ? [...rawGs.phones] : [],
      emails: Array.isArray(rawGs.emails) ? [...rawGs.emails] : [],
      phone: "",
      email: "",
      autoNextOffice: rawGs.autoNextOffice !== false
    };
    writeGlobalSettings();
  }
});

if ($("globalOffices")) {
  $("globalOffices").addEventListener("input", () => {
    globalSettings = {
      ...globalSettings,
      offices: $("globalOffices").value.trim(),
      officesInitialized: true
    };
    chrome.storage.local.set({ globalSettings });
  });
}

if ($("defaultCountry")) {
  $("defaultCountry").addEventListener("input", () => {
    const el = $("defaultCountry");
    const a = el.selectionStart;
    const b = el.selectionEnd;
    const v = upper(el.value);
    if (el.value !== v) {
      el.value = v;
      try { el.setSelectionRange(a, b); } catch (_) {}
    }
    globalSettings = { ...globalSettings, defaultCountry: v.trim() };
    chrome.storage.local.set({ globalSettings });
  });
}

$("provinceFilter").addEventListener("change", () => {
  profiles[active] = readForm();
  selectedProvFilter = $("provinceFilter").value;
  const provTrams = selectedProvFilter !== "__ALL__" && selectedProvFilter !== "__UNASSIGNED__"
    ? getTramitesForProvince(selectedProvFilter)
    : [];
  selectedTramFilter = provTrams.length ? provTrams[0] : "__ALL__";
  const extra = { lastTramite: selectedTramFilter === "__ALL__" ? "" : selectedTramFilter };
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
    nationality: current.nationality,
    phone: current.phone,
    email: current.email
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
  if (data.cardExpiry && validExpiry(data.cardExpiry)) {
    data.cardExpiry = normalizeExpiry(data.cardExpiry);
  }
  profiles[active] = data;
  const firstProv = getProfileProvinces(data)[0] || "";
  const firstTram = getProfileTramites(data)[0] || "";
  const extra = {};
  if (firstProv) extra.lastProvince = firstProv;
  if (firstTram) extra.lastTramite = firstTram;
  render();
  persist("Profile saved.", extra);
});
