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

  function splitTrailingProvince(rawLeft) {
    const trimmed = String(rawLeft || "").trim();
    if (!trimmed) return { prevName: "", prov: "" };
    const lowLeft = normCompact(trimmed);
    for (const p of SPAIN_PROVINCES) {
      const lp = normCompact(p);
      if (lowLeft.length > lp.length && lowLeft.endsWith(lp)) {
        const cutIdx = trimmed.length - p.length;
        const prevPart = trimmed.slice(0, cutIdx).trim();
        const provPart = trimmed.slice(cutIdx).trim();
        const beforeChar = trimmed[cutIdx - 1] || "";
        const firstProvChar = provPart[0] || "";
        const isBoundary =
          /\s/.test(beforeChar) ||
          (/[a-zñáéíóúü]/.test(beforeChar) && /[A-ZÁÉÍÓÚÑ]/.test(firstProvChar)) ||
          (/[A-ZÁÉÍÓÚÑ]/.test(beforeChar) && /[A-ZÁÉÍÓÚÑ]/.test(firstProvChar) && /[a-záéíóúñ]/.test(provPart[1] || "")) ||
          prevPart.length >= 4;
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

  function parseBulkEntries(rawText, defaultProv = "", defaultTram = "") {
    let text = String(rawText || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
    if (!text) return [];
    text = text.replace(/\t+/g, ",");
    if (!text.includes(",") && text.includes(";")) text = text.replace(/;/g, ",");
    text = text.replace(
      /^\s*provincia\s*,\s*tr[aá]mite\s*,\s*(?:nie|dni|doc(?:ument)?|document\s*number|pasaporte)\s*,\s*(?:full\s*)?(?:name|nombre)(?:\s*,\s*(?:nationality|nacionalidad|pa[ií]s))?\s*/i,
      ""
    );

    const docRe = /,\s*([XYZxyz]\d{7}[A-Za-z]|\d{8}[A-Za-z])\s*,/g;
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
        let prevNat = "";
        let thisProv = "";
        let thisTram = "";

        if (i === 0) {
          const parts = between.split(",").map(s => s.trim()).filter(Boolean);
          if (parts.length >= 2) {
            thisProv = upper(parts[parts.length - 2]);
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
          prevNat = prevParts[1] || "";
          const nextParts = nextPrefix.split(",").map(s => s.trim()).filter(Boolean);
          if (nextParts.length >= 2) {
            thisProv = upper(nextParts[nextParts.length - 2]);
            thisTram = upper(nextParts[nextParts.length - 1]);
          } else if (nextParts.length === 1) {
            thisTram = upper(nextParts[0]);
          }
        } else {
          const parts = between.split(",").map(s => s.trim()).filter(Boolean);
          if (parts.length >= 3) {
            prevName = parts[0];
            thisProv = upper(parts[parts.length - 2]);
            thisTram = upper(parts[parts.length - 1]);
          } else if (parts.length === 2) {
            thisTram = upper(parts[1]);
            const split = splitTrailingProvince(parts[0]);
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
          if (prevNat) prev.nationality = upper(prevNat.trim());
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
        if (tailParts[1]) lastRec.nationality = upper(tailParts[1]);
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
      const natVal = upper(parts[4] || "");
      if (!docVal && !nameVal) continue;
      if (pVal) lastP = pVal;
      if (tVal) lastT = tVal;
      parsed.push({
        name: nameVal || `${pVal} ${docVal}`,
        provincias: pVal,
        offices: "",
        tramites: tVal,
        docType: detectDocType(docVal),
        docNumber: docVal,
        fullName: nameVal,
        nationality: natVal,
        phone: "",
        email: ""
      });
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
    offices: "",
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

  // One-shot guards so actions never repeat endlessly on MutationObserver ticks
  let officeSiguienteClicked = false;
  let contactProcessedKey = "";
  let phoneCycleTimers = [];

  function clearPhoneTimers() {
    phoneCycleTimers.forEach(id => clearTimeout(id));
    phoneCycleTimers = [];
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

  function clickSiguienteOnce() {
    if (officeSiguienteClicked) return false;
    const btns = [...document.querySelectorAll('button, input[type="submit"], input[type="button"], a')]
      .filter(e => visible(e) && !e.disabled && !e.closest("#exas-v5-panel"));
    const nextBtn = btns.find(e => {
      const txt = norm(e.value || e.textContent || e.getAttribute("aria-label") || "");
      return txt === "siguiente" || txt.includes("siguiente");
    });
    if (nextBtn) {
      officeSiguienteClicked = true;
      setTimeout(() => {
        try {
          nextBtn.click();
        } catch (_) {}
      }, 150);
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
    const nonName = textInputs.filter(e => !context(e).includes("nombre y apellidos"));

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
    const raw = (profile?.offices || "").trim() || (globalSettings.offices || "").trim();
    return lines(raw);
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

    // Step 1: immediately paste full phone number
    phoneInput.focus();
    phoneInput.value = fullNumber;
    fire(phoneInput, ["keyup"]);

    if (fullNumber.length <= 3) return;
    const prefix = fullNumber.slice(0, -3);
    const last3 = fullNumber.slice(-3);

    // Step 2: after 300ms remove last 3 digits
    const t1 = setTimeout(() => {
      if (!document.contains(phoneInput)) return;
      phoneInput.focus();
      phoneInput.value = prefix;
      fire(phoneInput, ["keyup"]);

      // Step 3: after another 300ms type the same last 3 digits back
      const t2 = setTimeout(() => {
        if (!document.contains(phoneInput)) return;
        phoneInput.focus();
        phoneInput.value = prefix + last3;
        fire(phoneInput, ["keyup"]);
      }, 300);
      phoneCycleTimers.push(t2);
    }, 300);
    phoneCycleTimers.push(t1);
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

    if (hasTramiteSelect) return "procedure";
    if (hasOfficeSelect && !hasProvSelect) return "office";
    if (hasProvSelect) return "province";
    if (hasPhoneOrEmail && !hasApplicantInput) return "contact";
    if (/por favor introduce los siguientes datos del solicitante|pais de nacionalidad|nombre y apellidos|tipo de documento/.test(b)) return "applicant";
    if (/selecciona oficina/.test(b) && hasOfficeSelect) return "office";
    if (/selecciona tramite|tramites oficinas de extranjeria|tramites policia nacional/.test(b)) return "procedure";
    if (/provincias disponibles|selecciona provincia/.test(b)) return "province";
    if (/telefono|correo electronico|e mail/.test(b) && inputs.length) return "contact";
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
    const officePrefs = effectiveOffices();
    if (!officePrefs.length) return "";
    const officeSel = currentSelect(["oficina", "office", "comisaria", "sede"]);
    if (!officeSel) return "";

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

  function applyContactFields(notes, forceRetype = false) {
    const phones = savedPhonesList();
    const emails = savedEmailsList();
    const key = `${location.pathname}|${phones.join(",")}|${emails.join(",")}`;
    if (!forceRetype && contactProcessedKey === key) return;

    const chosenPhone = pickRandom(phones);
    const chosenEmail = pickRandom(emails);

    const byCtxEmail = findAllByContext(["correo", "email", "e mail"]);
    const byTypeEmail = [...document.querySelectorAll('input[type="email"]')]
      .filter(e => visible(e) && !e.disabled && !e.readOnly && !e.closest("#exas-v5-panel"));
    const uniqueEmailInputs = [...new Set([...byTypeEmail, ...byCtxEmail])];

    const phoneInput =
      [...document.querySelectorAll('input[type="tel"]')].find(e => visible(e) && !e.disabled && !e.readOnly && !e.closest("#exas-v5-panel")) ||
      findByContext(["telefono", "movil", "phone", "tel"]);

    let didAnything = false;

    // Fill ALL visible email fields (both Email and Confirm/Repetir Email) with the SAME selected email.
    if (chosenEmail && uniqueEmailInputs.length) {
      uniqueEmailInputs.forEach(inp => setField(inp, chosenEmail, true));
      last.email = chosenEmail;
      notes.push(`Email (${uniqueEmailInputs.length}): ${chosenEmail}`);
      didAnything = true;
    }

    // Paste phone immediately, wait 300ms remove last 3 digits, wait 300ms retype same last 3 digits.
    // NEVER click Siguiente on the contact page.
    if (chosenPhone && phoneInput) {
      fillPhoneWithRetype(phoneInput, chosenPhone);
      last.phone = chosenPhone;
      notes.push(`Phone: ${chosenPhone} (300ms re-type)`);
      didAnything = true;
    }

    if (didAnything) {
      contactProcessedKey = key;
    }
  }

  function applyProfile(opts = { report: false, forceContact: false }) {
    const k = pageKind();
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
      applyOfficeSelection(notes, true);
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

      const n = selectByContext(lines(profile.nationality), ["nacionalidad", "pais de nacionalidad"]);
      if (n) {
        last.nationality = n;
        notes.push(`Nationality: ${n}`);
      }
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
    const curOffices = (globalSettings.offices || p.offices || "").trim();
    const curPhones = savedPhonesList();
    const curEmails = savedEmailsList();
    h += `<div class="exas-settings-box">`;
    h += `<div class="exas-add-title">Office · Phone &amp; Email</div>`;
    h += `<label class="exas-label" for="exas-set-offices">Preferred Offices (add <code>cualquier</code> at end for any)</label>`;
    h += `<input id="exas-set-offices" class="exas-input" value="${esc(curOffices)}" placeholder="rambla, igualada, vilafranca, vilanova, cualquier">`;
    h += `<label class="exas-check-label"><input type="checkbox" id="exas-set-autonext"${globalSettings.autoNextOffice ? " checked" : ""}> Auto-click <b>Siguiente</b> once after office match</label>`;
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
    h += `<button type="button" class="exas-save-entry" id="exas-save-settings" style="margin-top:6px;background:#12345a!important">Save Office, Phone &amp; Email</button>`;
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
      h += `<label class="exas-label">Nationality (optional)<input id="exas-new-nat" class="exas-input" placeholder="e.g. PAKISTAN"></label>`;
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
        if (item.nationality) metaParts.push(upper(lines(item.nationality)[0] || ""));
        if (panelProvince === "__ALL__" && profileProvinces(item)[0]) metaParts.push(profileProvinces(item)[0]);
        if (panelTramite === "__ALL__" && profileTramites(item)[0]) metaParts.push(profileTramites(item)[0]);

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
      h += row("Office", current(["oficina", "office", "comisaria", "sede"]) || last.office || "");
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

      globalSettings = {
        offices: officesVal,
        phones: nextPhones,
        emails: nextEmails,
        phone: "",
        email: "",
        autoNextOffice: autoNextVal
      };
      contactDraft = "";
      officeSiguienteClicked = false;
      contactProcessedKey = "";
      await chrome.storage.local.set({ globalSettings });

      if (addedP || addedE) {
        setStatusMessage(`Saved! +${addedP} phone, +${addedE} email (${nextPhones.length} phones, ${nextEmails.length} emails total).`, "ok");
      } else if (alsoSaveOffice) {
        setStatusMessage("Office & Contact settings saved!", "ok");
      } else {
        setStatusMessage("No new phone numbers or emails found.", "err");
      }
      applyProfile({ report: false, forceContact: true });
      panelHTML();
    };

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
        contactProcessedKey = "";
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
        contactProcessedKey = "";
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
            offices: profiles[existingIdx].offices || item.offices,
            nationality: item.nationality || profiles[existingIdx].nationality,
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
        userPickedFilter = false;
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

      const sibling =
        profiles.find(x => matchesProvince(x, provVal) && (!tramVal || matchesTramite(x, tramVal))) ||
        profiles.find(x => matchesProvince(x, provVal)) ||
        profile ||
        {};

      const newEntry = {
        name: fullNameVal || `${provVal} ${docNumVal}`,
        provincias: provVal,
        offices: sibling.offices || "",
        tramites: tramVal || sibling.tramites || "",
        docType: docTypeVal,
        docNumber: docNumVal,
        fullName: fullNameVal,
        nationality: natVal || sibling.nationality || "",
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
      userPickedFilter = false;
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
      applyProfile({ report: true });
      if (!panelMsg) setStatusMessage(`Added & selected: ${fullNameVal || docNumVal}`, "ok");
      panelHTML();
    });

    info.querySelectorAll("[data-prov]").forEach(btn =>
      btn.addEventListener("click", async () => {
        panelProvince = btn.dataset.prov;
        userPickedFilter = panelProvince === "__ALL__" || panelProvince === "__UNASSIGNED__";
        panelTramite = "__ALL__";
        userPickedTramite = false;
        panelMsg = "";
        if (!userPickedFilter) {
          await saveLastProvince(panelProvince);
          if (pageKind() === "province") {
            const selected = selectByContext([panelProvince], ["provincia", "province"]);
            if (selected) setStatusMessage(`Provincia selected: ${selected}. Now pick a Trámite.`, "ok");
          }
        }
        panelHTML();
      })
    );

    info.querySelectorAll("[data-tramite]").forEach(btn =>
      btn.addEventListener("click", async () => {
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
        if (ev.target.closest("[data-delete-profile]")) return;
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
        applyProfile({ report: true });
        panelHTML();
      })
    );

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
    const show = ["province", "office", "applicant", "contact"].includes(pageKind());
    if (btn) btn.style.display = show ? "inline-flex" : "none";
    if (panel && !show) panel.hidden = true;
  }

  function addUI() {
    if (!$("exas-v5-btn") && document.body) {
      const st = document.createElement("style");
      st.textContent = `
#exas-v5-btn{position:fixed!important;right:12px;bottom:86px;z-index:2147483647!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;border:1px solid rgba(255,255,255,.28)!important;border-radius:22px!important;padding:11px 20px!important;min-width:0!important;width:auto!important;background:#12345a!important;color:#fff!important;font:800 14px system-ui!important;letter-spacing:.3px!important;box-shadow:0 4px 14px rgba(0,0,0,.35)!important;cursor:grab!important;touch-action:none!important;user-select:none!important;-webkit-user-select:none!important}
#exas-v5-btn:active{cursor:grabbing!important;transform:scale(.97)!important}
#exas-v5-panel{position:fixed!important;right:8px!important;bottom:140px!important;width:min(370px,calc(100vw - 16px))!important;max-height:calc(100vh - 156px)!important;display:flex!important;flex-direction:column!important;overflow:hidden!important;background:#fff!important;color:#172033!important;border:1px solid #b8c6d8!important;border-radius:14px!important;box-shadow:0 8px 30px #0006!important;z-index:2147483647!important;padding:0!important;font:13px system-ui!important}
#exas-v5-panel[hidden]{display:none!important}
#exas-v5-panel *{box-sizing:border-box!important}
#exas-v5-panel h3{flex:0 0 auto!important;margin:0!important;padding:11px 13px 8px!important;color:#123b67!important;font-size:15px!important;border-bottom:1px solid #e2e8f0!important;background:#fff!important}
#exas-v5-panel #exas-info{flex:1 1 auto!important;min-height:0!important;overflow-y:auto!important;padding:10px 13px!important;-webkit-overflow-scrolling:touch!important}
#exas-v5-panel .exas-row{padding:6px 0!important;border-bottom:1px solid #e6ebf1!important}
#exas-v5-panel small{display:block!important;color:#64748b!important;font-size:11px!important}
#exas-v5-panel b{overflow-wrap:anywhere!important}
#exas-v5-panel .exas-row b{display:block!important}
#exas-v5-panel .exas-profile-head{padding:7px 10px!important;background:#edf4fc!important;border-radius:8px!important;margin-bottom:8px!important;font-size:12px!important;color:#123b67!important;line-height:1.4!important}
#exas-v5-panel .exas-pill{display:inline-block!important;margin-left:4px!important;padding:1px 6px!important;border-radius:4px!important;background:#dbeafe!important;color:#123b67!important;font-size:11px!important;font-weight:700!important}
#exas-v5-panel .exas-tool-row{display:flex!important;gap:6px!important;margin:6px 0 8px!important}
#exas-v5-panel .exas-tool-btn{flex:1!important;border:1px solid #145aa0!important;background:#edf4fc!important;color:#145aa0!important;border-radius:7px!important;padding:6px 8px!important;font:700 11.5px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-tool-btn.bulk{background:#12345a!important;border-color:#12345a!important;color:#fff!important}
#exas-v5-panel .exas-tool-btn.active{background:#e5ad34!important;border-color:#e5ad34!important;color:#12345a!important}
#exas-v5-panel .exas-field-block{margin:9px 0!important}
#exas-v5-panel .exas-label{display:block!important;font-size:11px!important;font-weight:700!important;color:#334155!important;margin:5px 0 3px!important}
#exas-v5-panel .exas-label code{background:#e2e8f0!important;padding:1px 4px!important;border-radius:3px!important;font-size:10px!important}
#exas-v5-panel .exas-check-label{display:flex!important;align-items:center!important;gap:6px!important;font-size:11px!important;color:#334155!important;margin:6px 0 2px!important;cursor:pointer!important}
#exas-v5-panel .exas-check-label input{width:14px!important;height:14px!important;margin:0!important}
#exas-v5-panel .exas-saved-counts{font-size:11px!important;color:#334155!important;margin:5px 0 3px!important}
#exas-v5-panel .exas-chip-list{display:flex!important;flex-wrap:wrap!important;gap:4px!important;margin:4px 0!important;max-height:82px!important;overflow:auto!important}
#exas-v5-panel .exas-chip{display:inline-flex!important;align-items:center!important;gap:4px!important;padding:2px 6px!important;border-radius:6px!important;background:#e0f2fe!important;color:#0c4a6e!important;font:600 10.5px ui-monospace,Consolas,monospace!important}
#exas-v5-panel .exas-chip.email{background:#dcfce7!important;color:#14532d!important}
#exas-v5-panel .exas-chip-del{border:0!important;background:transparent!important;color:#963333!important;font:800 12px system-ui!important;padding:0!important;margin:0!important;cursor:pointer!important;line-height:1!important}
#exas-v5-panel .exas-select,#exas-v5-panel .exas-input,#exas-v5-panel .exas-textarea{display:block!important;width:100%!important;padding:7px 8px!important;border:1px solid #c8d1df!important;border-radius:7px!important;background:#fff!important;color:#172033!important;font:12px system-ui!important;margin:2px 0 0!important}
#exas-v5-panel .exas-quick-save{background:#f0f6fc!important;border:1px solid #93c5fd!important;border-radius:9px!important;padding:8px!important;margin:6px 0 8px!important}
#exas-v5-panel .exas-settings-box{background:#f8fafc!important;border:1px solid #cbd5e1!important;border-radius:9px!important;padding:8px!important;margin:6px 0 8px!important}
#exas-v5-panel .exas-textarea{min-height:80px!important;resize:vertical!important;font-family:ui-monospace,Consolas,monospace!important;font-size:11px!important}
#exas-v5-panel .exas-quick-ta{min-height:50px!important;max-height:110px!important}
#exas-v5-panel .exas-bulk-preview{font-size:11px!important;font-weight:700!important;margin-top:5px!important;min-height:12px!important}
#exas-v5-panel .exas-bulk-preview.ok{color:#17633a!important}
#exas-v5-panel .exas-bulk-preview.err{color:#b91c1c!important}
#exas-v5-panel .exas-btn-grid{display:flex!important;flex-wrap:wrap!important;gap:5px!important;margin-top:3px!important}
#exas-v5-panel .exas-prov-btn{display:inline-flex!important;align-items:center!important;gap:5px!important;padding:6px 9px!important;border:1px solid #94a3b8!important;border-radius:8px!important;background:#f8fafc!important;color:#12345a!important;font:700 11px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-prov-btn:hover{background:#eef4fb!important;border-color:#2563eb!important}
#exas-v5-panel .exas-prov-btn.active{background:#12345a!important;border-color:#12345a!important;color:#fff!important}
#exas-v5-panel .exas-prov-btn span{padding:1px 5px!important;border-radius:10px!important;background:rgba(18,52,90,0.12)!important;font-size:10px!important}
#exas-v5-panel .exas-prov-btn.active span{background:#e5ad34!important;color:#12345a!important}
#exas-v5-panel .exas-tram-list{display:flex!important;flex-direction:column!important;gap:5px!important;margin-top:3px!important}
#exas-v5-panel .exas-tram-btn{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;width:100%!important;text-align:left!important;padding:7px 10px!important;border:1px solid #cbd5e1!important;border-radius:7px!important;background:#f8fafc!important;color:#1e293b!important;font:700 11.5px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-tram-btn:hover{background:#eef4fb!important;border-color:#93c5fd!important}
#exas-v5-panel .exas-tram-btn.active{background:#145aa0!important;border-color:#145aa0!important;color:#fff!important}
#exas-v5-panel .exas-tram-btn span{flex:0 0 auto!important;padding:1px 6px!important;border-radius:10px!important;background:rgba(15,23,42,0.08)!important;font-size:10px!important;font-weight:700!important}
#exas-v5-panel .exas-tram-btn.active span{background:#e5ad34!important;color:#12345a!important}
#exas-v5-panel .exas-section-row{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;margin:10px 0 2px!important}
#exas-v5-panel .exas-section{font-weight:750!important;color:#123b67!important;font-size:12px!important;margin:0!important}
#exas-v5-panel .exas-filter-crumb{font-size:10.5px!important;color:#64748b!important;margin-bottom:6px!important;overflow-wrap:anywhere!important}
#exas-v5-panel .exas-add-box{background:#f8fafc!important;border:1px solid #cbd5e1!important;border-radius:9px!important;padding:9px!important;margin:6px 0 10px!important}
#exas-v5-panel .exas-add-title{font-weight:750!important;color:#123b67!important;font-size:12px!important;margin-bottom:4px!important}
#exas-v5-panel .exas-add-grid{display:grid!important;grid-template-columns:110px 1fr!important;gap:7px!important}
#exas-v5-panel .exas-save-entry{margin-top:8px!important;width:100%!important;padding:7px 10px!important;border:0!important;border-radius:7px!important;background:#17633a!important;color:#fff!important;font:700 12px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-msg{padding:7px 9px!important;border-radius:7px!important;font-size:11.5px!important;margin:6px 0!important;font-weight:600!important}
#exas-v5-panel .exas-msg.ok{background:#e6f6ec!important;color:#17633a!important;border:1px solid #b6e3c8!important}
#exas-v5-panel .exas-msg.err{background:#fdf0f0!important;color:#963333!important;border:1px solid #f2c4c4!important}
#exas-v5-panel .exas-entry-row{display:flex!important;align-items:center!important;gap:8px!important;margin:6px 0!important;padding:8px 9px!important;border:1px solid #cbd5e1!important;border-radius:8px!important;background:#f8fafc!important;cursor:pointer!important}
#exas-v5-panel .exas-entry-row:hover{background:#eef4fb!important;border-color:#93c5fd!important}
#exas-v5-panel .exas-entry-row.active{background:#dbeafe!important;border-color:#2563eb!important}
#exas-v5-panel .exas-entry-radio{width:16px!important;height:16px!important;margin:0!important;flex:0 0 16px!important;accent-color:#12345a!important;pointer-events:none!important}
#exas-v5-panel .exas-entry-body{flex:1!important;min-width:0!important}
#exas-v5-panel .exas-entry-name{font-weight:750!important;font-size:12.5px!important;color:#12345a!important;display:block!important;overflow-wrap:anywhere!important;margin-bottom:2px!important}
#exas-v5-panel .exas-entry-doc{display:block!important;font-size:12px!important;color:#1e40af!important}
#exas-v5-panel .exas-entry-doc.bad{color:#b91c1c!important}
#exas-v5-panel .exas-entry-warn{display:block!important;font-size:11px!important;color:#b91c1c!important;margin-top:2px!important}
#exas-v5-panel .exas-entry-meta{display:block!important;font-size:11px!important;color:#64748b!important;margin-top:2px!important}
#exas-v5-panel .exas-del-btn{width:26px!important;height:26px!important;flex:0 0 26px!important;border:1px solid #e2c8c8!important;border-radius:6px!important;background:#f8eaea!important;color:#963333!important;font:700 11px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-empty{padding:10px!important;background:#f8fafc!important;border:1px dashed #cbd5e1!important;border-radius:8px!important;font-size:12px!important;color:#64748b!important;line-height:1.45!important}
#exas-v5-panel .exas-empty-sm{font-size:11px!important;color:#64748b!important;padding:4px 2px!important}
#exas-v5-panel .exas-actions-bar{flex:0 0 auto!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;margin:0!important;padding:9px 13px!important;background:#f8fafc!important;border-top:1px solid #cbd5e1!important}
#exas-v5-panel .exas-action{flex:1!important;padding:9px 12px!important;border:0!important;border-radius:8px!important;background:#145aa0!important;color:#fff!important;font:700 12px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-close-x{flex:0 0 38px!important;width:38px!important;height:38px!important;padding:0!important;margin:0!important;border:0!important;border-radius:50%!important;background:#dc2626!important;color:#fff!important;font:900 22px/1 system-ui!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important;box-shadow:0 2px 8px rgba(220,38,38,.4)!important}`;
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
        applyProfile({ report: true, forceContact: true });
        panelHTML();
      });
    }
    updateButtonVisibility();
  }

  function isEditingPanel() {
    const ae = document.activeElement;
    if (!ae) return false;
    return ["exas-bulk-input", "exas-set-offices", "exas-set-contact"].includes(ae.id);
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
        globalSettings: { offices: "", phones: [], emails: [], phone: "", email: "", autoNextOffice: true }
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
      globalSettings = {
        offices: rawGs.offices || "",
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
      if (autoFillEnabled) applyProfile({ report: false });
      const panel = $("exas-v5-panel");
      if (panel && !panel.hidden && !addFormOpen && !isEditingPanel()) panelHTML();
    } finally {
      busy = false;
    }
  }

  // Track manual province and trámite selection on the page.
  document.addEventListener("change", ev => {
    const e = ev.target;
    if (!(e instanceof HTMLSelectElement)) return;
    if (e.closest("#exas-v5-panel")) return;
    const ctx = context(e);
    const text = e.value ? e.selectedOptions?.[0]?.textContent?.trim() || "" : "";
    if (!text) return;

    if (/provincia|province/.test(ctx)) {
      userPickedFilter = false;
      userPickedTramite = false;
      panelProvince = upper(text);
      panelTramite = "__ALL__";
      saveLastProvince(text);
      const panel = $("exas-v5-panel");
      if (panel && !panel.hidden && !addFormOpen && !isEditingPanel()) panelHTML();
    } else if (/tramites policia|tramite oficinas|tramite|procedimiento/.test(ctx)) {
      userPickedTramite = true;
      panelTramite = upper(text);
      saveLastTramite(text);
    }
  }, true);

  // Uppercase manually typed applicant text (document number and full name) as well as auto-filled values.
  document.addEventListener("input", ev => {
    const e = ev.target;
    if (!(e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement)) return;
    if (e.closest("#exas-v5-panel")) return;
    if (e.disabled || e.readOnly || e.type === "hidden" || e.type === "radio" || e.type === "checkbox" || e.type === "button" || e.type === "submit") return;
    if (pageKind() !== "applicant") return;
    const c = context(e);
    if (!/nie|dni|pasaporte|documento|nombre y apellidos/.test(c)) return;
    const a = e.selectionStart;
    const b = e.selectionEnd;
    const v = upper(e.value);
    if (e.value !== v) {
      e.value = v;
      try { e.setSelectionRange(a, b); } catch (_) {}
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
      if (autoFillEnabled && !$("exas-v5-panel")?.contains(document.activeElement)) {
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