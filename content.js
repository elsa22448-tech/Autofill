(() => {
  if (window.__EXAS_V5_LOADED__) return;
  window.__EXAS_V5_LOADED__ = true;

  const norm = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const normCompact = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const upper = v => String(v || "").toLocaleUpperCase("es-ES");
  const lines = v => (v || "").split(/\r?\n|,/).map(x => x.trim()).filter(Boolean);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const stop = new Set(["policia", "policia nacional", "tramite", "tramites", "oficina", "extranjeria", "para", "de", "del", "la", "el", "y", "en", "por", "con", "una", "un", "expedicion", "tarjeta"]);
  const tokens = s => norm(s).split(/\s+/).filter(t => t.length >= 4 && !stop.has(t));
  const visible = e => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
  const fire = (e, extra = []) => {
    e.dispatchEvent(new Event("input", { bubbles: true }));
    e.dispatchEvent(new Event("change", { bubbles: true }));
    extra.forEach(evName => e.dispatchEvent(new Event(evName, { bubbles: true })));
  };
  const $ = id => document.getElementById(id);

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
    if (/^(?:19|20)\d{2}$/.test(d)) return d;
    return "";
  }

  function normalizeExpiry(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    // YYYY-MM-DD -> DD/MM/YYYY
    let m = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (m) return `${m[3].padStart(2, "0")}/${m[2].padStart(2, "0")}/${m[1]}`;
    // DD/MM/YYYY or DD-MM-YYYY
    m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (m) return `${m[1].padStart(2, "0")}/${m[2].padStart(2, "0")}/${m[3]}`;
    // DDMMYYYY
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
      // Ignore duplicate Passport Name matching fullName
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

    // Strip emails before matching phone numbers so digits inside emails aren't captured.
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

  let profiles = [];
  let active = 0;
  let profile = null;
  let last = {};
  let lastProvince = "";
  let lastTramite = "";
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
  let contactDraft = "";
  let panelProvince = "";
  let panelTramite = "__ALL__";
  let userPickedFilter = false;
  let userPickedTramite = false;
  let addFormOpen = false;
  let bulkDraft = "";
  let panelMsg = "";
  let panelMsgType = "ok";
  let busy = false;
  const autoFillEnabled = true;

  // One-shot guards so actions never repeat endlessly on MutationObserver ticks or page reloads
  let officeSiguienteClicked = false;
  let officeNextTimer = null;
  let contactProcessedKey = "";
  let phoneCycleTimers = [];
  let manualPausedPage = "";
  let lastObservedPageKind = "";
  const CONTACT_DONE_KEY = "exas_contact_done_v1";

  function clearOfficeNextTimer() {
    if (officeNextTimer) {
      clearTimeout(officeNextTimer);
      officeNextTimer = null;
    }
  }

  function clearPhoneTimers() {
    phoneCycleTimers.forEach(id => clearTimeout(id));
    phoneCycleTimers = [];
  }

  function clearManualPause() {
    manualPausedPage = "";
  }

  function pausePageForUser(kind = pageKind()) {
    // Keep applicant (NIE/Name) and contact (Phone/Email) pages working normally;
    // only pause automatic overrides on province / procedure (Trámite) / office pages.
    if (kind === "province" || kind === "procedure" || kind === "office") {
      manualPausedPage = kind;
      if (kind === "office" || kind === "procedure") {
        clearOfficeNextTimer();
        officeSiguienteClicked = true;
      }
      return;
    }
    if (kind === "contact") {
      // Stop any active remove/retype timer if user is manually typing in phone field,
      // without blocking normal once-only contact autofill logic.
      clearPhoneTimers();
    }
  }

  function readContactState() {
    try {
      const raw = sessionStorage.getItem(CONTACT_DONE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (_) {}
    return { emailDone: false, phoneDone: false, userSubmitted: false, phone: "", email: "" };
  }

  function writeContactState(state) {
    try {
      sessionStorage.setItem(CONTACT_DONE_KEY, JSON.stringify({
        emailDone: !!state.emailDone,
        phoneDone: !!state.phoneDone,
        userSubmitted: !!state.userSubmitted,
        phone: state.phone || "",
        email: state.email || "",
        ts: Date.now()
      }));
    } catch (_) {}
  }

  function clearContactDone() {
    contactProcessedKey = "";
    try { sessionStorage.removeItem(CONTACT_DONE_KEY); } catch (_) {}
  }

  function context(e) {
    let a = [e.name, e.id, e.getAttribute("aria-label"), e.getAttribute("placeholder"), e.getAttribute("title")];
    if (e.id) {
      let l = document.querySelector(`label[for="${CSS.escape(e.id)}"]`);
      if (l) a.push(l.innerText);
    }
    let p = e.closest("label");
    if (p) a.push(p.innerText);
    if (e.parentElement) a.push(e.parentElement.innerText);
    if (e.parentElement?.parentElement) a.push(e.parentElement.parentElement.innerText);
    return norm(a.join(" "));
  }

  function isCualquier(pref) {
    const n = norm(pref);
    return n === "cualquier" || n === "cualquier oficina" || n === "any" || n === "any office" || n === "cualquiera";
  }

  function isPlaceholderOption(o) {
    if (!o || !o.value || o.disabled) return true;
    const n = norm(o.textContent);
    if (!n) return true;
    return /^(selecciona|elige|despliega|choose|select)/.test(n);
  }

  function matchOfficeOption(s, prefs) {
    const opts = [...s.options].filter(o => !isPlaceholderOption(o));
    if (!opts.length || !prefs.length) return { value: "", label: "", matchedAny: false };

    for (const pref of prefs) {
      // Handle "cualquier" / "cualquier oficina" / "any" -> pick first available real office
      if (isCualquier(pref)) {
        const first = opts[0];
        if (first) {
          if (s.value !== first.value) {
            s.value = first.value;
            fire(s);
          }
          return { value: first.value, label: first.textContent.trim(), matchedAny: true, viaCualquier: true };
        }
        continue;
      }

      const pn = norm(pref);
      const pt = tokens(pref);
      let found =
        opts.find(o => norm(o.textContent) === pn) ||
        opts.find(o => {
          const on = norm(o.textContent);
          return on.length > 2 && pn.length > 2 && (on.includes(pn) || pn.includes(on));
        });

      if (!found && pt.length) {
        let best = null;
        let bestScore = 0;
        for (const o of opts) {
          const ot = new Set(tokens(o.textContent));
          const score = pt.reduce((n, t) => n + (ot.has(t) ? 1 : 0), 0);
          if (score > bestScore) {
            best = o;
            bestScore = score;
          }
        }
        if (best && bestScore >= 1) found = best;
      }

      if (found) {
        if (s.value !== found.value) {
          s.value = found.value;
          fire(s);
        }
        return { value: found.value, label: found.textContent.trim(), matchedAny: true, viaCualquier: false };
      }
    }

    // Nothing matched and no "cualquier" fallback was listed -> wait!
    return { value: "", label: "", matchedAny: false };
  }

  function radioLabelText(r) {
    if (!r) return "";
    if (r.id) {
      const sel = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(r.id) : r.id;
      const byFor = document.querySelector(`label[for="${sel}"]`);
      if (byFor?.innerText?.trim()) return byFor.innerText.trim();
    }
    const wrap = r.closest("label");
    if (wrap?.innerText?.trim()) return wrap.innerText.trim();
    const row = r.closest("tr, li, p");
    if (row?.innerText?.trim()) return row.innerText.trim();
    const parent = r.parentElement;
    if (parent?.innerText?.trim()) return parent.innerText.trim();
    return r.value || "";
  }

  function isDocTypeRadio(r) {
    const lbl = norm(radioLabelText(r));
    return lbl === "nie" || lbl === "n i e" || lbl === "dni" || lbl === "d n i" || lbl === "pasaporte" || lbl === "si" || lbl === "no";
  }

  function getOfficeRadios() {
    const radios = [...document.querySelectorAll('input[type="radio"]')]
      .filter(e => visible(e) && !e.disabled && !e.closest("#exas-v5-panel"));
    if (!radios.length) return [];
    return radios.filter(r => !isDocTypeRadio(r));
  }

  function selectRadioEl(r) {
    if (!r) return;
    if (!r.checked) {
      try { r.focus(); } catch (_) {}
      try { r.click(); } catch (_) {}
      if (!r.checked) {
        r.checked = true;
        fire(r, ["click"]);
      }
    }
  }

  function matchOfficeRadio(radios, prefs) {
    if (!radios.length || !prefs.length) return { radio: null, label: "", matchedAny: false };
    const items = radios.map(r => ({ radio: r, label: radioLabelText(r).trim() }));

    for (const pref of prefs) {
      if (isCualquier(pref)) {
        const first = items[0];
        if (first) {
          selectRadioEl(first.radio);
          return { radio: first.radio, label: first.label, matchedAny: true, viaCualquier: true };
        }
        continue;
      }

      const pn = norm(pref);
      const pt = tokens(pref);
      let found =
        items.find(it => norm(it.label) === pn) ||
        items.find(it => {
          const on = norm(it.label);
          return on.length > 2 && pn.length > 2 && (on.includes(pn) || pn.includes(on));
        });

      if (!found && pt.length) {
        let best = null;
        let bestScore = 0;
        for (const it of items) {
          const ot = new Set(tokens(it.label));
          const score = pt.reduce((n, t) => n + (ot.has(t) ? 1 : 0), 0);
          if (score > bestScore) {
            best = it;
            bestScore = score;
          }
        }
        if (best && bestScore >= 1) found = best;
      }

      if (found) {
        selectRadioEl(found.radio);
        return { radio: found.radio, label: found.label, matchedAny: true, viaCualquier: false };
      }
    }
    return { radio: null, label: "", matchedAny: false };
  }

  function matchOption(s, prefs) {
    const opts = [...s.options].filter(o => o.value && !o.disabled);
    for (const pref of prefs) {
      const pn = norm(pref);
      const pt = tokens(pref);
      let found =
        opts.find(o => norm(o.textContent) === pn) ||
        opts.find(o => {
          const on = norm(o.textContent);
          return on.length > 3 && (on.includes(pn) || pn.includes(on));
        });
      if (!found && pt.length) {
        let best = null;
        let bestScore = 0;
        for (const o of opts) {
          const ot = new Set(tokens(o.textContent));
          const score = pt.reduce((n, t) => n + (ot.has(t) ? 1 : 0), 0);
          if (score > bestScore) {
            best = o;
            bestScore = score;
          }
        }
        if (best && bestScore >= 1) found = best;
      }
      if (found) {
        if (s.value !== found.value) {
          s.value = found.value;
          fire(s);
        }
        return found.textContent.trim();
      }
    }
    return "";
  }

  function selectByContext(prefs, patterns) {
    if (!prefs.length) return "";
    for (const s of [...document.querySelectorAll("select")].filter(e => visible(e) && !e.closest("#exas-v5-panel"))) {
      const c = context(s);
      if (patterns.some(p => c.includes(p))) {
        const v = matchOption(s, prefs);
        if (v) return v;
      }
    }
    return "";
  }

  function hasVisibleContactInputs() {
    return [...document.querySelectorAll('input[type="tel"], input[type="email"]')]
      .some(e => visible(e) && !e.closest("#exas-v5-panel"));
  }

  function clickSiguienteOnce() {
    if (officeSiguienteClicked) return false;
    // Never auto-click Siguiente on the phone/email (contact) page — user always clicks manually there.
    if (pageKind() === "contact" || hasVisibleContactInputs()) return false;
    const btns = [...document.querySelectorAll('button, input[type="submit"], input[type="button"], a')]
      .filter(e => visible(e) && !e.disabled && !e.closest("#exas-v5-panel"));
    const nextBtn = btns.find(e => {
      const txt = norm(e.value || e.textContent || e.getAttribute("aria-label") || "");
      const meta = norm(`${e.id || ""} ${e.name || ""}`);
      return txt === "siguiente" || txt.includes("siguiente") || meta.includes("btnsiguiente") || meta.includes("siguiente");
    });
    if (nextBtn) {
      officeSiguienteClicked = true;
      clearOfficeNextTimer();
      const expectedKind = pageKind();
      officeNextTimer = setTimeout(() => {
        officeNextTimer = null;
        if (manualPausedPage === expectedKind) return;
        try {
          nextBtn.focus();
          nextBtn.click();
        } catch (_) {}
      }, 220);
      return true;
    }
    return false;
  }

  function setField(e, value, keepCase = false) {
    if (!e || value == null || value === "") return "";
    const v = keepCase ? String(value) : upper(value);
    if (e.value !== v) {
      e.focus();
      e.value = v;
      fire(e, ["keyup"]);
    }
    return e.value;
  }

  function validDocument(type, value) {
    const v = upper(String(value || "").trim()).replace(/\s+/g, "");
    const t = norm(type);
    if (t === "nie") return /^[XYZ]\d{7}[A-Z]$/.test(v);
    if (t === "dni") return /^\d{8}[A-Z]$/.test(v);
    if (t === "pasaporte") return !!v && !/^[XYZ]\d{7}[A-Z]$/.test(v) && !/^\d{8}[A-Z]$/.test(v);
    return false;
  }

  const adminWords = new Set([
    "provincia", "alicante", "barcelona", "madrid", "valencia", "malaga", "cadiz",
    "policia", "policia nacional", "extranjeria", "huellas", "tarjeta", "recogida",
    "asignacion", "certificados", "oficina", "tramite", "tramites", "nie", "dni", "pasaporte"
  ]);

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

  function findByContext(patterns) {
    const es = [...document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="radio"]):not([type="checkbox"]),textarea')]
      .filter(e => visible(e) && !e.disabled && !e.readOnly && !e.closest("#exas-v5-panel"));
    return es.find(x => patterns.some(p => context(x).includes(p))) || null;
  }

  function findAllByContext(patterns) {
    return [...document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="radio"]):not([type="checkbox"])')]
      .filter(e => visible(e) && !e.disabled && !e.readOnly && !e.closest("#exas-v5-panel") && patterns.some(p => context(e).includes(p)));
  }

  function fillByContext(value, patterns, keepCase = false) {
    if (!value) return "";
    const e = findByContext(patterns);
    return e ? setField(e, value, keepCase) : "";
  }

  function findDocInput() {
    const radios = [...document.querySelectorAll('input[type="radio"]')].filter(e => visible(e) && !e.closest("#exas-v5-panel"));
    const chosen = radios.find(r => r.checked);
    const textInputs = [...document.querySelectorAll('input:not([type]),input[type="text"],input[type="tel"]')]
      .filter(e => visible(e) && !e.disabled && !e.readOnly && !e.closest("#exas-v5-panel"));
    const nonName = textInputs.filter(e => !/nombre y apellidos|ano de nacimiento|anio de nacimiento|nacimiento|caducidad|fecha de caducidad|tarjeta actual|anno|fecha/.test(context(e)));

    const explicit = nonName.find(e => /nie|dni|pasaporte|documento|numero/.test(context(e)));
    if (explicit) return explicit;

    if (chosen) {
      const following = nonName.filter(e => !!(chosen.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (following.length) return following[0];
    }

    return nonName[0] || null;
  }

  function fillNieNumber(value) {
    if (!value) return "";
    const candidate = findDocInput();
    return candidate ? setField(candidate, value) : "";
  }

  function effectiveOffices() {
    // 1. If the selected entry has its own Prefer Oficina set, ONLY use that entry's list.
    const entryRaw = (profile?.offices || "").trim();
    if (entryRaw) {
      return { list: lines(entryRaw), source: "entry" };
    }
    // 2. Otherwise fall back to the main Cualquier / Default Oficina field.
    const mainRaw = (globalSettings.offices || "").trim();
    if (mainRaw) {
      return { list: lines(mainRaw), source: "main" };
    }
    // 3. Both empty -> do nothing on office page (user selects manually).
    return { list: [], source: "none" };
  }

  function savedPhonesList() {
    const out = Array.isArray(globalSettings.phones) ? [...globalSettings.phones] : [];
    const legacy = String((globalSettings.phone || "").trim()).replace(/\D/g, "");
    if (legacy && !out.includes(legacy)) out.push(legacy);
    return out;
  }

  function savedEmailsList() {
    const out = Array.isArray(globalSettings.emails) ? [...globalSettings.emails] : [];
    const legacy = String((globalSettings.email || "").trim());
    if (legacy && !out.some(e => e.toLowerCase() === legacy.toLowerCase())) out.push(legacy);
    return out;
  }

  function pickRandom(list) {
    if (!list.length) return "";
    if (list.length === 1) return list[0];
    return list[Math.floor(Math.random() * list.length)];
  }

  function effectivePhone() {
    return pickRandom(savedPhonesList());
  }

  function effectiveEmail() {
    return pickRandom(savedEmailsList());
  }

  function fillPhoneWithRetype(phoneInput, fullNumber) {
    if (!phoneInput || !fullNumber) return;
    clearPhoneTimers();

    // 0ms: immediately paste full phone number
    try { phoneInput.focus(); } catch (_) {}
    phoneInput.value = fullNumber;
    fire(phoneInput, ["keyup"]);

    if (fullNumber.length <= 3) return;
    const prefix = fullNumber.slice(0, -3);
    const last3 = fullNumber.slice(-3);

    // 250ms per digit remove (750ms total): 250, 500, 750ms
    const removeSteps = [
      prefix + last3.slice(0, 2),
      prefix + last3.slice(0, 1),
      prefix
    ];
    // 250ms per digit re-type (750ms total): 1000, 1250, 1500ms
    const retypeSteps = [
      prefix + last3.slice(0, 1),
      prefix + last3.slice(0, 2),
      prefix + last3
    ];

    removeSteps.forEach((val, i) => {
      const t = setTimeout(() => {
        if (!document.contains(phoneInput)) return;
        try { phoneInput.focus(); } catch (_) {}
        phoneInput.value = val;
        phoneInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }));
        fire(phoneInput, ["keyup"]);
      }, (i + 1) * 250);
      phoneCycleTimers.push(t);
    });

    retypeSteps.forEach((val, i) => {
      const ch = last3[i];
      const t = setTimeout(() => {
        if (!document.contains(phoneInput)) return;
        try { phoneInput.focus(); } catch (_) {}
        phoneInput.value = val;
        phoneInput.dispatchEvent(new KeyboardEvent("keydown", { key: ch, bubbles: true }));
        fire(phoneInput, ["keyup"]);
      }, 750 + (i + 1) * 250);
      phoneCycleTimers.push(t);
    });
  }

  function pageKind() {
    const b = norm(document.body?.innerText || "");
    const selects = [...document.querySelectorAll("select")].filter(e => visible(e) && !e.closest("#exas-v5-panel"));
    const inputs = [...document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="radio"]):not([type="checkbox"])')]
      .filter(e => visible(e) && !e.closest("#exas-v5-panel"));

    const hasTramiteSelect = selects.some(e => /tramites policia|tramite oficinas|tramite|procedimiento/.test(context(e)));
    const hasOfficeSelect = selects.some(e => /oficina|office|comisaria|sede/.test(context(e)));
    const hasProvSelect = selects.some(e => /provincia|province/.test(context(e)));
    const hasPhoneOrEmail = inputs.some(e => e.type === "tel" || e.type === "email" || /telefono|movil|phone|correo|email|e mail/.test(context(e)));
    const hasApplicantInput = inputs.some(e => /nombre y apellidos|pais de nacionalidad/.test(context(e)));
    const officeRadios = getOfficeRadios();
    const hasOfficeRadios =
      officeRadios.length > 0 &&
      !hasApplicantInput &&
      !hasProvSelect &&
      !hasTramiteSelect &&
      !hasPhoneOrEmail &&
      (/oficina|oficinas|sede|comisaria|cita disponible|selecciona.*oficina|oex|cnp|siguiente/.test(b) ||
        officeRadios.some(r => /oficina|sede|comisaria|oex|cnp/.test(context(r))));

    if (hasTramiteSelect) return "procedure";
    if (hasPhoneOrEmail && !hasApplicantInput) return "contact";
    if (hasOfficeSelect && !hasProvSelect) return "office";
    if (hasOfficeRadios) return "office";
    if (hasProvSelect) return "province";
    if (/por favor introduce los siguientes datos del solicitante|pais de nacionalidad|nombre y apellidos|tipo de documento/.test(b)) return "applicant";
    if (/selecciona oficina|oficinas disponibles/.test(b) && (hasOfficeSelect || officeRadios.length > 0)) return "office";
    if (/selecciona tramite|tramites oficinas de extranjeria|tramites policia nacional/.test(b)) return "procedure";
    if (/provincias disponibles|selecciona provincia/.test(b)) return "province";
    if (/telefono|correo electronico|e mail/.test(b) && inputs.length && !/resumen|justificante|cita confirmada|hora disponible|citas disponibles|fecha y hora/.test(b)) return "contact";
    if (/cita previa extranjeria/.test(b)) return "portal";
    return "other";
  }

  function row(k, v) {
    return `<div class="exas-row"><small>${esc(k)}</small><b>${esc(v || "Not detected / not set")}</b></div>`;
  }

  function currentSelect(patterns) {
    return [...document.querySelectorAll("select")].find(e => visible(e) && !e.closest("#exas-v5-panel") && patterns.some(p => context(e).includes(p))) || null;
  }

  function current(patterns) {
    const s = currentSelect(patterns);
    if (!s || !s.value) return "";
    return s.selectedOptions?.[0]?.textContent?.trim() || "";
  }

  function selectedDoc() {
    const r = [...document.querySelectorAll('input[type="radio"]:checked')].find(e => visible(e) && !e.closest("#exas-v5-panel"));
    return r ? (r.closest("label")?.innerText || r.parentElement?.innerText || "").trim() : "";
  }

  function profileProvinces(p) {
    return lines(p?.provincias || "").map(upper);
  }

  function profileTramites(p) {
    return lines(p?.tramites || "").map(upper);
  }

  function fuzzyMatch(a, b) {
    const na = norm(a);
    const nb = norm(b);
    if (!na || !nb) return false;
    return na === nb || (na.length > 3 && nb.length > 3 && (na.includes(nb) || nb.includes(na)));
  }

  function savedProvinces() {
    const map = new Map();
    profiles.forEach(p => {
      profileProvinces(p).forEach(pr => {
        const key = norm(pr);
        if (key && !map.has(key)) map.set(key, pr);
      });
    });
    return [...map.values()].sort((a, b) => a.localeCompare(b, "es"));
  }

  function matchesProvince(p, provName) {
    if (!provName || provName === "__ALL__") return true;
    const provs = profileProvinces(p);
    if (provName === "__UNASSIGNED__") return provs.length === 0;
    return provs.some(pr => fuzzyMatch(pr, provName));
  }

  function matchesTramite(p, tramName) {
    if (!tramName || tramName === "__ALL__") return true;
    const trams = profileTramites(p);
    if (tramName === "__UNASSIGNED__") return trams.length === 0;
    return trams.some(tr => fuzzyMatch(tr, tramName));
  }

  function tramitesForProvince(provName) {
    const map = new Map();
    profiles
      .filter(p => matchesProvince(p, provName))
      .forEach(p => {
        profileTramites(p).forEach(tr => {
          const key = norm(tr);
          if (key && !map.has(key)) map.set(key, tr);
        });
      });
    return [...map.values()].sort((a, b) => a.localeCompare(b, "es"));
  }

  function allKnownTramites() {
    const map = new Map();
    profiles.forEach(p => {
      profileTramites(p).forEach(tr => {
        const key = norm(tr);
        if (key && !map.has(key)) map.set(key, tr);
      });
    });
    return [...map.values()].sort((a, b) => a.localeCompare(b, "es"));
  }

  function countForProvince(provName) {
    return profiles.filter(p => matchesProvince(p, provName)).length;
  }

  function countForProvinceTramite(provName, tramName) {
    return profiles.filter(p => matchesProvince(p, provName) && matchesTramite(p, tramName)).length;
  }

  function resolveInitialProvince() {
    if (userPickedFilter && panelProvince) return panelProvince;
    const pageProv = current(["provincia", "province"]);
    if (pageProv) {
      const match = savedProvinces().find(sp => fuzzyMatch(sp, pageProv));
      if (match) return match;
      return upper(pageProv);
    }
    if (panelProvince) return panelProvince;
    if (lastProvince) return upper(lastProvince);
    const activeProvs = profileProvinces(profiles[active]);
    if (activeProvs.length) return activeProvs[0];
    return "__ALL__";
  }

  function resolveInitialTramite(provName) {
    const tramList = tramitesForProvince(provName);
    const unassignedCount = countForProvinceTramite(provName, "__UNASSIGNED__");

    if (userPickedTramite) {
      if (panelTramite === "__ALL__") return "__ALL__";
      if (panelTramite === "__UNASSIGNED__" && unassignedCount > 0) return "__UNASSIGNED__";
      const match = tramList.find(t => fuzzyMatch(t, panelTramite));
      if (match) return match;
    }

    if (lastTramite) {
      const match = tramList.find(t => fuzzyMatch(t, lastTramite));
      if (match) return match;
    }

    if (panelTramite && panelTramite !== "__ALL__" && panelTramite !== "__UNASSIGNED__") {
      const match = tramList.find(t => fuzzyMatch(t, panelTramite));
      if (match) return match;
    }

    if (provName !== "__ALL__" && tramList.length === 1 && unassignedCount === 0) {
      return tramList[0];
    }

    return "__ALL__";
  }

  function setStatusMessage(msg, type = "ok") {
    panelMsg = msg;
    panelMsgType = type;
  }

  async function saveLastProvince(prov) {
    const cleaned = upper(String(prov || "").trim());
    if (!cleaned || cleaned === "__ALL__" || cleaned === "__UNASSIGNED__") return;
    if (lastProvince === cleaned && last.province === cleaned) return;
    lastProvince = cleaned;
    last.province = cleaned;
    try {
      await chrome.storage.local.set({ lastProvince: cleaned });
    } catch (_) {}
  }

  async function saveLastTramite(tram) {
    const cleaned = upper(String(tram || "").trim());
    if (cleaned === "__ALL__" || cleaned === "__UNASSIGNED__") {
      lastTramite = "";
      try {
        await chrome.storage.local.set({ lastTramite: "" });
      } catch (_) {}
      return;
    }
    if (!cleaned) return;
    if (lastTramite === cleaned && last.tramite === cleaned) return;
    lastTramite = cleaned;
    last.tramite = cleaned;
    try {
      await chrome.storage.local.set({ lastTramite: cleaned });
    } catch (_) {}
  }

  function selectDocRadio(docType) {
    const dt = norm(docType || "");
    if (!dt) return false;
    const radios = [...document.querySelectorAll('input[type="radio"]')].filter(e => visible(e) && !e.closest("#exas-v5-panel"));
    const r = radios.find(e => {
      const t = norm(e.closest("label")?.innerText || e.parentElement?.innerText || e.value || "");
      return (
        t === dt ||
        (dt === "nie" && (t.includes("n i e") || t.includes("nie"))) ||
        (dt === "dni" && (t.includes("d n i") || t.includes("dni"))) ||
        (dt === "pasaporte" && t.includes("pasaporte"))
      );
    });
    if (r) {
      if (!r.checked) {
        r.checked = true;
        fire(r);
      }
      return true;
    }
    return false;
  }

  function applyOfficeSelection(notes, allowAutoClick = true) {
    const { list: officePrefs } = effectiveOffices();
    // If both per-entry Prefer Oficina and main Cualquier Oficina are empty -> do nothing!
    if (!officePrefs.length) return "";

    const officeSel = currentSelect(["oficina", "office", "comisaria", "sede"]);
    if (officeSel) {
      const res = matchOfficeOption(officeSel, officePrefs);
      if (res.matchedAny && res.label) {
        last.office = res.label;
        notes.push(`Office: ${res.label}${res.viaCualquier ? " (any)" : ""}`);
        if (allowAutoClick && globalSettings.autoNextOffice && !officeSiguienteClicked) {
          const clicked = clickSiguienteOnce();
          if (clicked) notes.push("Clicked Siguiente (1x)");
        }
        return res.label;
      }
      return "";
    }

    const officeRadios = getOfficeRadios();
    if (officeRadios.length) {
      const res = matchOfficeRadio(officeRadios, officePrefs);
      if (res.matchedAny && res.label) {
        last.office = res.label;
        notes.push(`Office: ${res.label}${res.viaCualquier ? " (any)" : ""}`);
        if (allowAutoClick && globalSettings.autoNextOffice && !officeSiguienteClicked) {
          const clicked = clickSiguienteOnce();
          if (clicked) notes.push("Clicked Siguiente (1x)");
        }
        return res.label;
      }
    }
    return "";
  }

  function applyContactFields(notes, forceRetype = false) {
    const phones = savedPhonesList();
    const emails = savedEmailsList();
    const key = `${location.pathname}|${phones.join(",")}|${emails.join(",")}`;
    const state = forceRetype
      ? { emailDone: false, phoneDone: false, userSubmitted: false, phone: "", email: "" }
      : readContactState();

    if (!forceRetype) {
      if (state.userSubmitted) return;
      if (contactProcessedKey === key) return;
      const emailSatisfied = !emails.length || state.emailDone;
      const phoneSatisfied = !phones.length || state.phoneDone;
      if (emailSatisfied && phoneSatisfied) {
        if (state.email && !last.email) last.email = state.email;
        if (state.phone && !last.phone) last.phone = state.phone;
        contactProcessedKey = key;
        return;
      }
    }

    const byCtxEmail = findAllByContext(["correo", "email", "e mail"]);
    const byTypeEmail = [...document.querySelectorAll('input[type="email"]')]
      .filter(e => visible(e) && !e.disabled && !e.readOnly && !e.closest("#exas-v5-panel"));
    const uniqueEmailInputs = [...new Set([...byTypeEmail, ...byCtxEmail])];

    const phoneInput =
      [...document.querySelectorAll('input[type="tel"]')].find(e => visible(e) && !e.disabled && !e.readOnly && !e.closest("#exas-v5-panel")) ||
      findByContext(["telefono", "movil", "phone", "tel"]);

    let changed = false;

    // Fill ALL visible email fields (both Email and Confirm/Repetir Email) with the SAME selected email once.
    if (emails.length && uniqueEmailInputs.length && (forceRetype || !state.emailDone)) {
      const existingEmail = uniqueEmailInputs.map(i => (i.value || "").trim()).find(Boolean) || "";
      const allFilled = uniqueEmailInputs.every(i => (i.value || "").trim().length > 0);
      if (!forceRetype && allFilled && existingEmail) {
        state.emailDone = true;
        state.email = existingEmail;
        last.email = existingEmail;
        changed = true;
      } else {
        const chosenEmail = pickRandom(emails);
        if (chosenEmail) {
          uniqueEmailInputs.forEach(inp => setField(inp, chosenEmail, true));
          state.emailDone = true;
          state.email = chosenEmail;
          last.email = chosenEmail;
          notes.push(`Email (${uniqueEmailInputs.length}): ${chosenEmail}`);
          changed = true;
        }
      }
    }

    // Paste ONE random saved phone immediately, remove last 3 digits (250ms each), retype (250ms each) — ONCE only.
    // NEVER click Siguiente on the contact page.
    if (phones.length && phoneInput && (forceRetype || !state.phoneDone)) {
      const curDigits = (phoneInput.value || "").replace(/\D/g, "");
      if (!forceRetype && curDigits && phones.some(p => p === curDigits || curDigits.endsWith(p))) {
        state.phoneDone = true;
        state.phone = curDigits;
        last.phone = curDigits;
        changed = true;
      } else {
        const chosenPhone = pickRandom(phones);
        if (chosenPhone) {
          fillPhoneWithRetype(phoneInput, chosenPhone);
          state.phoneDone = true;
          state.phone = chosenPhone;
          last.phone = chosenPhone;
          notes.push(`Phone: ${chosenPhone} (250ms/digit rm & retype)`);
          changed = true;
        }
      }
    }

    if (changed) {
      writeContactState(state);
      const emailDoneNow = !emails.length || state.emailDone;
      const phoneDoneNow = !phones.length || state.phoneDone;
      if (emailDoneNow && phoneDoneNow) {
        contactProcessedKey = key;
      }
    }
  }

  function applyProfile(opts = { report: false, forceContact: false, manual: false }) {
    const k = pageKind();
    if (opts.manual) {
      clearManualPause();
    } else if (manualPausedPage && manualPausedPage === k) {
      return;
    }
    const notes = [];

    if (k === "province" && profile) {
      const targetProv =
        panelProvince && panelProvince !== "__ALL__" && panelProvince !== "__UNASSIGNED__"
          ? [panelProvince, ...lines(profile.provincias)]
          : lastProvince
            ? [lastProvince, ...lines(profile.provincias)]
            : lines(profile.provincias);
      const v = selectByContext(targetProv, ["provincia", "province"]);
      if (v) {
        last.province = v;
        saveLastProvince(v);
        notes.push(`Provincia: ${v}`);
      }
    }

    if (k === "procedure") {
      // On Trámite page, pre-select office without auto-clicking Siguiente so user can change Prefer Oficina freely
      applyOfficeSelection(notes, false);
      if (profile) {
        const tramPrefs = [
          ...(panelTramite && panelTramite !== "__ALL__" && panelTramite !== "__UNASSIGNED__" ? [panelTramite] : []),
          ...(lastTramite ? [lastTramite] : []),
          ...lines(profile.tramites)
        ];
        const uniqueTramPrefs = [...new Set(tramPrefs.map(upper))];
        const t1 = selectByContext(uniqueTramPrefs, ["tramites oficinas", "tramite oficinas", "procedimiento"]);
        const t2 = selectByContext(uniqueTramPrefs, ["tramites policia", "tramite policia"]);
        if (t1) {
          last.tramite = t1;
          notes.push(`Trámite: ${t1}`);
        } else if (t2) {
          last.tramite = t2;
          notes.push(`Trámite: ${t2}`);
        }
      }
    }

    if (k === "office") {
      const chosen = applyOfficeSelection(notes, true);
      if (!chosen && opts.report) {
        setStatusMessage("No preferred office matched. Waiting (check office list or add 'cualquier').", "err");
        return;
      }
    }

    if (k === "applicant" && profile) {
      if (selectDocRadio(profile.docType)) {
        notes.push(`Type: ${upper(profile.docType)}`);
      }
      const docOk = validDocument(profile.docType, profile.docNumber);
      if (docOk) {
        const filledDoc = fillNieNumber(profile.docNumber);
        if (filledDoc) notes.push(`Doc: ${filledDoc}`);
      } else if (profile.docNumber && opts.report) {
        setStatusMessage(`Invalid ${upper(profile.docType || "DOC")} format: ${upper(profile.docNumber)}`, "err");
        return;
      }

      const nameOk = validHumanName(profile.fullName, profile);
      if (nameOk) {
        const filledName = fillByContext(profile.fullName, ["nombre y apellidos"]);
        if (filledName) notes.push(`Name: ${filledName}`);
      } else if (profile.fullName && opts.report) {
        setStatusMessage(`Name rejected by validation: ${upper(profile.fullName)}`, "err");
        return;
      }

      const entryNats = lines(profile.nationality);
      const defaultNats = lines(globalSettings.defaultCountry ?? "ANGOLA");
      const n = selectByContext(entryNats.length ? entryNats : defaultNats, ["nacionalidad", "pais de nacionalidad"]);
      if (n) {
        last.nationality = n;
        notes.push(`Nationality: ${n}`);
      }

      // Año de nacimiento (aaaa) - per selected applicant entry
      const byVal = normalizeYear(profile.birthYear);
      const yearInput = findByContext(["ano de nacimiento", "anio de nacimiento", "nacimiento", "anno"]);
      if (byVal) {
        if (yearInput) {
          setField(yearInput, byVal, true);
          last.birthYear = byVal;
          notes.push(`Birth: ${byVal}`);
        }
      } else if (opts.clearEmptyDates && yearInput && yearInput.value) {
        setField(yearInput, "", true);
        last.birthYear = "";
      }

      // Fecha de Caducidad de tu tarjeta actual (dd/mm/aaaa) - per selected applicant entry
      const expRaw = String(profile.cardExpiry || "").trim();
      const expInput = findByContext(["fecha de caducidad", "caducidad de tu tarjeta", "caducidad", "tarjeta actual", "fecha caducidad"]);
      if (expRaw && validExpiry(expRaw)) {
        const expNorm = normalizeExpiry(expRaw);
        if (expInput) {
          const valToFill =
            expInput.type === "date"
              ? expNorm.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1")
              : expNorm;
          setField(expInput, valToFill, true);
          last.cardExpiry = expNorm;
          notes.push(`Expiry: ${expNorm}`);
        }
      } else if (opts.clearEmptyDates && expInput && expInput.value) {
        setField(expInput, "", true);
        last.cardExpiry = "";
      }
    }

    if (k === "province" || k === "procedure" || k === "applicant" || k === "office") {
      clearPhoneTimers();
      clearContactDone();
    }

    if (k === "contact") {
      applyContactFields(notes, !!opts.forceContact);
    }

    if (opts.report) {
      if (notes.length) setStatusMessage(`Filled — ${notes.join(" · ")}`, "ok");
      else if (profile) setStatusMessage(`Selected: ${profile.fullName || profile.name || "Entry"}`, "ok");
    }
  }

  function panelHTML() {
    const info = $("exas-info");
    if (!info) return;

    const k = pageKind();
    const p = profile || {};
    const provList = savedProvinces();
    panelProvince = resolveInitialProvince();
    const provUnassignedCount = countForProvince("__UNASSIGNED__");
    const provTotalCount = countForProvince(panelProvince);

    const tramList = tramitesForProvince(panelProvince);
    const tramUnassignedCount = countForProvinceTramite(panelProvince, "__UNASSIGNED__");
    panelTramite = resolveInitialTramite(panelProvince);

    const filtered = profiles
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => matchesProvince(item, panelProvince) && matchesTramite(item, panelTramite));

    const provLabel =
      panelProvince === "__ALL__"
        ? "ALL PROVINCES"
        : panelProvince === "__UNASSIGNED__"
          ? "NO PROVINCE"
          : panelProvince;

    const tramLabel =
      panelTramite === "__ALL__"
        ? "ALL TRÁMITES"
        : panelTramite === "__UNASSIGNED__"
          ? "NO TRÁMITE"
          : panelTramite;

    let h = `<div class="exas-profile-head">Selected: <b>${esc(p.fullName || p.name || "None")}</b>${p.docNumber ? ` <span class="exas-pill">${esc(upper(p.docType || "DOC"))}: ${esc(upper(p.docNumber))}</span>` : ""}</div>`;

    // Always-visible Quick Paste & Auto-Save field
    h += `<div class="exas-quick-save">`;
    h += `<label class="exas-label" for="exas-bulk-input" style="margin-top:0">Paste Data (auto-splits &amp; saves)</label>`;
    h += `<textarea id="exas-bulk-input" class="exas-textarea exas-quick-ta" placeholder="Paste: Provincia,Tramite,NIE,Name (auto-saves on paste)">${esc(bulkDraft)}</textarea>`;
    h += `<div class="exas-tool-row" style="margin:5px 0 0">`;
    h += `<button type="button" class="exas-tool-btn bulk" id="exas-bulk-save">Split &amp; Save</button>`;
    h += `<button type="button" class="exas-tool-btn${addFormOpen ? " active" : ""}" id="exas-toggle-add">${addFormOpen ? "Cancel" : "+ Add 1 Entry"}</button>`;
    h += `</div>`;
    h += `<div id="exas-bulk-preview" class="exas-bulk-preview"></div>`;
    h += `</div>`;

    // Office & single combined Phone+Email settings right inside Tayyab panel
    const curOffices = (globalSettings.offices || "").trim();
    const curPhones = savedPhonesList();
    const curEmails = savedEmailsList();
    h += `<div class="exas-settings-box">`;
    h += `<div class="exas-add-title">Main Office (All Provincias) · Phone &amp; Email</div>`;
    h += `<label class="exas-label" for="exas-set-offices">Main Office Fallback (all provincias — used if entry Prefer Oficina is empty; e.g. <code>cualquier</code>)</label>`;
    h += `<input id="exas-set-offices" class="exas-input" value="${esc(curOffices)}" placeholder="cualquier">`;
    h += `<label class="exas-check-label"><input type="checkbox" id="exas-set-autonext"${globalSettings.autoNextOffice ? " checked" : ""}> Auto-click <b>Siguiente</b> once after office match</label>`;
    h += `<label class="exas-label" for="exas-set-country" style="margin-top:8px">Default País / Nacionalidad (change anytime)</label>`;
    h += `<input id="exas-set-country" class="exas-input" value="${esc(globalSettings.defaultCountry ?? "ANGOLA")}" placeholder="ANGOLA">`;
    h += `<label class="exas-label" for="exas-set-contact" style="margin-top:8px">Phone &amp; Email List (1 field — auto-splits &amp; saves on paste)</label>`;
    h += `<textarea id="exas-set-contact" class="exas-textarea exas-quick-ta" placeholder="612345678, ali@gmail.com&#10;699887766, test@yahoo.com">${esc(contactDraft)}</textarea>`;
    h += `<div class="exas-saved-counts">Saved: <b>${curPhones.length}</b> ${curPhones.length === 1 ? "phone" : "phones"} · <b>${curEmails.length}</b> ${curEmails.length === 1 ? "email" : "emails"}</div>`;
    if (curPhones.length || curEmails.length) {
      h += `<div class="exas-chip-list">`;
      curPhones.forEach((ph, i) => {
        h += `<span class="exas-chip">${esc(ph)} <button type="button" class="exas-chip-del" data-del-phone="${i}" title="Remove">×</button></span>`;
      });
      curEmails.forEach((em, i) => {
        h += `<span class="exas-chip email">${esc(em)} <button type="button" class="exas-chip-del" data-del-email="${i}" title="Remove">×</button></span>`;
      });
      h += `</div>`;
    }
    h += `<button type="button" class="exas-save-entry" id="exas-save-settings" style="margin-top:6px;background:linear-gradient(135deg,#0f172a 0%,#3730a3 60%,#0284c7 100%)!important">Save Office, Phone &amp; Email</button>`;
    h += `</div>`;

    if (addFormOpen) {
      const defaultProv = panelProvince !== "__ALL__" && panelProvince !== "__UNASSIGNED__" ? panelProvince : (profileProvinces(p)[0] || "");
      const defaultTram = panelTramite !== "__ALL__" && panelTramite !== "__UNASSIGNED__" ? panelTramite : (profileTramites(p)[0] || "");
      const allTrams = allKnownTramites();

      h += `<div class="exas-add-box">`;
      h += `<div class="exas-add-title">Add NIE &amp; Name under Provincia &amp; Trámite</div>`;
      h += `<label class="exas-label">Provincia<input id="exas-new-prov" class="exas-input" value="${esc(defaultProv)}" placeholder="e.g. BARCELONA"></label>`;
      h += `<label class="exas-label">Trámite<input id="exas-new-tram" class="exas-input" list="exas-tram-options" value="${esc(defaultTram)}" placeholder="e.g. TOMA DE HUELLAS"></label>`;
      h += `<datalist id="exas-tram-options">${allTrams.map(t => `<option value="${esc(t)}"></option>`).join("")}</datalist>`;
      h += `<div class="exas-add-grid">`;
      h += `<label class="exas-label">Doc Type<select id="exas-new-doctype" class="exas-select"><option value="NIE">N.I.E.</option><option value="DNI">D.N.I.</option><option value="PASAPORTE">PASAPORTE</option></select></label>`;
      h += `<label class="exas-label">Doc Number<input id="exas-new-docnum" class="exas-input" placeholder="Z2132963V"></label>`;
      h += `</div>`;
      h += `<label class="exas-label">Full Name<input id="exas-new-name" class="exas-input" placeholder="NAME AND SURNAMES"></label>`;
      h += `<div class="exas-add-grid">`;
      h += `<label class="exas-label">Birth Year<input id="exas-new-birth" class="exas-input" inputmode="numeric" maxlength="4" placeholder="aaaa (1992)"></label>`;
      h += `<label class="exas-label">Card Expiry<input id="exas-new-expiry" class="exas-input" placeholder="dd/mm/aaaa"></label>`;
      h += `</div>`;
      h += `<label class="exas-label">Prefer Oficina (optional)<input id="exas-new-office" class="exas-input" placeholder="e.g. rambla, igualada (empty = use Main Office)"></label>`;
      h += `<label class="exas-label">Nationality (optional)<input id="exas-new-nat" class="exas-input" value="${esc(globalSettings.defaultCountry ?? "ANGOLA")}" placeholder="e.g. ANGOLA"></label>`;
      h += `<button type="button" class="exas-save-entry" id="exas-save-entry">Save Entry</button>`;
      h += `</div>`;
    }

    if (panelMsg) {
      h += `<div class="exas-msg ${panelMsgType === "err" ? "err" : "ok"}">${esc(panelMsg)}</div>`;
    }

    // STEP 1: Provincia BUTTONS
    h += `<div class="exas-field-block">`;
    h += `<div class="exas-label">1. Select Provincia</div>`;
    h += `<div class="exas-btn-grid">`;
    provList.forEach(pr => {
      const cnt = countForProvince(pr);
      const isAct = panelProvince !== "__ALL__" && panelProvince !== "__UNASSIGNED__" && fuzzyMatch(pr, panelProvince);
      h += `<button type="button" class="exas-prov-btn${isAct ? " active" : ""}" data-prov="${esc(pr)}">${esc(pr)} <span>${cnt}</span></button>`;
    });
    if (provUnassignedCount > 0) {
      h += `<button type="button" class="exas-prov-btn${panelProvince === "__UNASSIGNED__" ? " active" : ""}" data-prov="__UNASSIGNED__">OTHER <span>${provUnassignedCount}</span></button>`;
    }
    if (profiles.length > 0) {
      h += `<button type="button" class="exas-prov-btn${panelProvince === "__ALL__" ? " active" : ""}" data-prov="__ALL__">ALL <span>${profiles.length}</span></button>`;
    }
    if (!provList.length && !provUnassignedCount) {
      h += `<div class="exas-empty-sm">No provincias saved yet. Paste a list above.</div>`;
    }
    h += `</div></div>`;

    // STEP 2: Trámite BUTTONS
    h += `<div class="exas-field-block">`;
    h += `<div class="exas-label">2. Select Trámite (${esc(provLabel)})</div>`;
    h += `<div class="exas-tram-list">`;
    if (tramList.length > 1 || (tramList.length > 0 && tramUnassignedCount > 0)) {
      h += `<button type="button" class="exas-tram-btn${panelTramite === "__ALL__" ? " active" : ""}" data-tramite="__ALL__">ALL TRÁMITES <span>${provTotalCount}</span></button>`;
    }
    tramList.forEach(tr => {
      const cnt = countForProvinceTramite(panelProvince, tr);
      const isAct = panelTramite !== "__ALL__" && panelTramite !== "__UNASSIGNED__" && fuzzyMatch(tr, panelTramite);
      h += `<button type="button" class="exas-tram-btn${isAct ? " active" : ""}" data-tramite="${esc(tr)}">${esc(tr)} <span>${cnt}</span></button>`;
    });
    if (tramUnassignedCount > 0) {
      h += `<button type="button" class="exas-tram-btn${panelTramite === "__UNASSIGNED__" ? " active" : ""}" data-tramite="__UNASSIGNED__">NO TRÁMITE <span>${tramUnassignedCount}</span></button>`;
    }
    if (!tramList.length && !tramUnassignedCount) {
      h += `<div class="exas-empty-sm">Select a provincia or import entries to see trámites.</div>`;
    }
    h += `</div></div>`;

    // STEP 3: Data list with RADIO BUTTONS
    h += `<div class="exas-section-row">`;
    h += `<div class="exas-section">3. Select Applicant (${filtered.length})</div>`;
    h += `</div>`;
    h += `<div class="exas-filter-crumb">${esc(provLabel)} › ${esc(tramLabel)}</div>`;

    h += `<div class="exas-profiles">`;
    if (!filtered.length) {
      h += `<div class="exas-empty">No NIE / Name entries saved for <b>${esc(provLabel)}</b> › <b>${esc(tramLabel)}</b> yet.</div>`;
    } else {
      filtered.forEach(({ item, idx }) => {
        const isActive = idx === active;
        const displayTitle = upper(item.fullName || item.name || `Entry ${idx + 1}`);
        const docType = upper(item.docType || "DOC");
        const docNum = upper(item.docNumber || "No document number");
        const docValid = item.docNumber ? validDocument(item.docType, item.docNumber) : false;
        const nameValid = item.fullName ? validHumanName(item.fullName, item) : false;
        const metaParts = [];
        if (item.birthYear) metaParts.push(`Born: ${item.birthYear}`);
        if (item.cardExpiry) metaParts.push(`Exp: ${normalizeExpiry(item.cardExpiry)}`);
        if (item.nationality) metaParts.push(upper(lines(item.nationality)[0] || ""));
        if (panelProvince === "__ALL__" && profileProvinces(item)[0]) metaParts.push(profileProvinces(item)[0]);
        if (panelTramite === "__ALL__" && profileTramites(item)[0]) metaParts.push(profileTramites(item)[0]);

        const birthVal = normalizeYear(item.birthYear);
        const expiryVal = item.cardExpiry ? normalizeExpiry(item.cardExpiry) : "";
        const birthInvalid = String(item.birthYear || "").trim() && !birthVal;
        const expiryInvalid = String(item.cardExpiry || "").trim() && !validExpiry(item.cardExpiry);

        h += `<div class="exas-entry-row${isActive ? " active" : ""}" data-profile="${idx}">`;
        h += `<input type="radio" class="exas-entry-radio" name="exas-entry-radio" ${isActive ? "checked" : ""} aria-label="${esc(displayTitle)}" tabindex="-1">`;
        h += `<div class="exas-entry-body">`;
        h += `<span class="exas-entry-name">${esc(displayTitle)}</span>`;
        h += `<span class="exas-entry-doc${item.docNumber && !docValid ? " bad" : ""}">${esc(docType)}: <b>${esc(docNum)}</b>${item.docNumber ? (docValid ? " ✓" : " (Invalid)") : ""}</span>`;
        if (item.fullName && !nameValid) {
          h += `<span class="exas-entry-warn">Name failed validation check</span>`;
        }
        if (metaParts.length) {
          h += `<span class="exas-entry-meta">${esc(metaParts.join(" · "))}</span>`;
        }
        h += `<div class="exas-entry-dates">`;
        h += `<label class="exas-inline-field"><span>Año</span><input type="text" class="exas-inline-input${birthInvalid ? " invalid" : (birthVal ? " valid" : "")}" data-edit-birth="${idx}" inputmode="numeric" maxlength="4" value="${esc(item.birthYear || "")}" placeholder="aaaa" autocomplete="off"></label>`;
        h += `<label class="exas-inline-field"><span>Caducidad</span><input type="text" class="exas-inline-input${expiryInvalid ? " invalid" : (expiryVal && validExpiry(expiryVal) ? " valid" : "")}" data-edit-expiry="${idx}" maxlength="10" value="${esc(expiryVal)}" placeholder="dd/mm/aaaa" autocomplete="off"></label>`;
        h += `<label class="exas-inline-field full"><span>Prefer Oficina</span><input type="text" class="exas-inline-input" data-edit-office="${idx}" value="${esc(item.offices || "")}" placeholder="empty = use Main Office / cualquier" autocomplete="off"></label>`;
        h += `</div>`;
        h += `</div>`;
        h += `<button type="button" class="exas-del-btn" data-delete-profile="${idx}" title="Delete entry">✕</button>`;
        h += `</div>`;
      });
    }
    h += `</div>`;

    h += `<div class="exas-section" style="margin-top:10px">Detected page details</div>`;
    h += row("Page", k);
    h += row("Provincia", current(["provincia", "province"]) || lastProvince || last.province || "");
    if (k === "office" || k === "procedure") {
      const checkedRadio = getOfficeRadios().find(r => r.checked);
      h += row("Office", current(["oficina", "office", "comisaria", "sede"]) || (checkedRadio ? radioLabelText(checkedRadio) : "") || last.office || "");
    }
    if (k === "procedure") {
      h += row("Trámite", current(["tramites policia", "tramite oficinas", "tramite", "procedimiento"]) || lastTramite || last.tramite || "");
    }
    if (k === "applicant") {
      h += row("Document type", selectedDoc() || p.docType || "");
      const docInput = findDocInput();
      h += row("Document number", docInput?.value || (p.docNumber ? (validDocument(p.docType, p.docNumber) ? p.docNumber : "Invalid format for selected type") : ""));
      const nameInput = findByContext(["nombre y apellidos"]);
      h += row("Full name", nameInput?.value || p.fullName || "");
      const yearInp = findByContext(["ano de nacimiento", "anio de nacimiento", "nacimiento", "anno"]);
      h += row("Año de nacimiento", yearInp?.value || p.birthYear || "");
      const expInp = findByContext(["fecha de caducidad", "caducidad de tu tarjeta", "caducidad", "tarjeta actual", "fecha caducidad"]);
      h += row("Fecha de caducidad", expInp?.value || (p.cardExpiry ? normalizeExpiry(p.cardExpiry) : ""));
      h += row("Nationality", current(["nacionalidad", "pais de nacionalidad"]) || last.nationality || "");
    }
    if (k === "contact") {
      h += row("Selected Phone", last.phone || (savedPhonesList()[0] || ""));
      h += row("Selected Email", last.email || (savedEmailsList()[0] || ""));
    }

    info.innerHTML = h;

    // Shared helper to merge newly parsed phones/emails into globalSettings and save immediately
    const importContactText = async (raw, alsoSaveOffice = false) => {
      const parsed = parsePhonesAndEmails(raw);
      const nextPhones = savedPhonesList();
      const nextEmails = savedEmailsList();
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

      const officesVal = alsoSaveOffice ? ($("exas-set-offices")?.value || "").trim() : globalSettings.offices;
      const autoNextVal = alsoSaveOffice ? !!$("exas-set-autonext")?.checked : globalSettings.autoNextOffice;
      const countryVal = alsoSaveOffice ? upper(($("exas-set-country")?.value ?? "").trim()) : (globalSettings.defaultCountry ?? "ANGOLA");

      globalSettings = {
        offices: officesVal,
        officesInitialized: alsoSaveOffice ? true : !!globalSettings.officesInitialized,
        defaultCountry: countryVal,
        phones: nextPhones,
        emails: nextEmails,
        phone: "",
        email: "",
        autoNextOffice: autoNextVal
      };
      contactDraft = "";
      officeSiguienteClicked = false;
      if (addedP || addedE) clearContactDone();
      await chrome.storage.local.set({ globalSettings });

      if (addedP || addedE) {
        setStatusMessage(`Saved! +${addedP} phone, +${addedE} email (${nextPhones.length} phones, ${nextEmails.length} emails total).`, "ok");
        applyProfile({ report: false, forceContact: true, manual: true });
      } else if (alsoSaveOffice) {
        setStatusMessage("Office & Contact settings saved!", "ok");
      } else {
        setStatusMessage("No new phone numbers or emails found.", "err");
      }
      panelHTML();
    };

    const mainOffInput = $("exas-set-offices");
    if (mainOffInput) {
      mainOffInput.addEventListener("input", async () => {
        globalSettings = { ...globalSettings, offices: mainOffInput.value.trim(), officesInitialized: true };
        officeSiguienteClicked = false;
        await chrome.storage.local.set({ globalSettings });
      });
    }
    const autoNextChk = $("exas-set-autonext");
    if (autoNextChk) {
      autoNextChk.addEventListener("change", async () => {
        globalSettings = { ...globalSettings, autoNextOffice: !!autoNextChk.checked };
        officeSiguienteClicked = false;
        await chrome.storage.local.set({ globalSettings });
      });
    }
    const countryInput = $("exas-set-country");
    if (countryInput) {
      countryInput.addEventListener("input", async () => {
        const a = countryInput.selectionStart;
        const b = countryInput.selectionEnd;
        const v = upper(countryInput.value);
        if (countryInput.value !== v) {
          countryInput.value = v;
          try { countryInput.setSelectionRange(a, b); } catch (_) {}
        }
        globalSettings = { ...globalSettings, defaultCountry: v.trim() };
        await chrome.storage.local.set({ globalSettings });
        if (pageKind() === "applicant") applyProfile({ report: false, manual: true });
      });
    }

    const contactInput = $("exas-set-contact");
    if (contactInput) {
      contactInput.addEventListener("input", () => {
        contactDraft = contactInput.value;
      });
      contactInput.addEventListener("paste", ev => {
        const pasted = ev.clipboardData?.getData("text") || "";
        if (!pasted.trim()) return;
        const test = parsePhonesAndEmails(pasted);
        if (test.phones.length || test.emails.length) {
          ev.preventDefault();
          importContactText(pasted, true);
        }
      });
    }

    // Save Office / Phone & Email settings button
    $("exas-save-settings")?.addEventListener("click", () => {
      importContactText(contactDraft, true);
    });

    // Delete individual saved phone chip
    info.querySelectorAll("[data-del-phone]").forEach(btn =>
      btn.addEventListener("click", async () => {
        const idx = Number(btn.dataset.delPhone);
        const nextPhones = savedPhonesList();
        nextPhones.splice(idx, 1);
        globalSettings = { ...globalSettings, phones: nextPhones, phone: "" };
        clearContactDone();
        await chrome.storage.local.set({ globalSettings });
        panelHTML();
      })
    );

    // Delete individual saved email chip
    info.querySelectorAll("[data-del-email]").forEach(btn =>
      btn.addEventListener("click", async () => {
        const idx = Number(btn.dataset.delEmail);
        const nextEmails = savedEmailsList();
        nextEmails.splice(idx, 1);
        globalSettings = { ...globalSettings, emails: nextEmails, email: "" };
        clearContactDone();
        await chrome.storage.local.set({ globalSettings });
        panelHTML();
      })
    );

    // Shared bulk paste importer
    const importBulkText = async raw => {
      const defP = panelProvince !== "__ALL__" && panelProvince !== "__UNASSIGNED__" ? panelProvince : "";
      const defT = panelTramite !== "__ALL__" && panelTramite !== "__UNASSIGNED__" ? panelTramite : "";
      const parsed = parseBulkEntries(raw, defP, defT);
      if (!parsed.length) {
        setStatusMessage("No valid Provincia,Tramite,NIE,Name entries found.", "err");
        panelHTML();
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
            nationality: item.nationality || (norm(profiles[existingIdx].nationality) === norm(item.fullName || profiles[existingIdx].fullName) ? "" : profiles[existingIdx].nationality),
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
      if (firstProv) {
        panelProvince = firstProv;
        lastProvince = firstProv;
        userPickedFilter = true;
      }
      if (firstTram) {
        panelTramite = firstTram;
        lastTramite = firstTram;
        userPickedTramite = true;
      }
      active =
        parsed.length === 1
          ? profiles.findIndex(x => upper(x.docNumber).replace(/\s+/g, "") === upper(parsed[0].docNumber).replace(/\s+/g, ""))
          : 0;
      if (active < 0) active = 0;
      profile = profiles[active] || null;
      bulkDraft = "";
      await chrome.storage.local.set({
        profiles,
        activeProfile: active,
        lastProvince,
        lastTramite
      });
      const summary = [...provCounts.entries()].map(([pk, cnt]) => `${pk}: ${cnt}`).join(" · ");
      setStatusMessage(`Auto-saved ${parsed.length} (${added} new${updated ? `, ${updated} updated` : ""}) — ${summary}`, "ok");
      panelHTML();
    };

    const bulkInput = $("exas-bulk-input");
    const bulkPreview = $("exas-bulk-preview");
    const updateBulkPreview = () => {
      if (!bulkInput || !bulkPreview) return;
      bulkDraft = bulkInput.value;
      const defP = panelProvince !== "__ALL__" && panelProvince !== "__UNASSIGNED__" ? panelProvince : "";
      const defT = panelTramite !== "__ALL__" && panelTramite !== "__UNASSIGNED__" ? panelTramite : "";
      const items = parseBulkEntries(bulkDraft, defP, defT);
      if (!bulkDraft.trim()) {
        bulkPreview.textContent = "";
        return;
      }
      if (!items.length) {
        bulkPreview.textContent = "Format: Provincia,Tramite,NIE,Name";
        bulkPreview.className = "exas-bulk-preview err";
        return;
      }
      const counts = new Map();
      items.forEach(it => {
        const key = it.provincias || "UNASSIGNED";
        counts.set(key, (counts.get(key) || 0) + 1);
      });
      const summary = [...counts.entries()].map(([k2, v]) => `${k2}: ${v}`).join(" · ");
      bulkPreview.textContent = `Ready: ${items.length} entries (${summary})`;
      bulkPreview.className = "exas-bulk-preview ok";
    };
    if (bulkInput) {
      bulkInput.addEventListener("input", updateBulkPreview);
      bulkInput.addEventListener("paste", ev => {
        const pasted = ev.clipboardData?.getData("text") || "";
        if (!pasted.trim()) return;
        const defP = panelProvince !== "__ALL__" && panelProvince !== "__UNASSIGNED__" ? panelProvince : "";
        const defT = panelTramite !== "__ALL__" && panelTramite !== "__UNASSIGNED__" ? panelTramite : "";
        if (parseBulkEntries(pasted, defP, defT).length > 0) {
          ev.preventDefault();
          importBulkText(pasted);
        }
      });
      updateBulkPreview();
    }

    $("exas-bulk-save")?.addEventListener("click", () => importBulkText(bulkDraft));

    $("exas-toggle-add")?.addEventListener("click", () => {
      addFormOpen = !addFormOpen;
      panelMsg = "";
      panelHTML();
      if (addFormOpen) $("exas-new-docnum")?.focus();
    });

    ["exas-new-prov", "exas-new-tram", "exas-new-docnum", "exas-new-name", "exas-new-nat"].forEach(id => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", () => {
        const a = el.selectionStart;
        const b = el.selectionEnd;
        const v = upper(el.value);
        if (el.value !== v) {
          el.value = v;
          try { el.setSelectionRange(a, b); } catch (_) {}
        }
      });
    });

    $("exas-save-entry")?.addEventListener("click", async () => {
      const provVal = upper(($("exas-new-prov")?.value || "").trim());
      const tramVal = upper(($("exas-new-tram")?.value || "").trim());
      const docTypeVal = upper($("exas-new-doctype")?.value || "NIE");
      const docNumVal = upper(($("exas-new-docnum")?.value || "").trim()).replace(/\s+/g, "");
      const fullNameVal = upper(($("exas-new-name")?.value || "").trim());
      const birthVal = normalizeYear(($("exas-new-birth")?.value || "").trim());
      const expiryRaw = ($("exas-new-expiry")?.value || "").trim();
      const expiryVal = expiryRaw ? normalizeExpiry(expiryRaw) : "";
      const officeVal = ($("exas-new-office")?.value || "").trim();
      const natVal = upper(($("exas-new-nat")?.value || "").trim());

      if (!provVal) {
        setStatusMessage("Please enter a Provincia.", "err");
        panelHTML();
        return;
      }
      if (!docNumVal && !fullNameVal) {
        setStatusMessage("Enter a Document Number and Full Name.", "err");
        panelHTML();
        return;
      }
      if (docNumVal && !validDocument(docTypeVal, docNumVal)) {
        const hint = docTypeVal === "NIE" ? "X/Y/Z + 7 digits + letter" : docTypeVal === "DNI" ? "8 digits + letter" : "non-NIE/DNI sequence";
        setStatusMessage(`Invalid ${docTypeVal} format (${hint}).`, "err");
        panelHTML();
        return;
      }
      if (($("exas-new-birth")?.value || "").trim() && !birthVal) {
        setStatusMessage("Birth Year must be 4 digits (e.g. 1992).", "err");
        panelHTML();
        return;
      }
      if (expiryRaw && !validExpiry(expiryRaw)) {
        setStatusMessage("Card Expiry must be dd/mm/aaaa (e.g. 15/08/2026).", "err");
        panelHTML();
        return;
      }

      const sibling =
        profiles.find(x => matchesProvince(x, provVal) && (!tramVal || matchesTramite(x, tramVal))) ||
        profiles.find(x => matchesProvince(x, provVal)) ||
        profile ||
        {};

      const newEntry = {
        name: fullNameVal || `${provVal} ${docNumVal}`,
        provincias: provVal,
        offices: officeVal,
        tramites: tramVal || sibling.tramites || "",
        docType: docTypeVal,
        docNumber: docNumVal,
        fullName: fullNameVal,
        nationality: natVal || sibling.nationality || "",
        birthYear: birthVal,
        cardExpiry: expiryVal,
        phone: sibling.phone || "",
        email: sibling.email || ""
      };

      if (fullNameVal && !validHumanName(fullNameVal, newEntry)) {
        setStatusMessage("Full name must be at least 2 letter words (no admin labels or numbers).", "err");
        panelHTML();
        return;
      }

      if (profiles.length === 1 && !profiles[0].docNumber && !profiles[0].fullName && !profiles[0].provincias) {
        profiles = [];
      }
      profiles.push(newEntry);
      active = profiles.length - 1;
      profile = profiles[active];
      panelProvince = provVal;
      lastProvince = provVal;
      userPickedFilter = true;
      if (newEntry.tramites) {
        const firstTram = profileTramites(newEntry)[0] || "";
        if (firstTram) {
          panelTramite = firstTram;
          lastTramite = firstTram;
          userPickedTramite = true;
        }
      }
      addFormOpen = false;
      await chrome.storage.local.set({
        profiles,
        activeProfile: active,
        lastProvince: provVal,
        lastTramite: lastTramite
      });
      applyProfile({ report: true, manual: true });
      if (!panelMsg) setStatusMessage(`Added & selected: ${fullNameVal || docNumVal}`, "ok");
      panelHTML();
    });

    info.querySelectorAll("[data-prov]").forEach(btn =>
      btn.addEventListener("click", async () => {
        clearManualPause();
        const picked = btn.dataset.prov;
        panelProvince = picked;
        userPickedFilter = true;
        panelMsg = "";
        const isSpecial = picked === "__ALL__" || picked === "__UNASSIGNED__";
        if (!isSpecial) {
          const provTrams = tramitesForProvince(picked);
          const autoTram = provTrams.length ? provTrams[0] : "__ALL__";
          panelTramite = autoTram;
          userPickedTramite = autoTram !== "__ALL__";
          await saveLastProvince(picked);
          await saveLastTramite(autoTram);
          if (pageKind() === "province") {
            const selected = selectByContext([picked], ["provincia", "province"]);
            if (selected) {
              setStatusMessage(
                autoTram !== "__ALL__"
                  ? `Provincia: ${selected} · Trámite: ${autoTram}`
                  : `Provincia selected: ${selected}. Now pick a Trámite.`,
                "ok"
              );
            }
          } else if (pageKind() === "procedure" && autoTram !== "__ALL__") {
            const t1 = selectByContext([autoTram], ["tramites oficinas", "tramite oficinas", "procedimiento"]);
            const t2 = selectByContext([autoTram], ["tramites policia", "tramite policia"]);
            const chosen = t1 || t2;
            if (chosen) setStatusMessage(`Trámite selected: ${chosen}`, "ok");
          }
        } else {
          panelTramite = "__ALL__";
          userPickedTramite = false;
          await saveLastTramite("__ALL__");
        }
        panelHTML();
      })
    );

    info.querySelectorAll("[data-tramite]").forEach(btn =>
      btn.addEventListener("click", async () => {
        clearManualPause();
        panelTramite = btn.dataset.tramite;
        userPickedTramite = true;
        panelMsg = "";
        await saveLastTramite(panelTramite);
        if (pageKind() === "procedure" && panelTramite !== "__ALL__" && panelTramite !== "__UNASSIGNED__") {
          const t1 = selectByContext([panelTramite], ["tramites oficinas", "tramite oficinas", "procedimiento"]);
          const t2 = selectByContext([panelTramite], ["tramites policia", "tramite policia"]);
          const chosen = t1 || t2;
          if (chosen) setStatusMessage(`Trámite selected: ${chosen}`, "ok");
        }
        panelHTML();
      })
    );

    info.querySelectorAll("[data-profile]").forEach(rowEl =>
      rowEl.addEventListener("click", async ev => {
        if (ev.target.closest("[data-delete-profile]") || ev.target.closest(".exas-entry-dates")) return;
        const idx = Number(rowEl.dataset.profile);
        active = idx;
        profile = profiles[active];

        const chosenProv =
          panelProvince !== "__ALL__" && panelProvince !== "__UNASSIGNED__"
            ? panelProvince
            : profileProvinces(profile)[0] || "";
        const chosenTram =
          panelTramite !== "__ALL__" && panelTramite !== "__UNASSIGNED__"
            ? panelTramite
            : profileTramites(profile)[0] || "";

        if (chosenProv) lastProvince = chosenProv;
        if (chosenTram) lastTramite = chosenTram;

        await chrome.storage.local.set({
          activeProfile: active,
          lastProvince,
          lastTramite
        });
        applyProfile({ report: true, clearEmptyDates: true, manual: true });
        panelHTML();
      })
    );

    // Inline per-entry Año de nacimiento & Fecha de Caducidad editors
    const saveInlineDates = async (idx, field, rawVal, inputEl) => {
      if (!profiles[idx]) return;
      const clean = String(rawVal || "").trim();
      if (field === "birthYear") {
        const digits = clean.replace(/\D/g, "").slice(0, 4);
        if (inputEl.value !== digits) inputEl.value = digits;
        profiles[idx].birthYear = digits;
        const ok = !!normalizeYear(digits);
        inputEl.classList.toggle("valid", ok);
        inputEl.classList.toggle("invalid", !!digits && !ok);
      } else {
        profiles[idx].cardExpiry = clean;
        const ok = !!clean && validExpiry(clean);
        inputEl.classList.toggle("valid", ok);
        inputEl.classList.toggle("invalid", !!clean && !ok);
      }
      if (idx === active) profile = profiles[idx];
      await chrome.storage.local.set({ profiles });
      if (idx === active && pageKind() === "applicant") {
        applyProfile({ report: false, clearEmptyDates: true, manual: true });
      }
    };

    info.querySelectorAll("[data-edit-birth]").forEach(inp => {
      const idx = Number(inp.dataset.editBirth);
      inp.addEventListener("click", ev => ev.stopPropagation());
      inp.addEventListener("input", () => saveInlineDates(idx, "birthYear", inp.value, inp));
      inp.addEventListener("blur", async () => {
        if (!profiles[idx]) return;
        const normY = normalizeYear(inp.value);
        if (normY) {
          inp.value = normY;
          profiles[idx].birthYear = normY;
          if (idx === active) profile = profiles[idx];
          await chrome.storage.local.set({ profiles });
        }
      });
    });

    info.querySelectorAll("[data-edit-expiry]").forEach(inp => {
      const idx = Number(inp.dataset.editExpiry);
      inp.addEventListener("click", ev => ev.stopPropagation());
      inp.addEventListener("input", () => saveInlineDates(idx, "cardExpiry", inp.value, inp));
      inp.addEventListener("blur", async () => {
        if (!profiles[idx]) return;
        const raw = inp.value.trim();
        if (raw && validExpiry(raw)) {
          const normE = normalizeExpiry(raw);
          inp.value = normE;
          profiles[idx].cardExpiry = normE;
          inp.classList.add("valid");
          inp.classList.remove("invalid");
          if (idx === active) profile = profiles[idx];
          await chrome.storage.local.set({ profiles });
          if (idx === active && pageKind() === "applicant") {
            applyProfile({ report: false, clearEmptyDates: true, manual: true });
          }
        }
      });
    });

    info.querySelectorAll("[data-edit-office]").forEach(inp => {
      const idx = Number(inp.dataset.editOffice);
      inp.addEventListener("click", ev => ev.stopPropagation());
      inp.addEventListener("input", async () => {
        if (!profiles[idx]) return;
        profiles[idx].offices = inp.value.trim();
        if (idx === active) profile = profiles[idx];
        await chrome.storage.local.set({ profiles });
      });
    });

    info.querySelectorAll("[data-delete-profile]").forEach(btn =>
      btn.addEventListener("click", async ev => {
        ev.stopPropagation();
        const idx = Number(btn.dataset.deleteProfile);
        if (profiles.length <= 1) {
          profiles = [{ name: "Profile 1", provincias: "", offices: "", tramites: "", docType: "NIE", docNumber: "", fullName: "", nationality: "", phone: "", email: "" }];
          active = 0;
        } else {
          profiles.splice(idx, 1);
          active = Math.max(0, Math.min(active, profiles.length - 1));
        }
        profile = profiles[active];
        setStatusMessage("Entry deleted.", "ok");
        await chrome.storage.local.set({ profiles, activeProfile: active });
        panelHTML();
      })
    );
  }

  function updateButtonVisibility() {
    const btn = $("exas-v5-btn");
    const panel = $("exas-v5-panel");
    const show = ["province", "applicant"].includes(pageKind());
    if (btn) {
      btn.hidden = !show;
      btn.style.setProperty("display", show ? "inline-flex" : "none", "important");
    }
    if (panel && !show) panel.hidden = true;
  }

  function addUI() {
    if (!$("exas-v5-btn") && document.body) {
      const st = document.createElement("style");
      st.textContent = `
#exas-v5-btn{position:fixed!important;right:12px;bottom:86px;z-index:2147483647!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:7px!important;border:1.5px solid rgba(251,191,36,.75)!important;border-radius:24px!important;padding:11px 21px!important;min-width:0!important;width:auto!important;background:linear-gradient(135deg,#0f172a 0%,#1d4ed8 55%,#0d9488 100%)!important;color:#fff!important;font:800 14.5px system-ui,-apple-system,sans-serif!important;letter-spacing:.4px!important;box-shadow:0 8px 22px rgba(15,23,42,.38),0 0 0 2px rgba(13,148,136,.18)!important;cursor:grab!important;touch-action:none!important;user-select:none!important;-webkit-user-select:none!important;transition:transform .12s ease,box-shadow .18s ease!important}
#exas-v5-btn[hidden]{display:none!important}
#exas-v5-btn::before{content:""!important;display:inline-block!important;width:8px!important;height:8px!important;border-radius:50%!important;background:#fbbf24!important;box-shadow:0 0 8px #fbbf24!important;flex:0 0 8px!important}
#exas-v5-btn:hover{box-shadow:0 10px 26px rgba(29,78,216,.44),0 0 0 3px rgba(251,191,36,.3)!important}
#exas-v5-btn:active{cursor:grabbing!important;transform:scale(.96)!important}
#exas-v5-panel{position:fixed!important;right:8px!important;bottom:140px!important;width:min(372px,calc(100vw - 16px))!important;max-height:calc(100vh - 156px)!important;display:flex!important;flex-direction:column!important;overflow:hidden!important;background:linear-gradient(180deg,#f8fafc 0%,#f1f5f9 100%)!important;color:#0f172a!important;border:1px solid #94a3b8!important;border-radius:16px!important;box-shadow:0 14px 40px rgba(15,23,42,.34),0 2px 8px rgba(15,23,42,.12)!important;z-index:2147483647!important;padding:0!important;font:13px system-ui,-apple-system,sans-serif!important}
#exas-v5-panel[hidden]{display:none!important}
#exas-v5-panel *{box-sizing:border-box!important}
#exas-v5-panel h3{flex:0 0 auto!important;margin:0!important;padding:12px 14px!important;color:#fff!important;font:800 15px system-ui,-apple-system,sans-serif!important;letter-spacing:.25px!important;border-bottom:3px solid #f59e0b!important;background:linear-gradient(135deg,#0f172a 0%,#1d4ed8 58%,#0d9488 100%)!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important}
#exas-v5-panel h3::after{content:"AUTO"!important;font:800 9.5px system-ui!important;letter-spacing:.8px!important;padding:2px 7px!important;border-radius:999px!important;background:rgba(251,191,36,.22)!important;border:1px solid rgba(251,191,36,.65)!important;color:#fde68a!important}
#exas-v5-panel #exas-info{flex:1 1 auto!important;min-height:0!important;overflow-y:auto!important;padding:10px 12px 12px!important;-webkit-overflow-scrolling:touch!important}
#exas-v5-panel .exas-row{padding:6px 2px!important;border-bottom:1px solid #e2e8f0!important}
#exas-v5-panel small{display:block!important;color:#64748b!important;font-size:11px!important}
#exas-v5-panel b{overflow-wrap:anywhere!important}
#exas-v5-panel .exas-row b{display:block!important;color:#0f172a!important}
#exas-v5-panel .exas-profile-head{padding:8px 10px!important;background:linear-gradient(135deg,#eff6ff 0%,#ecfeff 100%)!important;border:1px solid #bfdbfe!important;border-left:4px solid #0d9488!important;border-radius:10px!important;margin-bottom:9px!important;font-size:12px!important;color:#0f172a!important;line-height:1.45!important;box-shadow:0 1px 4px rgba(15,23,42,.05)!important}
#exas-v5-panel .exas-pill{display:inline-block!important;margin-left:4px!important;padding:1px 7px!important;border-radius:999px!important;background:linear-gradient(135deg,#1d4ed8,#0d9488)!important;color:#fff!important;font-size:10.5px!important;font-weight:700!important}
#exas-v5-panel .exas-tool-row{display:flex!important;gap:6px!important;margin:7px 0 9px!important}
#exas-v5-panel .exas-tool-btn{flex:1!important;border:1px solid #0284c7!important;background:linear-gradient(135deg,#f0f9ff 0%,#e0f2fe 100%)!important;color:#0369a1!important;border-radius:9px!important;padding:7px 8px!important;font:700 11.5px system-ui!important;cursor:pointer!important;transition:filter .15s ease,transform .1s ease!important}
#exas-v5-panel .exas-tool-btn:hover{filter:brightness(.97)!important}
#exas-v5-panel .exas-tool-btn:active{transform:scale(.98)!important}
#exas-v5-panel .exas-tool-btn.bulk{background:linear-gradient(135deg,#0f172a 0%,#3730a3 100%)!important;border-color:#3730a3!important;color:#fff!important}
#exas-v5-panel .exas-tool-btn.active{background:linear-gradient(135deg,#f59e0b 0%,#d97706 100%)!important;border-color:#d97706!important;color:#0f172a!important}
#exas-v5-panel .exas-field-block{margin:10px 0!important}
#exas-v5-panel .exas-label{display:block!important;font-size:11px!important;font-weight:750!important;color:#1e293b!important;margin:6px 0 3px!important}
#exas-v5-panel .exas-label code{background:#e0e7ff!important;color:#3730a3!important;padding:1px 5px!important;border-radius:4px!important;font-size:10px!important;font-weight:700!important}
#exas-v5-panel .exas-check-label{display:flex!important;align-items:center!important;gap:6px!important;font-size:11px!important;font-weight:600!important;color:#334155!important;margin:6px 0 3px!important;cursor:pointer!important}
#exas-v5-panel .exas-check-label input{width:14px!important;height:14px!important;margin:0!important;accent-color:#0d9488!important}
#exas-v5-panel .exas-saved-counts{font-size:11px!important;font-weight:700!important;color:#0f766e!important;margin:5px 0 3px!important}
#exas-v5-panel .exas-chip-list{display:flex!important;flex-wrap:wrap!important;gap:5px!important;margin:5px 0!important;max-height:84px!important;overflow:auto!important}
#exas-v5-panel .exas-chip{display:inline-flex!important;align-items:center!important;gap:4px!important;padding:3px 7px!important;border-radius:7px!important;background:linear-gradient(135deg,#e0f2fe,#dbeafe)!important;border:1px solid #93c5fd!important;color:#1e3a8a!important;font:700 10.5px ui-monospace,Consolas,monospace!important}
#exas-v5-panel .exas-chip.email{background:linear-gradient(135deg,#d1fae5,#ccfbf1)!important;border-color:#6ee7b7!important;color:#065f46!important}
#exas-v5-panel .exas-chip-del{border:0!important;background:transparent!important;color:#be123c!important;font:800 12px system-ui!important;padding:0 1px!important;margin:0!important;cursor:pointer!important;line-height:1!important}
#exas-v5-panel .exas-select,#exas-v5-panel .exas-input,#exas-v5-panel .exas-textarea{display:block!important;width:100%!important;padding:7px 9px!important;border:1px solid #cbd5e1!important;border-radius:8px!important;background:#fff!important;color:#0f172a!important;font:12px system-ui!important;margin:2px 0 0!important;outline:none!important;transition:border-color .15s ease,box-shadow .15s ease!important}
#exas-v5-panel .exas-select:focus,#exas-v5-panel .exas-input:focus,#exas-v5-panel .exas-textarea:focus{border-color:#2563eb!important;box-shadow:0 0 0 3px rgba(37,99,235,.16)!important}
#exas-v5-panel .exas-quick-save{background:linear-gradient(135deg,#ecfeff 0%,#eef2ff 100%)!important;border:1px solid #7dd3fc!important;border-top:3px solid #0284c7!important;border-radius:11px!important;padding:9px!important;margin:6px 0 9px!important;box-shadow:0 2px 8px rgba(2,132,199,.08)!important}
#exas-v5-panel .exas-settings-box{background:linear-gradient(135deg,#fffbeb 0%,#f8fafc 100%)!important;border:1px solid #fcd34d!important;border-top:3px solid #f59e0b!important;border-radius:11px!important;padding:9px!important;margin:6px 0 9px!important;box-shadow:0 2px 8px rgba(245,158,11,.08)!important}
#exas-v5-panel .exas-textarea{min-height:80px!important;resize:vertical!important;font-family:ui-monospace,Consolas,monospace!important;font-size:11px!important}
#exas-v5-panel .exas-quick-ta{min-height:52px!important;max-height:110px!important}
#exas-v5-panel .exas-bulk-preview{font-size:11px!important;font-weight:700!important;margin-top:5px!important;min-height:12px!important}
#exas-v5-panel .exas-bulk-preview.ok{color:#047857!important}
#exas-v5-panel .exas-bulk-preview.err{color:#be123c!important}
#exas-v5-panel .exas-btn-grid{display:flex!important;flex-wrap:wrap!important;gap:6px!important;margin-top:4px!important}
#exas-v5-panel .exas-prov-btn{display:inline-flex!important;align-items:center!important;gap:5px!important;padding:6px 10px!important;border:1px solid #a5b4fc!important;border-radius:9px!important;background:linear-gradient(180deg,#ffffff 0%,#eef2ff 100%)!important;color:#1e3a8a!important;font:700 11px system-ui!important;cursor:pointer!important;transition:all .14s ease!important}
#exas-v5-panel .exas-prov-btn:hover{background:#e0e7ff!important;border-color:#4f46e5!important;transform:translateY(-1px)!important}
#exas-v5-panel .exas-prov-btn.active{background:linear-gradient(135deg,#0f172a 0%,#3730a3 60%,#0d9488 100%)!important;border-color:#3730a3!important;color:#fff!important;box-shadow:0 3px 10px rgba(55,48,163,.28)!important}
#exas-v5-panel .exas-prov-btn span{padding:1px 6px!important;border-radius:10px!important;background:rgba(55,48,163,.12)!important;color:#312e81!important;font-size:10px!important;font-weight:800!important}
#exas-v5-panel .exas-prov-btn.active span{background:#fbbf24!important;color:#0f172a!important}
#exas-v5-panel .exas-tram-list{display:flex!important;flex-direction:column!important;gap:5px!important;margin-top:4px!important}
#exas-v5-panel .exas-tram-btn{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;width:100%!important;text-align:left!important;padding:8px 10px!important;border:1px solid #cbd5e1!important;border-left:3.5px solid #0d9488!important;border-radius:9px!important;background:#fff!important;color:#0f172a!important;font:700 11.5px system-ui!important;cursor:pointer!important;transition:all .14s ease!important}
#exas-v5-panel .exas-tram-btn:hover{background:#f0fdfa!important;border-color:#2dd4bf!important}
#exas-v5-panel .exas-tram-btn.active{background:linear-gradient(135deg,#0284c7 0%,#0d9488 100%)!important;border-color:#0d9488!important;border-left-color:#fbbf24!important;color:#fff!important;box-shadow:0 3px 10px rgba(13,148,136,.28)!important}
#exas-v5-panel .exas-tram-btn span{flex:0 0 auto!important;padding:1px 6px!important;border-radius:10px!important;background:#ccfbf1!important;color:#0f766e!important;font-size:10px!important;font-weight:800!important}
#exas-v5-panel .exas-tram-btn.active span{background:#fbbf24!important;color:#0f172a!important}
#exas-v5-panel .exas-section-row{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;margin:11px 0 3px!important}
#exas-v5-panel .exas-section{font-weight:800!important;color:#1e3a8a!important;font-size:12px!important;margin:0!important;letter-spacing:.15px!important}
#exas-v5-panel .exas-filter-crumb{font-size:10.5px!important;font-weight:600!important;color:#0f766e!important;margin-bottom:6px!important;overflow-wrap:anywhere!important}
#exas-v5-panel .exas-add-box{background:linear-gradient(135deg,#f0fdf4 0%,#eff6ff 100%)!important;border:1px solid #86efac!important;border-top:3px solid #059669!important;border-radius:11px!important;padding:9px!important;margin:6px 0 10px!important}
#exas-v5-panel .exas-add-title{font-weight:800!important;color:#065f46!important;font-size:12px!important;margin-bottom:4px!important}
#exas-v5-panel .exas-add-grid{display:grid!important;grid-template-columns:110px 1fr!important;gap:7px!important}
#exas-v5-panel .exas-save-entry{margin-top:8px!important;width:100%!important;padding:8px 10px!important;border:0!important;border-radius:8px!important;background:linear-gradient(135deg,#059669 0%,#0d9488 100%)!important;color:#fff!important;font:800 12px system-ui!important;cursor:pointer!important;box-shadow:0 2px 8px rgba(5,150,105,.25)!important}
#exas-v5-panel .exas-save-entry:hover{filter:brightness(1.04)!important}
#exas-v5-panel .exas-msg{padding:8px 10px!important;border-radius:8px!important;font-size:11.5px!important;margin:6px 0!important;font-weight:700!important}
#exas-v5-panel .exas-msg.ok{background:linear-gradient(135deg,#ecfdf5,#d1fae5)!important;color:#065f46!important;border:1px solid #6ee7b7!important}
#exas-v5-panel .exas-msg.err{background:linear-gradient(135deg,#fff1f2,#ffe4e6)!important;color:#9f1239!important;border:1px solid #fda4af!important}
#exas-v5-panel .exas-entry-row{display:flex!important;align-items:center!important;gap:8px!important;margin:6px 0!important;padding:9px 10px!important;border:1px solid #cbd5e1!important;border-left:3.5px solid #94a3b8!important;border-radius:10px!important;background:#fff!important;cursor:pointer!important;box-shadow:0 1px 3px rgba(15,23,42,.04)!important;transition:all .14s ease!important}
#exas-v5-panel .exas-entry-row:hover{background:#f0f9ff!important;border-color:#7dd3fc!important;border-left-color:#2563eb!important}
#exas-v5-panel .exas-entry-row.active{background:linear-gradient(135deg,#eff6ff 0%,#ecfdf5 100%)!important;border-color:#0284c7!important;border-left-color:#0d9488!important;box-shadow:0 3px 10px rgba(2,132,199,.16)!important}
#exas-v5-panel .exas-entry-radio{width:16px!important;height:16px!important;margin:0!important;flex:0 0 16px!important;accent-color:#0d9488!important;pointer-events:none!important}
#exas-v5-panel .exas-entry-body{flex:1!important;min-width:0!important}
#exas-v5-panel .exas-entry-name{font-weight:800!important;font-size:12.5px!important;color:#0f172a!important;display:block!important;overflow-wrap:anywhere!important;margin-bottom:2px!important}
#exas-v5-panel .exas-entry-doc{display:block!important;font-size:12px!important;font-weight:700!important;color:#1d4ed8!important}
#exas-v5-panel .exas-entry-doc.bad{color:#be123c!important}
#exas-v5-panel .exas-entry-warn{display:block!important;font-size:11px!important;color:#be123c!important;margin-top:2px!important}
#exas-v5-panel .exas-entry-meta{display:block!important;font-size:11px!important;color:#475569!important;margin-top:2px!important}
#exas-v5-panel .exas-entry-dates{display:grid!important;grid-template-columns:78px 1fr!important;gap:6px!important;margin-top:6px!important;padding-top:6px!important;border-top:1px dashed #cbd5e1!important}
#exas-v5-panel .exas-inline-field{display:flex!important;flex-direction:column!important;gap:2px!important;margin:0!important}
#exas-v5-panel .exas-inline-field.full{grid-column:1 / -1!important}
#exas-v5-panel .exas-inline-field span{font-size:9.5px!important;font-weight:800!important;letter-spacing:.3px!important;text-transform:uppercase!important;color:#0f766e!important}
#exas-v5-panel .exas-inline-input{display:block!important;width:100%!important;padding:4px 6px!important;border:1px solid #cbd5e1!important;border-radius:6px!important;background:#fff!important;color:#0f172a!important;font:700 11px ui-monospace,Consolas,monospace!important;outline:none!important}
#exas-v5-panel .exas-inline-input:focus{border-color:#2563eb!important;box-shadow:0 0 0 2px rgba(37,99,235,.18)!important}
#exas-v5-panel .exas-inline-input.valid{border-color:#10b981!important;background:#f0fdf4!important;color:#065f46!important}
#exas-v5-panel .exas-inline-input.invalid{border-color:#f43f5e!important;background:#fff1f2!important;color:#9f1239!important}
#exas-v5-panel .exas-del-btn{width:27px!important;min-width:27px!important;max-width:27px!important;height:27px!important;padding:0!important;line-height:1!important;flex:0 0 27px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;border:1px solid #fecdd3!important;border-radius:7px!important;background:#fff1f2!important;color:#be123c!important;font:800 12px/1 system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-del-btn:hover{background:#ffe4e6!important}
#exas-v5-panel .exas-empty{padding:11px!important;background:#fff!important;border:1px dashed #94a3b8!important;border-radius:10px!important;font-size:12px!important;color:#475569!important;line-height:1.45!important}
#exas-v5-panel .exas-empty-sm{font-size:11px!important;color:#64748b!important;padding:4px 2px!important}
#exas-v5-panel .exas-actions-bar{flex:0 0 auto!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;margin:0!important;padding:10px 12px!important;background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%)!important;border-top:2px solid #0d9488!important}
#exas-v5-panel .exas-action{flex:1!important;padding:9px 12px!important;border:0!important;border-radius:9px!important;background:linear-gradient(135deg,#2563eb 0%,#0d9488 100%)!important;color:#fff!important;font:800 12.5px system-ui!important;letter-spacing:.2px!important;cursor:pointer!important;box-shadow:0 3px 10px rgba(37,99,235,.32)!important}
#exas-v5-panel .exas-action:hover{filter:brightness(1.06)!important}
#exas-v5-panel .exas-close-x{flex:0 0 38px!important;width:38px!important;height:38px!important;padding:0!important;margin:0!important;border:2px solid rgba(255,255,255,.35)!important;border-radius:50%!important;background:linear-gradient(135deg,#ef4444 0%,#be123c 100%)!important;color:#fff!important;font:900 22px/1 system-ui!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important;box-shadow:0 3px 12px rgba(225,29,72,.45)!important}
#exas-v5-panel .exas-close-x:hover{filter:brightness(1.08)!important}`;
      document.documentElement.append(st);

      const btn = document.createElement("button");
      btn.id = "exas-v5-btn";
      btn.type = "button";
      btn.textContent = "Tayyab";

      const panel = document.createElement("section");
      panel.id = "exas-v5-panel";
      panel.hidden = true;
      panel.innerHTML =
        '<h3>Tayyab · Cita Previa</h3><div id="exas-info"></div><div class="exas-actions-bar"><button class="exas-action" id="exas-refresh" type="button">Detect / Refresh</button><button class="exas-close-x" id="exas-close" type="button" aria-label="Close panel" title="Close">×</button></div>';

      document.body.append(btn, panel);

      // Restore saved draggable button position
      const applyBtnPos = pos => {
        if (!pos || typeof pos.left !== "number" || typeof pos.top !== "number") return;
        const maxX = Math.max(4, window.innerWidth - (btn.offsetWidth || 88) - 4);
        const maxY = Math.max(4, window.innerHeight - (btn.offsetHeight || 42) - 4);
        const x = Math.min(Math.max(4, pos.left), maxX);
        const y = Math.min(Math.max(4, pos.top), maxY);
        btn.style.left = `${x}px`;
        btn.style.top = `${y}px`;
        btn.style.right = "auto";
        btn.style.bottom = "auto";
      };

      chrome.storage.local.get({ tayyabBtnPos: null }, d => {
        if (d.tayyabBtnPos) applyBtnPos(d.tayyabBtnPos);
      });

      window.addEventListener("resize", () => {
        if (btn.style.left && btn.style.top) {
          applyBtnPos({ left: parseFloat(btn.style.left), top: parseFloat(btn.style.top) });
        }
      });

      // Draggable (Pointer Events cover touch + mouse cleanly) with click-vs-drag detection
      let dragging = false;
      let moved = false;
      let startX = 0;
      let startY = 0;
      let originLeft = 0;
      let originTop = 0;
      let activePointerId = null;

      btn.addEventListener("pointerdown", ev => {
        if (ev.button && ev.button !== 0) return;
        dragging = true;
        moved = false;
        activePointerId = ev.pointerId;
        const rect = btn.getBoundingClientRect();
        originLeft = rect.left;
        originTop = rect.top;
        startX = ev.clientX;
        startY = ev.clientY;
        try { btn.setPointerCapture(ev.pointerId); } catch (_) {}
      });

      btn.addEventListener("pointermove", ev => {
        if (!dragging || ev.pointerId !== activePointerId) return;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true;
        applyBtnPos({ left: originLeft + dx, top: originTop + dy });
      });

      const endDrag = async ev => {
        if (!dragging || ev.pointerId !== activePointerId) return;
        dragging = false;
        try { btn.releasePointerCapture(ev.pointerId); } catch (_) {}
        activePointerId = null;
        if (moved) {
          const rect = btn.getBoundingClientRect();
          try {
            await chrome.storage.local.set({ tayyabBtnPos: { left: rect.left, top: rect.top } });
          } catch (_) {}
        }
      };

      btn.addEventListener("pointerup", endDrag);
      btn.addEventListener("pointercancel", endDrag);

      btn.addEventListener("click", ev => {
        if (moved) {
          ev.preventDefault();
          ev.stopPropagation();
          moved = false;
          return;
        }
        panel.hidden = !panel.hidden;
        if (!panel.hidden) {
          const pageProv = current(["provincia", "province"]);
          if (pageProv && !userPickedFilter) panelProvince = upper(pageProv);
          panelHTML();
        }
      });
      $("exas-close").addEventListener("click", () => (panel.hidden = true));
      $("exas-refresh").addEventListener("click", () => {
        panelMsg = "";
        officeSiguienteClicked = false;
        clearManualPause();
        applyProfile({ report: true, forceContact: true, manual: true });
        panelHTML();
      });
    }
    updateButtonVisibility();
  }

  function isEditingPanel() {
    const ae = document.activeElement;
    if (!ae) return false;
    if (ae.classList && ae.classList.contains("exas-inline-input")) return true;
    return ["exas-bulk-input", "exas-set-offices", "exas-set-country", "exas-set-contact", "exas-new-birth", "exas-new-expiry", "exas-new-office"].includes(ae.id);
  }

  async function load() {
    if (busy) return;
    busy = true;
    try {
      const d = await chrome.storage.local.get({
        profiles: [],
        activeProfile: 0,
        prefs: null,
        lastProvince: "",
        lastTramite: "",
        globalSettings: { offices: "cualquier", officesInitialized: false, defaultCountry: "ANGOLA", phones: [], emails: [], phone: "", email: "", autoNextOffice: true }
      });
      profiles = Array.isArray(d.profiles) ? d.profiles : [];
      if (!profiles.length && d.prefs) profiles = [{ ...d.prefs, name: "Profile 1" }];
      active = Math.min(d.activeProfile || 0, Math.max(0, profiles.length - 1));
      profile = profiles[active] || d.prefs || null;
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
      const resolvedMainOffice =
        typeof rawGs.offices === "string"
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
        lastProvince = upper(d.lastProvince);
        if (!panelProvince) panelProvince = lastProvince;
      }
      if (typeof d.lastTramite === "string") {
        lastTramite = upper(d.lastTramite);
        if (lastTramite && !userPickedTramite) panelTramite = lastTramite;
      }
      addUI();
      const kLoad = pageKind();
      lastObservedPageKind = kLoad;
      if (autoFillEnabled && manualPausedPage !== kLoad) applyProfile({ report: false });
      const panel = $("exas-v5-panel");
      if (panel && !panel.hidden && !addFormOpen && !isEditingPanel()) panelHTML();
    } finally {
      busy = false;
    }
  }

  // Respect ANY manual user change on the website: immediately pause autofill, phone timers,
  // and office auto-click for the current page so the user can edit freely without interference.
  document.addEventListener("change", ev => {
    const e = ev.target;
    if (!(e instanceof Element) || e.closest("#exas-v5-panel")) return;
    if (ev.isTrusted && (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement)) {
      pausePageForUser(pageKind());
    }
    if (!(e instanceof HTMLSelectElement)) return;
    const ctx = context(e);
    const text = e.value ? e.selectedOptions?.[0]?.textContent?.trim() || "" : "";
    if (!text) return;

    if (/provincia|province/.test(ctx)) {
      userPickedFilter = false;
      userPickedTramite = false;
      panelProvince = upper(text);
      panelTramite = "__ALL__";
      const panel = $("exas-v5-panel");
      if (panel && !panel.hidden && !addFormOpen && !isEditingPanel()) panelHTML();
    } else if (/tramites policia|tramite oficinas|tramite|procedimiento/.test(ctx)) {
      userPickedTramite = true;
      panelTramite = upper(text);
    }
  }, true);

  // When user clicks Siguiente / submits on the contact page, immediately stop any pending
  // phone remove/retype timers and lock sessionStorage so it never re-runs after reload/error.
  function lockContactOnUserAdvance() {
    if (pageKind() !== "contact") return;
    clearPhoneTimers();
    const cur = readContactState();
    writeContactState({
      ...cur,
      emailDone: true,
      phoneDone: true,
      userSubmitted: true
    });
    contactProcessedKey = `${location.pathname}|locked`;
  }

  // On mobile (Kiwi Browser / Chrome), pause the instant user taps a select/radio/checkbox on
  // province, procedure (Trámite), or office pages so the dropdown never snaps back to 'cualquier'.
  document.addEventListener("pointerdown", ev => {
    if (!ev.isTrusted) return;
    const t = ev.target;
    if (!(t instanceof Element) || t.closest("#exas-v5-panel")) return;
    const kNow = pageKind();
    if (kNow !== "province" && kNow !== "procedure" && kNow !== "office") return;
    const formCtrl = t.closest('select, input[type="radio"], input[type="checkbox"]');
    const labelCtrl = t.closest("label");
    const labelTarget = labelCtrl
      ? (labelCtrl.htmlFor ? document.getElementById(labelCtrl.htmlFor) : labelCtrl.querySelector('select, input[type="radio"], input[type="checkbox"]'))
      : null;
    if (formCtrl || labelTarget) {
      pausePageForUser(kNow);
    }
  }, true);

  document.addEventListener("click", ev => {
    const t = ev.target;
    if (!(t instanceof Element)) return;
    if (t.closest("#exas-v5-panel")) return;
    if (ev.isTrusted) {
      const kNow = pageKind();
      if (kNow === "province" || kNow === "procedure" || kNow === "office") {
        const formCtrl = t.closest('input[type="radio"], input[type="checkbox"], select');
        const labelCtrl = t.closest("label");
        const labelTarget = labelCtrl
          ? (labelCtrl.htmlFor ? document.getElementById(labelCtrl.htmlFor) : labelCtrl.querySelector('input[type="radio"], input[type="checkbox"], select'))
          : null;
        if (formCtrl || labelTarget) {
          pausePageForUser(kNow);
        }
      }
    }
    const btn = t.closest('button, input[type="submit"], input[type="button"], a');
    if (!btn) return;
    const label = norm(`${btn.textContent || ""} ${btn.getAttribute("value") || ""} ${btn.id || ""} ${btn.name || ""}`);
    if (/siguiente|continuar|enviar|aceptar|solicitar cita/.test(label)) {
      lockContactOnUserAdvance();
    }
  }, true);

  document.addEventListener("submit", ev => {
    const t = ev.target;
    if (t instanceof Element && t.closest("#exas-v5-panel")) return;
    lockContactOnUserAdvance();
  }, true);

  // If user actively types on province/procedure/office, pause auto-override there;
  // on contact page only cancel active remove/retype timer so user's typed phone isn't erased.
  document.addEventListener("keydown", ev => {
    if (!ev.isTrusted) return;
    const e = ev.target;
    if (!(e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement)) return;
    if (e.closest("#exas-v5-panel")) return;
    if (e.disabled || e.readOnly || e.type === "hidden" || e.type === "button" || e.type === "submit") return;
    if (["Tab", "Shift", "Control", "Alt", "Meta", "Escape", "CapsLock", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(ev.key)) return;
    const kNow = pageKind();
    if (kNow === "province" || kNow === "procedure" || kNow === "office" || kNow === "contact") {
      pausePageForUser(kNow);
    }
  }, true);

  document.addEventListener("input", ev => {
    if (!ev.isTrusted) return;
    const e = ev.target;
    if (!(e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement) && !(e instanceof HTMLElement && e.isContentEditable)) return;
    if (e.closest("#exas-v5-panel")) return;
    if (e instanceof HTMLInputElement && (e.disabled || e.readOnly || e.type === "hidden" || e.type === "button" || e.type === "submit")) return;
    const kNow = pageKind();
    if (kNow === "province" || kNow === "procedure" || kNow === "office" || kNow === "contact") {
      pausePageForUser(kNow);
    }
  }, true);

  let timer;
  function start() {
    addUI();
    load();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }

  const mo = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      addUI();
      updateButtonVisibility();
      const kNow = pageKind();
      if (kNow !== lastObservedPageKind) {
        manualPausedPage = "";
        lastObservedPageKind = kNow;
      }
      if (kNow !== "office" && kNow !== "procedure") {
        officeSiguienteClicked = false;
        clearOfficeNextTimer();
      }
      if (autoFillEnabled && manualPausedPage !== kNow && !$("exas-v5-panel")?.contains(document.activeElement)) {
        applyProfile({ report: false });
      }
      const panel = $("exas-v5-panel");
      if (panel && !panel.hidden && !addFormOpen && !isEditingPanel()) panelHTML();
    }, 350);
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (
      area === "local" &&
      (changes.profiles || changes.activeProfile || changes.prefs || changes.lastProvince || changes.lastTramite || changes.globalSettings)
    ) {
      load();
    }
  });
})();