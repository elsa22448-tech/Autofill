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
  const fire = e => {
    e.dispatchEvent(new Event("input", { bubbles: true }));
    e.dispatchEvent(new Event("change", { bubbles: true }));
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
        // Avoid accidental split inside a short word when there is no whitespace and lowercase continuation.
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

    // Replace tabs with commas (Excel / Google Sheets copy-paste support).
    text = text.replace(/\t+/g, ",");
    // If semicolons are used instead of commas across the input, normalize them to commas.
    if (!text.includes(",") && text.includes(";")) {
      text = text.replace(/;/g, ",");
    }

    // Strip optional header prefix even if glued directly onto the first province (e.g. "NameAlicante,...").
    text = text.replace(
      /^\s*provincia\s*,\s*tr[aá]mite\s*,\s*(?:nie|dni|doc(?:ument)?|document\s*number|pasaporte)\s*,\s*(?:full\s*)?(?:name|nombre)(?:\s*,\s*(?:nationality|nacionalidad|pa[ií]s))?\s*/i,
      ""
    );

    // Primary strategy: anchor on NIE/DNI document tokens surrounded by commas.
    // Handles both multi-line CSV AND single-line smashed pastes with missing newlines!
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
          // Multi-line boundary cleanly separates previous row's tail from next row's prefix.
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
          // Smashed single-line boundary (no newline between previous Name and next Provincia).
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
          nationality: ""
        });
      }

      // Assign tail after last match to the final record.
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

    // Fallback: standard line-by-line CSV (supports PASAPORTE or custom entries).
    const parsed = [];
    let lastP = upper(defaultProv);
    let lastT = upper(defaultTram);
    for (const rawLine of text.split("\n")) {
      const line = rawLine.trim();
      if (!line) continue;
      if (/^provincia\s*,/i.test(line)) continue;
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
        nationality: natVal
      });
    }
    return parsed;
  }

  let profiles = [];
  let active = 0;
  let profile = null;
  let last = {};
  let lastProvince = "";
  let lastTramite = "";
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
    for (const s of [...document.querySelectorAll("select")].filter(visible)) {
      const c = context(s);
      if (patterns.some(p => c.includes(p))) {
        const v = matchOption(s, prefs);
        if (v) return v;
      }
    }
    return "";
  }

  function setField(e, value) {
    if (!e || !value) return "";
    const v = upper(value);
    if (e.value !== v) {
      e.focus();
      e.value = v;
      fire(e);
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

  function fillByContext(value, patterns) {
    if (!value) return "";
    const e = findByContext(patterns);
    return e ? setField(e, value) : "";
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

  function pageKind() {
    const b = norm(document.body?.innerText || "");
    if (/selecciona oficina|selecciona tramite|tramites oficinas de extranjeria|tramites policia nacional/.test(b)) return "procedure";
    if (/provincias disponibles|selecciona provincia/.test(b)) return "province";
    if (/por favor introduce los siguientes datos del solicitante|pais de nacionalidad|nombre y apellidos|tipo de documento/.test(b)) return "applicant";
    const selects = [...document.querySelectorAll("select")].filter(e => visible(e) && !e.closest("#exas-v5-panel"));
    if (selects.some(e => /provincia|province/.test(context(e)))) return "province";
    if (selects.some(e => /oficina|office|tramite|procedimiento/.test(context(e)))) return "procedure";
    const inputs = [...document.querySelectorAll("input,textarea")].filter(e => visible(e) && !e.closest("#exas-v5-panel"));
    if (inputs.some(e => /nombre y apellidos|pais de nacionalidad/.test(context(e)))) return "applicant";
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

    // Auto-select the only trámite when a provincia has exactly one saved trámite!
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

  function applyProfile(opts = { report: false }) {
    if (!profile) return;
    const k = pageKind();
    const notes = [];

    if (k === "province") {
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
      const o = selectByContext(lines(profile.offices), ["oficina", "office", "comisaria"]);
      if (o) {
        last.office = o;
        notes.push(`Office: ${o}`);
      }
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

    if (k === "applicant") {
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

    if (opts.report) {
      if (notes.length) setStatusMessage(`Filled — ${notes.join(" · ")}`, "ok");
      else setStatusMessage(`Selected: ${profile.fullName || profile.name || "Entry"}`, "ok");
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
      h += `<div class="exas-empty-sm">No provincias saved yet. Click <b>Bulk Paste List</b> or <b>+ Add 1 Entry</b> above.</div>`;
    }
    h += `</div></div>`;

    // STEP 2: Trámite BUTTONS (shows trámites belonging to the clicked Provincia)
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
    h += row("Trámite", current(["tramites policia", "tramite oficinas", "tramite", "procedimiento"]) || lastTramite || last.tramite || "");
    if (k === "procedure") {
      h += row("Office", current(["oficina", "office", "comisaria"]) || last.office || "");
    }
    if (k === "applicant") {
      h += row("Document type", selectedDoc() || p.docType || "");
      const docInput = findDocInput();
      h += row("Document number", docInput?.value || (p.docNumber ? (validDocument(p.docType, p.docNumber) ? p.docNumber : "Invalid format for selected type") : ""));
      const nameInput = findByContext(["nombre y apellidos"]);
      h += row("Full name", nameInput?.value || p.fullName || "");
      h += row("Nationality", current(["nacionalidad", "pais de nacionalidad"]) || last.nationality || "");
    }

    info.innerHTML = h;

    // Shared helper: split pasted sequence into Provincia/Tramite/NIE/Name and save immediately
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
            nationality: item.nationality || profiles[existingIdx].nationality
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
      active = parsed.length === 1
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
        const parsedNow = parseBulkEntries(pasted, defP, defT);
        if (parsedNow.length > 0) {
          ev.preventDefault();
          importBulkText(pasted);
        }
      });
      updateBulkPreview();
    }

    // Event: Manual "Split & Save" button
    $("exas-bulk-save")?.addEventListener("click", () => importBulkText(bulkDraft));

    // Event: Toggle "+ Add 1 Entry" form
    $("exas-toggle-add")?.addEventListener("click", () => {
      addFormOpen = !addFormOpen;
      panelMsg = "";
      panelHTML();
      if (addFormOpen) $("exas-new-docnum")?.focus();
    });

    // Uppercase typing inside the single add-entry form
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

    // Event: Save single entry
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
        nationality: natVal || sibling.nationality || ""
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

    // Event: Click a Provincia BUTTON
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

    // Event: Click a Trámite BUTTON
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

    // Event: Tap any radio-button entry row to select & immediately fill the page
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

    // Event: Delete entry
    info.querySelectorAll("[data-delete-profile]").forEach(btn =>
      btn.addEventListener("click", async ev => {
        ev.stopPropagation();
        const idx = Number(btn.dataset.deleteProfile);
        if (profiles.length <= 1) {
          profiles = [{ name: "Profile 1", provincias: "", offices: "", tramites: "", docType: "NIE", docNumber: "", fullName: "", nationality: "" }];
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
    if (btn) btn.style.display = show ? "block" : "none";
    if (panel && !show) panel.hidden = true;
  }

  function addUI() {
    if (!$("exas-v5-btn") && document.body) {
      const st = document.createElement("style");
      st.textContent = `
#exas-v5-btn{position:fixed!important;right:12px!important;bottom:90px!important;z-index:2147483647!important;border:0!important;border-radius:24px!important;padding:12px 15px!important;background:#123b67!important;color:white!important;font:700 13px system-ui!important;box-shadow:0 3px 14px #0006!important;cursor:pointer!important}
#exas-v5-panel{position:fixed!important;right:8px!important;bottom:145px!important;width:min(380px,calc(100vw - 16px))!important;max-height:78vh!important;overflow:auto!important;background:#fff!important;color:#172033!important;border:1px solid #b8c6d8!important;border-radius:14px!important;box-shadow:0 8px 30px #0006!important;z-index:2147483647!important;padding:13px!important;font:13px system-ui!important}
#exas-v5-panel[hidden]{display:none!important}
#exas-v5-panel *{box-sizing:border-box!important}
#exas-v5-panel h3{margin:0 0 9px!important;color:#123b67!important;font-size:16px!important}
#exas-v5-panel .exas-row{padding:6px 0!important;border-bottom:1px solid #e6ebf1!important}
#exas-v5-panel small{display:block!important;color:#64748b!important;font-size:11px!important}
#exas-v5-panel b{overflow-wrap:anywhere!important}
#exas-v5-panel .exas-row b{display:block!important}
#exas-v5-panel .exas-profile-head{padding:8px 10px!important;background:#edf4fc!important;border-radius:8px!important;margin-bottom:8px!important;font-size:12px!important;color:#123b67!important;line-height:1.45!important}
#exas-v5-panel .exas-pill{display:inline-block!important;margin-left:4px!important;padding:1px 6px!important;border-radius:4px!important;background:#dbeafe!important;color:#123b67!important;font-size:11px!important;font-weight:700!important}
#exas-v5-panel .exas-tool-row{display:flex!important;gap:6px!important;margin:6px 0 8px!important}
#exas-v5-panel .exas-tool-btn{flex:1!important;border:1px solid #145aa0!important;background:#edf4fc!important;color:#145aa0!important;border-radius:7px!important;padding:7px 8px!important;font:700 11.5px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-tool-btn.bulk{background:#12345a!important;border-color:#12345a!important;color:#fff!important}
#exas-v5-panel .exas-tool-btn.active{background:#e5ad34!important;border-color:#e5ad34!important;color:#12345a!important}
#exas-v5-panel .exas-field-block{margin:9px 0!important}
#exas-v5-panel .exas-label{display:block!important;font-size:11px!important;font-weight:700!important;color:#334155!important;margin:5px 0 4px!important}
#exas-v5-panel .exas-select,#exas-v5-panel .exas-input,#exas-v5-panel .exas-textarea{display:block!important;width:100%!important;padding:7px 9px!important;border:1px solid #c8d1df!important;border-radius:7px!important;background:#fff!important;color:#172033!important;font:12px system-ui!important;margin:2px 0 0!important}
#exas-v5-panel .exas-quick-save{background:#f0f6fc!important;border:1px solid #93c5fd!important;border-radius:9px!important;padding:8px!important;margin:6px 0 8px!important}
#exas-v5-panel .exas-textarea{min-height:92px!important;resize:vertical!important;font-family:ui-monospace,Consolas,monospace!important;font-size:11px!important}
#exas-v5-panel .exas-quick-ta{min-height:54px!important;max-height:110px!important}
#exas-v5-panel .exas-bulk-help{font-size:11px!important;color:#475569!important;line-height:1.4!important;margin-bottom:5px!important}
#exas-v5-panel .exas-bulk-help code{background:#e2e8f0!important;padding:1px 4px!important;border-radius:4px!important;font-size:10.5px!important}
#exas-v5-panel .exas-bulk-preview{font-size:11px!important;font-weight:700!important;margin-top:5px!important;min-height:14px!important}
#exas-v5-panel .exas-bulk-preview.ok{color:#17633a!important}
#exas-v5-panel .exas-bulk-preview.err{color:#b91c1c!important}
#exas-v5-panel .exas-btn-grid{display:flex!important;flex-wrap:wrap!important;gap:6px!important;margin-top:3px!important}
#exas-v5-panel .exas-prov-btn{display:inline-flex!important;align-items:center!important;gap:5px!important;padding:7px 10px!important;border:1px solid #94a3b8!important;border-radius:8px!important;background:#f8fafc!important;color:#12345a!important;font:700 11.5px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-prov-btn:hover{background:#eef4fb!important;border-color:#2563eb!important}
#exas-v5-panel .exas-prov-btn.active{background:#12345a!important;border-color:#12345a!important;color:#fff!important}
#exas-v5-panel .exas-prov-btn span{padding:1px 6px!important;border-radius:10px!important;background:rgba(18,52,90,0.12)!important;font-size:10.5px!important}
#exas-v5-panel .exas-prov-btn.active span{background:#e5ad34!important;color:#12345a!important}
#exas-v5-panel .exas-tram-list{display:flex!important;flex-direction:column!important;gap:5px!important;margin-top:3px!important}
#exas-v5-panel .exas-tram-btn{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;width:100%!important;text-align:left!important;padding:7px 10px!important;border:1px solid #cbd5e1!important;border-radius:7px!important;background:#f8fafc!important;color:#1e293b!important;font:700 11.5px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-tram-btn:hover{background:#eef4fb!important;border-color:#93c5fd!important}
#exas-v5-panel .exas-tram-btn.active{background:#145aa0!important;border-color:#145aa0!important;color:#fff!important}
#exas-v5-panel .exas-tram-btn span{flex:0 0 auto!important;padding:1px 6px!important;border-radius:10px!important;background:rgba(15,23,42,0.08)!important;font-size:10.5px!important;font-weight:700!important}
#exas-v5-panel .exas-tram-btn.active span{background:#e5ad34!important;color:#12345a!important}
#exas-v5-panel .exas-section-row{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;margin:10px 0 2px!important}
#exas-v5-panel .exas-section{font-weight:750!important;color:#123b67!important;font-size:12px!important;margin:0!important}
#exas-v5-panel .exas-filter-crumb{font-size:10.5px!important;color:#64748b!important;margin-bottom:6px!important;overflow-wrap:anywhere!important}
#exas-v5-panel .exas-add-box{background:#f8fafc!important;border:1px solid #cbd5e1!important;border-radius:9px!important;padding:9px!important;margin:6px 0 10px!important}
#exas-v5-panel .exas-bulk-box{background:#f0f6fc!important;border-color:#93c5fd!important}
#exas-v5-panel .exas-add-title{font-weight:750!important;color:#123b67!important;font-size:12px!important;margin-bottom:4px!important}
#exas-v5-panel .exas-add-grid{display:grid!important;grid-template-columns:110px 1fr!important;gap:7px!important}
#exas-v5-panel .exas-save-entry{margin-top:8px!important;width:100%!important;padding:8px 10px!important;border:0!important;border-radius:7px!important;background:#17633a!important;color:#fff!important;font:700 12px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-msg{padding:7px 9px!important;border-radius:7px!important;font-size:12px!important;margin:6px 0!important;font-weight:600!important}
#exas-v5-panel .exas-msg.ok{background:#e6f6ec!important;color:#17633a!important;border:1px solid #b6e3c8!important}
#exas-v5-panel .exas-msg.err{background:#fdf0f0!important;color:#963333!important;border:1px solid #f2c4c4!important}
#exas-v5-panel .exas-entry-row{display:flex!important;align-items:center!important;gap:8px!important;margin:6px 0!important;padding:8px 9px!important;border:1px solid #cbd5e1!important;border-radius:8px!important;background:#f8fafc!important;cursor:pointer!important}
#exas-v5-panel .exas-entry-row:hover{background:#eef4fb!important;border-color:#93c5fd!important}
#exas-v5-panel .exas-entry-row.active{background:#dbeafe!important;border-color:#2563eb!important}
#exas-v5-panel .exas-entry-radio{width:17px!important;height:17px!important;margin:0!important;flex:0 0 17px!important;accent-color:#12345a!important;pointer-events:none!important}
#exas-v5-panel .exas-entry-body{flex:1!important;min-width:0!important}
#exas-v5-panel .exas-entry-name{font-weight:750!important;font-size:12.5px!important;color:#12345a!important;display:block!important;overflow-wrap:anywhere!important;margin-bottom:2px!important}
#exas-v5-panel .exas-entry-doc{display:block!important;font-size:12px!important;color:#1e40af!important}
#exas-v5-panel .exas-entry-doc.bad{color:#b91c1c!important}
#exas-v5-panel .exas-entry-warn{display:block!important;font-size:11px!important;color:#b91c1c!important;margin-top:2px!important}
#exas-v5-panel .exas-entry-meta{display:block!important;font-size:11px!important;color:#64748b!important;margin-top:2px!important}
#exas-v5-panel .exas-del-btn{width:26px!important;height:26px!important;flex:0 0 26px!important;border:1px solid #e2c8c8!important;border-radius:6px!important;background:#f8eaea!important;color:#963333!important;font:700 11px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-empty{padding:10px!important;background:#f8fafc!important;border:1px dashed #cbd5e1!important;border-radius:8px!important;font-size:12px!important;color:#64748b!important;line-height:1.45!important}
#exas-v5-panel .exas-empty-sm{font-size:11px!important;color:#64748b!important;padding:4px 2px!important}
#exas-v5-panel .exas-actions-bar{display:flex!important;gap:6px!important;margin-top:10px!important}
#exas-v5-panel .exas-action{flex:1!important;padding:8px 12px!important;border:0!important;border-radius:7px!important;background:#145aa0!important;color:white!important;font:700 12px system-ui!important;cursor:pointer!important}
#exas-v5-panel .exas-action.secondary{background:#e2e8f0!important;color:#172033!important}`;
      document.documentElement.append(st);

      const btn = document.createElement("button");
      btn.id = "exas-v5-btn";
      btn.type = "button";
      btn.textContent = "Profiles / Details";

      const panel = document.createElement("section");
      panel.id = "exas-v5-panel";
      panel.hidden = true;
      panel.innerHTML =
        '<h3>Cita Previa · Profiles</h3><div id="exas-info"></div><div class="exas-actions-bar"><button class="exas-action" id="exas-refresh" type="button">Detect / Refresh</button><button class="exas-action secondary" id="exas-close" type="button">Close</button></div>';

      document.body.append(btn, panel);
      btn.addEventListener("click", () => {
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
        applyProfile({ report: true });
        panelHTML();
      });
    }
    updateButtonVisibility();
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
        lastTramite: ""
      });
      profiles = Array.isArray(d.profiles) ? d.profiles : [];
      if (!profiles.length && d.prefs) profiles = [{ ...d.prefs, name: "Profile 1" }];
      active = Math.min(d.activeProfile || 0, Math.max(0, profiles.length - 1));
      profile = profiles[active] || d.prefs || null;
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
      if (panel && !panel.hidden && !addFormOpen && document.activeElement?.id !== "exas-bulk-input") panelHTML();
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
      if (panel && !panel.hidden && !addFormOpen && document.activeElement?.id !== "exas-bulk-input") panelHTML();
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
      if (panel && !panel.hidden && !addFormOpen && document.activeElement?.id !== "exas-bulk-input") panelHTML();
    }, 350);
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (
      area === "local" &&
      (changes.profiles || changes.activeProfile || changes.prefs || changes.lastProvince || changes.lastTramite)
    ) {
      load();
    }
  });
})();