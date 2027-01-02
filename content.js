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

  // Common Spanish cities/towns mapped to their official Provincia for Extranjería
  const SPAIN_CITY_TO_PROVINCE = {
    "MARBELLA": "MÁLAGA", "FUENGIROLA": "MÁLAGA", "TORREMOLINOS": "MÁLAGA", "BENALMADENA": "MÁLAGA", "ESTEPONA": "MÁLAGA", "VELEZ MALAGA": "MÁLAGA", "RONDA": "MÁLAGA",
    "ELCHE": "ALICANTE", "ELX": "ALICANTE", "BENIDORM": "ALICANTE", "TORREVIEJA": "ALICANTE", "ORIHUELA": "ALICANTE", "ALCOY": "ALICANTE", "DENIA": "ALICANTE", "ELDA": "ALICANTE",
    "ROQUETAS": "ALMERÍA", "ROQUETAS DE MAR": "ALMERÍA", "EL EJIDO": "ALMERÍA", "VERA": "ALMERÍA",
    "HOSPITALET": "BARCELONA", "BADALONA": "BARCELONA", "TERRASSA": "BARCELONA", "SABADELL": "BARCELONA", "MATARO": "BARCELONA", "SANTA COLOMA": "BARCELONA", "CORNELLA": "BARCELONA", "MANRESA": "BARCELONA", "VIC": "BARCELONA", "GRANOLLERS": "BARCELONA", "RUBI": "BARCELONA", "SITGES": "BARCELONA",
    "ALCALA DE HENARES": "MADRID", "GETAFE": "MADRID", "MOSTOLES": "MADRID", "FUENLABRADA": "MADRID", "LEGANES": "MADRID", "ALCORCON": "MADRID", "TORREJON": "MADRID", "PARLA": "MADRID", "ALCOBENDAS": "MADRID", "POZUELO": "MADRID", "LAS ROZAS": "MADRID", "COSLADA": "MADRID", "VALDEMORO": "MADRID",
    "JEREZ": "CÁDIZ", "JEREZ DE LA FRONTERA": "CÁDIZ", "ALGECIRAS": "CÁDIZ", "SAN FERNANDO": "CÁDIZ", "CHICLANA": "CÁDIZ", "EL PUERTO": "CÁDIZ", "LA LINEA": "CÁDIZ",
    "CARTAGENA": "MURCIA", "LORCA": "MURCIA", "MOLINA DE SEGURA": "MURCIA", "ALCANTARILLA": "MURCIA",
    "VIGO": "PONTEVEDRA", "VILAGARCIA": "PONTEVEDRA",
    "GIJON": "ASTURIAS", "OVIEDO": "ASTURIAS", "AVILES": "ASTURIAS",
    "BILBAO": "BIZKAIA", "BARAKALDO": "BIZKAIA", "GETXO": "BIZKAIA",
    "SAN SEBASTIAN": "GIPUZKOA", "DONOSTIA": "GIPUZKOA", "IRUN": "GIPUZKOA",
    "VITORIA": "ARABA", "VITORIA GASTEIZ": "ARABA",
    "PAMPLONA": "NAVARRA", "IRUNA": "NAVARRA", "TUDELA": "NAVARRA",
    "SANTANDER": "CANTABRIA", "TORRELAVEGA": "CANTABRIA",
    "LOGRONO": "LA RIOJA",
    "PALMA": "ILLES BALEARS", "PALMA DE MALLORCA": "ILLES BALEARS", "MALLORCA": "ILLES BALEARS", "IBIZA": "ILLES BALEARS", "EIVISSA": "ILLES BALEARS", "MENORCA": "ILLES BALEARS", "MAHON": "ILLES BALEARS",
    "TENERIFE": "SANTA CRUZ DE TENERIFE", "LA LAGUNA": "SANTA CRUZ DE TENERIFE", "ARONA": "SANTA CRUZ DE TENERIFE", "ADEJE": "SANTA CRUZ DE TENERIFE",
    "GRAN CANARIA": "LAS PALMAS", "LAS PALMAS DE GRAN CANARIA": "LAS PALMAS", "LANZAROTE": "LAS PALMAS", "ARRECIFE": "LAS PALMAS", "FUERTEVENTURA": "LAS PALMAS",
    "REUS": "TARRAGONA", "SALOU": "TARRAGONA", "TORTOSA": "TARRAGONA",
    "FIGUERES": "GIRONA", "BLANES": "GIRONA", "LLORET": "GIRONA", "SALT": "GIRONA",
    "GANDIA": "VALENCIA", "TORRENT": "VALENCIA", "PATERNA": "VALENCIA", "SAGUNTO": "VALENCIA", "ALCIRA": "VALENCIA", "ALZIRA": "VALENCIA",
    "SANTIAGO": "A CORUÑA", "SANTIAGO DE COMPOSTELA": "A CORUÑA", "FERROL": "A CORUÑA",
    "DOS HERMANAS": "SEVILLA", "ALCALA DE GUADAIRA": "SEVILLA", "UTRERA": "SEVILLA",
    "MOTRIL": "GRANADA", "ARMILLA": "GRANADA",
    "MERIDA": "BADAJOZ", "DON BENITO": "BADAJOZ",
    "TALAVERA": "TOLEDO", "TALAVERA DE LA REINA": "TOLEDO",
    "LINARES": "JAÉN", "UBEDA": "JAÉN",
    "VILA REAL": "CASTELLÓN", "BENICARLO": "CASTELLÓN", "BURRIANA": "CASTELLÓN",
    "PONFERRADA": "LEÓN"
  };
  const CITY_KEYS_SORTED = Object.keys(SPAIN_CITY_TO_PROVINCE).sort((a, b) => b.length - a.length);

  const KNOWN_COUNTRIES = new Set([
    "PAKISTAN", "INDIA", "BANGLADESH", "MARRUECOS", "MOROCCO", "ANGOLA", "COLOMBIA", "VENEZUELA",
    "ARGENTINA", "PERU", "ECUADOR", "BOLIVIA", "BRASIL", "BRAZIL", "CUBA", "MEXICO", "CHILE",
    "URUGUAY", "PARAGUAY", "HONDURAS", "NICARAGUA", "GUATEMALA", "SALVADOR", "EL SALVADOR",
    "REPUBLICA DOMINICANA", "DOMINICANA", "COSTA RICA", "PANAMA", "CHINA", "FILIPINAS", "PHILIPPINES",
    "SENEGAL", "NIGERIA", "GHANA", "GAMBIA", "GUINEA", "MALI", "ARGELIA", "ALGERIA", "TUNEZ", "TUNISIA",
    "EGIPTO", "EGYPT", "SIRIA", "SYRIA", "LIBANO", "LEBANON", "JORDANIA", "IRAN", "IRAK", "IRAQ",
    "AFGANISTAN", "NEPAL", "SRI LANKA", "UCRANIA", "UKRAINE", "RUSIA", "RUSSIA", "GEORGIA",
    "ARMENIA", "RUMANIA", "ROMANIA", "BULGARIA", "POLONIA", "POLAND", "ITALIA", "ITALY", "FRANCIA",
    "FRANCE", "PORTUGAL", "ALEMANIA", "GERMANY", "REINO UNIDO", "TURQUIA", "TURKEY", "ESTADOS UNIDOS",
    "USA", "CANADA", "SUDAFRICA", "CAMERUN", "CONGO", "CABO VERDE", "MOZAMBIQUE"
  ]);

  const TRAMITE_KEYWORD_RE = /\b(?:toma\s+de\s+huellas|huellas|recogida(?:\s+de\s+(?:la\s+)?tie)?|expedici[oó]n(?:\s+de\s+tarjeta)?|renovaci[oó]n|pr[oó]rroga|estancia|estudios|arraigo|familiar(?:\s+de\s+ciudadano)?|comunitario|nacionalidad|asignaci[oó]n(?:\s+de\s+nie)?|certificados?|residentes?|no\s+residentes?|residencia|trabajo|reagrupaci[oó]n|larga\s+duraci[oó]n|carta\s+de\s+invitaci[oó]n|invitaci[oó]n|regreso|autorizaci[oó]n|modificaci[oó]n|asilo|protecci[oó]n\s+internacional|polic[ií]a[\s\-]+|extranjer[ií]a|duplicado|temporal|cuenta\s+ajena|cuenta\s+propia|recuperaci[oó]n|canje|baja\s+por|tarjeta\s+de\s+identidad|tie|nif|cue|ue)\b/i;

  function resolveProvinceOrCityExact(raw) {
    const n = norm(raw);
    if (!n) return "";
    for (const p of SPAIN_PROVINCES) {
      if (norm(p) === n) return upper(p);
    }
    const key = n.toUpperCase();
    if (SPAIN_CITY_TO_PROVINCE[key]) return SPAIN_CITY_TO_PROVINCE[key];
    return "";
  }

  function findProvinceOrCityInText(raw) {
    const n = ` ${norm(raw)} `;
    if (!n.trim()) return null;
    for (const p of SPAIN_PROVINCES) {
      const np = norm(p);
      if (np && n.includes(` ${np} `)) {
        return { prov: upper(p), matched: np };
      }
    }
    for (const c of CITY_KEYS_SORTED) {
      const nc = norm(c);
      if (nc && n.includes(` ${nc} `)) {
        return { prov: SPAIN_CITY_TO_PROVINCE[c], matched: nc };
      }
    }
    return null;
  }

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
    const v = upper(String(docNum || "").trim()).replace(/[\s\-]+/g, "");
    if (/^[XYZ]\d{7}[A-Z]$/.test(v)) return "NIE";
    if (/^\d{8}[A-Z]$/.test(v)) return "DNI";
    return "PASAPORTE";
  }

  function normalizeYear(raw) {
    const s = String(raw || "").trim();
    const d = s.replace(/\D/g, "");
    if (/^(?:19|20)\d{2}$/.test(d)) return d;
    const m1 = s.match(/(?:^|\D)((?:19|20)\d{2})(?:\D|$)/);
    return m1 ? m1[1] : "";
  }

  function normalizeExpiry(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    // YYYY-MM-DD -> DD/MM/YYYY
    let m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
    if (m) return `${m[3].padStart(2, "0")}/${m[2].padStart(2, "0")}/${m[1]}`;
    // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
    m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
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
    return day >= 1 && day <= 31 && mon >= 1 && mon <= 12 && yr >= 1900 && yr <= 2100;
  }

  function classifyDate(raw) {
    const n = normalizeExpiry(raw);
    const m = n.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return null;
    const day = Number(m[1]);
    const mon = Number(m[2]);
    const yr = Number(m[3]);
    if (day < 1 || day > 31 || mon < 1 || mon > 12 || yr < 1900 || yr > 2100) return null;
    const nowYr = new Date().getFullYear();
    if (yr <= nowYr - 10) return { kind: "birthYear", value: String(yr) };
    if (yr >= nowYr - 5) return { kind: "cardExpiry", value: n };
    return { kind: "cardExpiry", value: n };
  }

  function isEmailLike(val) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val || "").trim());
  }

  function isPhoneLike(val) {
    const s = String(val || "").trim();
    if (!s || /[a-z]/i.test(s)) return false;
    const digits = s.replace(/\D/g, "");
    return digits.length >= 9 && digits.length <= 15 && /^[+\d\s\-().]+$/.test(s);
  }

  function isOfficeLike(val) {
    const clean = String(val || "").trim();
    if (!clean) return false;
    if (/^any\s*office$/i.test(clean) || /^cualquier/i.test(clean)) return true;
    return /\b(?:oex|oficina|comisaria|sede|cnp|ebani|policia\s+nacional\s+avda|brigada|avda|calle|c\/)\b/i.test(clean);
  }

  function isPlausibleDocToken(tok, strict = false) {
    const c = upper(String(tok || "").trim()).replace(/[\s\-]+/g, "");
    if (!c) return false;
    if (/^[XYZ]\d{7}[A-Z]$/.test(c)) return true;
    if (/^\d{8}[A-Z]$/.test(c)) return true;
    if (isPhoneLike(tok) || validExpiry(tok) || /^(?:19|20)\d{2}$/.test(c)) return false;
    if (/^(?:[A-Z]{0,3}\d{4,12}[A-Z]{0,2}|\d{4,10}[A-Z]{1,3})$/.test(c) && c.length >= (strict ? 6 : 5) && c.length <= 15) {
      const digits = (c.match(/\d/g) || []).length;
      return digits >= (strict ? 4 : 3) && !/^\d{9,}$/.test(c);
    }
    return false;
  }

  function isProbableName(val) {
    const s = String(val || "").trim();
    if (!s || s.length < 3 || /\d/.test(s) || isEmailLike(s) || isOfficeLike(s)) return false;
    if (!/^[\p{L}][\p{L}'’.\-]*(?:\s+[\p{L}][\p{L}'’.\-]*)+$/u.test(s)) return false;
    const n = norm(s);
    if (resolveProvinceOrCityExact(n)) return false;
    if (KNOWN_COUNTRIES.has(n.toUpperCase())) return false;
    if (TRAMITE_KEYWORD_RE.test(s)) return false;
    return true;
  }

  function makeEmptyRec(defProv = "", defTram = "") {
    return {
      name: "",
      provincias: upper(defProv || ""),
      tramites: upper(defTram || ""),
      docType: "NIE",
      docNumber: "",
      fullName: "",
      nationality: "",
      birthYear: "",
      cardExpiry: ""
    };
  }

  function finalizeRec(rec) {
    rec.provincias = upper(rec.provincias || "");
    rec.tramites = upper(rec.tramites || "");
    rec.docNumber = upper(String(rec.docNumber || "").replace(/[\s\-]+/g, ""));
    if (rec.docNumber && !rec.docType) rec.docType = detectDocType(rec.docNumber);
    rec.fullName = upper(String(rec.fullName || "").trim());
    rec.birthYear = normalizeYear(rec.birthYear || "");
    rec.cardExpiry = rec.cardExpiry && validExpiry(rec.cardExpiry) ? normalizeExpiry(rec.cardExpiry) : "";
    rec.nationality = upper(String(rec.nationality || "").trim());
    rec.name = rec.fullName || [rec.provincias, rec.docNumber].filter(Boolean).join(" ") || rec.docNumber || "Entry";
    return rec;
  }

  function assignTailExtras(rec, extras) {
    const nameNorm = norm(rec.fullName || "");
    (extras || []).forEach(val => {
      const clean = String(val || "").trim();
      if (!clean) return;
      if (nameNorm && norm(clean) === nameNorm) return;
      if (isEmailLike(clean) || isPhoneLike(clean)) return;
      if (!rec.birthYear && /^(?:19|20)\d{2}$/.test(clean)) {
        rec.birthYear = clean;
      } else if (validExpiry(clean)) {
        const cls = classifyDate(clean);
        if (cls?.kind === "birthYear" && !rec.birthYear) rec.birthYear = cls.value;
        else if (!rec.cardExpiry) rec.cardExpiry = normalizeExpiry(clean);
      } else if (!rec.provincias && resolveProvinceOrCityExact(clean)) {
        rec.provincias = resolveProvinceOrCityExact(clean);
      } else if (!rec.tramites && TRAMITE_KEYWORD_RE.test(clean)) {
        rec.tramites = upper(clean);
      } else if (!rec.docNumber && isPlausibleDocToken(clean, true)) {
        rec.docNumber = upper(clean).replace(/[\s\-]+/g, "");
        rec.docType = detectDocType(rec.docNumber);
      } else if (isOfficeLike(clean) || /\d/.test(clean)) {
        // Ignore office column or noisy numeric values in pasted data
        return;
      } else if (!rec.nationality && (KNOWN_COUNTRIES.has(norm(clean).toUpperCase()) || clean.split(/\s+/).length <= 2)) {
        rec.nationality = upper(clean);
      }
    });
  }

  function stripLabeledPrefix(line) {
    const m = String(line || "").match(/^\s*([a-záéíóúüñA-ZÁÉÍÓÚÜÑ][a-záéíóúüñA-ZÁÉÍÓÚÜÑ\s\/._-]{0,28}?)\s*[:=]\s*(.+)$/);
    if (!m) return null;
    const key = norm(m[1]);
    const val = m[2].trim();
    if (!val) return null;
    if (/^(?:provincia|province|prov|ciudad|city|localidad|municipio)$/.test(key)) return { kind: "prov", val };
    if (/^(?:tramite|trámite|procedure|cita|servicio|tipo de tramite|tipo tramite)$/.test(key)) return { kind: "tram", val };
    if (/^(?:nie|dni|pasaporte|passport|nie dni|nie dni pasaporte|doc|documento|document|document number|num doc|numero de documento|numero documento|numero|num|id|idcitado)$/.test(key)) {
      const hintType = /pasaporte|passport/.test(key) ? "PASAPORTE" : /\bdni\b/.test(key) ? "DNI" : /\bnie\b/.test(key) ? "NIE" : "";
      return { kind: "doc", val, hintType };
    }
    if (/^(?:nombre|full name|name|nombre y apellidos|apellidos y nombre|apellidos|solicitante|applicant|cliente|client|titular)$/.test(key)) return { kind: "name", val };
    if (/^(?:ano|anio|ano de nacimiento|anio de nacimiento|nacimiento|birth year|birth|dob|date of birth|fecha de nacimiento|fecha nacimiento|f n|fn)$/.test(key)) return { kind: "birth", val };
    if (/^(?:caducidad|fecha de caducidad|fecha caducidad|cad|expiry|expiry date|exp|card expiry|vencimiento|vence|fecha vencimiento|validez|tarjeta actual)$/.test(key)) return { kind: "expiry", val };
    if (/^(?:nacionalidad|pais|pais de nacionalidad|country|nationality)$/.test(key)) return { kind: "nat", val };
    if (/^(?:telefono|tel|movil|mobile|phone|whatsapp|ws|cel|celular|email|correo|e mail|mail|oficina|office|sede|comisaria|direccion|address|nota|notas|observaciones|clave|password|usuario)$/.test(key)) return { kind: "ignore", val };
    return null;
  }

  function extractFromUnlabeledText(rawChunk, rec) {
    let text = String(rawChunk || "").trim();
    if (!text) return;

    // 1. Strip emails, URLs, phones
    text = text.replace(/https?:\/\/\S+/gi, " ").replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, " ");
    // Replace phone numbers (9-15 digits with optional +, spaces, hyphens) before doc matching
    text = text.replace(/(?:^|[\s,;|])\+?(?:\d[\s\-().]?){9,15}(?=$|[\s,;|])/g, match => {
      const clean = match.replace(/[\s,;|]/g, "");
      if (validExpiry(clean)) return match;
      return " ";
    });

    // Split on explicit delimiters if present
    const hasDelim = /[,;|\t]/.test(text);
    if (hasDelim) {
      const parts = text.split(/[,;|\t]+/).map(s => s.trim()).filter(Boolean);
      const leftover = [];
      for (const p of parts) {
        if (!p || isEmailLike(p) || isPhoneLike(p)) continue;
        const labeled = stripLabeledPrefix(p);
        if (labeled) {
          applyLabeledPair(rec, labeled);
          continue;
        }
        if (/^(?:19|20)\d{2}$/.test(p) && !rec.birthYear) {
          rec.birthYear = p;
          continue;
        }
        if (validExpiry(p)) {
          const cls = classifyDate(p);
          if (cls?.kind === "birthYear" && !rec.birthYear) rec.birthYear = cls.value;
          else if (!rec.cardExpiry) rec.cardExpiry = normalizeExpiry(p);
          continue;
        }
        const docCompact = upper(p).replace(/[\s\-]+/g, "");
        if (!rec.docNumber && isPlausibleDocToken(p, true)) {
          rec.docNumber = docCompact;
          rec.docType = detectDocType(docCompact);
          continue;
        }
        const provExact = resolveProvinceOrCityExact(p);
        if (provExact && !rec.provincias) {
          rec.provincias = provExact;
          continue;
        }
        if (!rec.tramites && TRAMITE_KEYWORD_RE.test(p) && !isOfficeLike(p)) {
          rec.tramites = upper(p);
          continue;
        }
        if (KNOWN_COUNTRIES.has(norm(p).toUpperCase()) && !rec.nationality) {
          rec.nationality = upper(p);
          continue;
        }
        if (isOfficeLike(p)) continue;
        leftover.push(p);
      }
      for (const p of leftover) {
        if (!rec.fullName && isProbableName(p)) {
          rec.fullName = upper(p);
        } else if (!rec.nationality && !/\d/.test(p) && p.split(/\s+/).length === 1 && !resolveProvinceOrCityExact(p)) {
          rec.nationality = upper(p);
        } else if (!rec.tramites && !/\d/.test(p) && p.length >= 6) {
          rec.tramites = upper(p);
        }
      }
      return;
    }

    // 2. Pure free-form space-separated text
    let work = text;

    // Extract full dates (DD/MM/YYYY, YYYY-MM-DD, DD-MM-YYYY, DD.MM.YYYY)
    work = work.replace(/\b(\d{4}[\/\-.]\d{1,2}[\/\-.]\d{1,2}|\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4})\b/g, m => {
      if (validExpiry(m)) {
        const cls = classifyDate(m);
        if (cls?.kind === "birthYear" && !rec.birthYear) rec.birthYear = cls.value;
        else if (!rec.cardExpiry) rec.cardExpiry = normalizeExpiry(m);
        return " ";
      }
      return m;
    });

    // Extract NIE / DNI (allowing optional single space/hyphen separators)
    if (!rec.docNumber) {
      const nieMatch = work.match(/\b([XYZxyz])[\s\-]?(\d{7})[\s\-]?([A-Za-z])\b/);
      if (nieMatch) {
        rec.docNumber = upper(nieMatch[1] + nieMatch[2] + nieMatch[3]);
        rec.docType = "NIE";
        work = work.replace(nieMatch[0], " ");
      } else {
        const dniMatch = work.match(/\b(\d{8})[\s\-]?([A-Za-z])\b/);
        if (dniMatch) {
          rec.docNumber = upper(dniMatch[1] + dniMatch[2]);
          rec.docType = "DNI";
          work = work.replace(dniMatch[0], " ");
        } else {
          // Passport token: 6-15 alphanumeric with at least 4 digits
          const pasRe = /\b([A-Za-z0-9]{6,15})\b/g;
          let pm;
          while ((pm = pasRe.exec(work)) !== null) {
            if (isPlausibleDocToken(pm[1], true)) {
              rec.docNumber = upper(pm[1]);
              rec.docType = detectDocType(rec.docNumber);
              work = work.slice(0, pm.index) + " " + work.slice(pm.index + pm[0].length);
              break;
            }
          }
        }
      }
    }

    // Extract standalone 4-digit birth year (19xx - current year)
    const nowYr = new Date().getFullYear();
    work = work.replace(/\b((?:19|20)\d{2})\b/g, m => {
      const yr = Number(m);
      if (!rec.birthYear && yr >= 1920 && yr <= nowYr) {
        rec.birthYear = m;
        return " ";
      }
      return m;
    });

    // Extract known Trámite phrase if present
    if (!rec.tramites) {
      const tramMatch = work.match(/(?:polic[ií]a[\s\-]+)?(?:toma\s+de\s+huellas|recogida(?:\s+de\s+(?:la\s+)?tie)?|expedici[oó]n(?:\s+de\s+tarjeta(?:\s+de\s+identidad(?:\s+de\s+extranjero)?)?)?|renovaci[oó]n(?:\s+de\s+residencia)?|pr[oó]rroga(?:\s+de\s+estancia)?|arraigo(?:\s+(?:social|laboral|familiar|para\s+la\s+formaci[oó]n))?|asignaci[oó]n(?:\s+de\s+nie)?|certificados?(?:\s+de\s+(?:residente|no\s+residente|registro))?|reagrupaci[oó]n(?:\s+familiar)?|carta\s+de\s+invitaci[oó]n|autorizaci[oó]n(?:\s+de\s+regreso)?|larga\s+duraci[oó]n|familiar\s+de\s+ciudadano(?:\s+de\s+la\s+ue)?|duplicado|canje(?:\s+de\s+permiso)?|huellas|asilo|nacionalidad)/i);
      if (tramMatch) {
        rec.tramites = upper(tramMatch[0].trim());
        work = work.replace(tramMatch[0], " ");
      }
    }

    // Extract Province / City name
    if (!rec.provincias) {
      const pHit = findProvinceOrCityInText(work);
      if (pHit) {
        rec.provincias = pHit.prov;
        const pRe = new RegExp(`\\b${pHit.matched.replace(/\s+/g, "\\s+")}\\b`, "i");
        const stripped = normCompact(work).replace(pRe, " ");
        // Remove matching province tokens cleanly by word boundary on original text
        const words = work.split(/\s+/).filter(Boolean);
        const matchWords = pHit.matched.split(/\s+/);
        for (let i = 0; i <= words.length - matchWords.length; i++) {
          const sliceNorm = norm(words.slice(i, i + matchWords.length).join(" "));
          if (sliceNorm === pHit.matched) {
            words.splice(i, matchWords.length);
            break;
          }
        }
        work = words.join(" ") || stripped;
      }
    }

    // Clean stray punctuation and separators
    const cleanedLeft = work.replace(/[–—\-_=•:;,|]+/g, " ").replace(/\s+/g, " ").trim();
    if (!cleanedLeft) return;

    // Check if remaining words contain a known country at the end
    const wList = cleanedLeft.split(" ").filter(Boolean);
    if (!rec.nationality && wList.length >= 2) {
      const lastTwo = norm(wList.slice(-2).join(" ")).toUpperCase();
      const lastOne = norm(wList[wList.length - 1]).toUpperCase();
      if (KNOWN_COUNTRIES.has(lastTwo)) {
        rec.nationality = upper(wList.splice(-2).join(" "));
      } else if (KNOWN_COUNTRIES.has(lastOne)) {
        rec.nationality = upper(wList.pop());
      }
    } else if (!rec.nationality && wList.length === 1 && KNOWN_COUNTRIES.has(norm(wList[0]).toUpperCase())) {
      rec.nationality = upper(wList.pop());
    }

    const maybeName = wList.join(" ").trim();
    if (!rec.fullName && isProbableName(maybeName)) {
      rec.fullName = upper(maybeName);
    }
  }

  function applyLabeledPair(rec, pair) {
    if (!pair || pair.kind === "ignore") return;
    const { kind, val, hintType } = pair;
    if (kind === "prov") {
      rec.provincias = resolveProvinceOrCityExact(val) || upper(val);
    } else if (kind === "tram") {
      rec.tramites = upper(val);
    } else if (kind === "doc") {
      const cleaned = upper(val).replace(/[\s\-]+/g, "");
      if (cleaned) {
        rec.docNumber = cleaned;
        rec.docType = hintType || detectDocType(cleaned);
      }
    } else if (kind === "name") {
      if (!isEmailLike(val) && !isPhoneLike(val)) rec.fullName = upper(val);
    } else if (kind === "birth") {
      const yr = normalizeYear(val);
      if (yr) rec.birthYear = yr;
    } else if (kind === "expiry") {
      if (validExpiry(val)) rec.cardExpiry = normalizeExpiry(val);
    } else if (kind === "nat") {
      if (!isOfficeLike(val)) rec.nationality = upper(val);
    }
  }

  function parseLabeledBlocks(text, defaultProv = "", defaultTram = "") {
    const rawLines = text.split("\n").map(l => l.replace(/^[\s•▪*\-]+(?=[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9])/, "").trim());
    const results = [];
    let currentProv = upper(defaultProv);
    let currentTram = upper(defaultTram);
    let cur = makeEmptyRec(currentProv, currentTram);
    let hasAnyField = false;

    const flush = () => {
      if (!hasAnyField) return;
      if (cur.provincias) currentProv = cur.provincias;
      else if (currentProv) cur.provincias = currentProv;
      if (cur.tramites) currentTram = cur.tramites;
      else if (currentTram) cur.tramites = currentTram;
      if (cur.docNumber || (cur.fullName && (cur.provincias || cur.tramites))) {
        results.push(finalizeRec(cur));
      }
      cur = makeEmptyRec(currentProv, currentTram);
      hasAnyField = false;
    };

    for (const line of rawLines) {
      if (!line) {
        flush();
        continue;
      }
      // Split inline pairs separated by | or ; (e.g. "NIE: Z2132963V | Nombre: Ali | Ciudad: Marbella")
      const segments = /[|;]/.test(line) ? line.split(/[|;]+/).map(s => s.trim()).filter(Boolean) : [line];
      for (const seg of segments) {
        const pair = stripLabeledPrefix(seg);
        if (pair) {
          if (pair.kind === "ignore") continue;
          // Start a new entry if this record already has a doc/name and a duplicate doc/name label arrives
          if ((pair.kind === "doc" && cur.docNumber) || (pair.kind === "name" && cur.fullName && cur.docNumber)) {
            flush();
          }
          applyLabeledPair(cur, pair);
          hasAnyField = true;
          if (pair.kind === "prov" && cur.provincias) currentProv = cur.provincias;
          if (pair.kind === "tram" && cur.tramites) currentTram = cur.tramites;
        } else {
          const temp = makeEmptyRec();
          extractFromUnlabeledText(seg, temp);
          if (temp.docNumber && cur.docNumber) flush();
          if (temp.docNumber && !cur.docNumber) { cur.docNumber = temp.docNumber; cur.docType = temp.docType; hasAnyField = true; }
          if (temp.fullName && !cur.fullName) { cur.fullName = temp.fullName; hasAnyField = true; }
          if (temp.birthYear && !cur.birthYear) { cur.birthYear = temp.birthYear; hasAnyField = true; }
          if (temp.cardExpiry && !cur.cardExpiry) { cur.cardExpiry = temp.cardExpiry; hasAnyField = true; }
          if (temp.provincias) { cur.provincias = temp.provincias; currentProv = temp.provincias; hasAnyField = true; }
          if (temp.tramites) { cur.tramites = temp.tramites; currentTram = temp.tramites; hasAnyField = true; }
          if (temp.nationality && !cur.nationality) { cur.nationality = temp.nationality; hasAnyField = true; }
        }
      }
    }
    flush();
    return results;
  }

  function parseSmartFreeText(text, defaultProv = "", defaultTram = "") {
    const rawLines = text.split("\n").map(l => l.replace(/^[\s•▪*]+/, "").trim()).filter(Boolean);
    const results = [];
    let currentProv = upper(defaultProv);
    let currentTram = upper(defaultTram);
    let pending = null;

    const flushPending = () => {
      if (!pending) return;
      if (!pending.provincias && currentProv) pending.provincias = currentProv;
      if (!pending.tramites && currentTram) pending.tramites = currentTram;
      if (pending.docNumber || pending.fullName) {
        results.push(finalizeRec(pending));
      }
      pending = null;
    };

    for (const line of rawLines) {
      if (/^(?:provincia|ciudad|nombre|nie|dni|pasaporte)\s*[,;|\t]/i.test(line)) continue;
      const candidate = makeEmptyRec();
      extractFromUnlabeledText(line, candidate);

      const hasIdentity = !!(candidate.docNumber || candidate.fullName);
      const hasContextOnly = !hasIdentity && (candidate.provincias || candidate.tramites);

      if (candidate.docNumber) {
        if (pending && pending.docNumber) flushPending();
        if (!pending) pending = makeEmptyRec(currentProv, currentTram);
        pending.docNumber = candidate.docNumber;
        pending.docType = candidate.docType;
        if (candidate.fullName && !pending.fullName) pending.fullName = candidate.fullName;
        if (candidate.birthYear && !pending.birthYear) pending.birthYear = candidate.birthYear;
        if (candidate.cardExpiry && !pending.cardExpiry) pending.cardExpiry = candidate.cardExpiry;
        if (candidate.provincias) { pending.provincias = candidate.provincias; currentProv = candidate.provincias; }
        if (candidate.tramites) { pending.tramites = candidate.tramites; currentTram = candidate.tramites; }
        if (candidate.nationality && !pending.nationality) pending.nationality = candidate.nationality;
        // Only auto-flush immediately when both doc AND name were on the same single line
        if (candidate.docNumber && candidate.fullName) flushPending();
        continue;
      }

      if (candidate.fullName) {
        if (pending && !pending.fullName && pending.docNumber) {
          pending.fullName = candidate.fullName;
          if (candidate.birthYear && !pending.birthYear) pending.birthYear = candidate.birthYear;
          if (candidate.cardExpiry && !pending.cardExpiry) pending.cardExpiry = candidate.cardExpiry;
          if (candidate.provincias) { pending.provincias = candidate.provincias; currentProv = candidate.provincias; }
          if (candidate.tramites) { pending.tramites = candidate.tramites; currentTram = candidate.tramites; }
          if (candidate.nationality && !pending.nationality) pending.nationality = candidate.nationality;
        } else {
          flushPending();
          pending = candidate;
          if (!pending.provincias && currentProv) pending.provincias = currentProv;
          if (!pending.tramites && currentTram) pending.tramites = currentTram;
        }
        continue;
      }

      if (pending && (candidate.birthYear || candidate.cardExpiry || candidate.nationality || candidate.provincias || candidate.tramites)) {
        if (candidate.birthYear && !pending.birthYear) pending.birthYear = candidate.birthYear;
        if (candidate.cardExpiry && !pending.cardExpiry) pending.cardExpiry = candidate.cardExpiry;
        if (candidate.nationality && !pending.nationality) pending.nationality = candidate.nationality;
        if (candidate.provincias) { pending.provincias = candidate.provincias; currentProv = candidate.provincias; }
        if (candidate.tramites) { pending.tramites = candidate.tramites; currentTram = candidate.tramites; }
        continue;
      }

      if (hasContextOnly) {
        if (candidate.provincias) currentProv = candidate.provincias;
        if (candidate.tramites) currentTram = candidate.tramites;
      }
    }
    flushPending();
    return results.filter(r => r.docNumber || (r.fullName && (r.provincias || r.tramites)));
  }

  function parseBulkEntries(rawText, defaultProv = "", defaultTram = "") {
    let text = String(rawText || "")
      .replace(/[\u200B-\u200F\uFEFF]/g, "")
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .trim();
    if (!text) return [];

    // 1. Labeled / WhatsApp / Key:Value format (e.g. "NIE: Z2132963V", "Ciudad: Madrid", "Año: 1992")
    const labeledLines = text.split("\n").filter(l => {
      const p = stripLabeledPrefix(l.replace(/^[\s•▪*\-]+/, ""));
      return p && p.kind !== "ignore";
    });
    const hasInlineLabeled = /[|;][^|\n;]*[:=]/.test(text);
    if (labeledLines.length >= 1 || hasInlineLabeled) {
      const labeled = parseLabeledBlocks(text, defaultProv, defaultTram);
      if (labeled.length > 0) return labeled;
    }

    // 2. Normalize tabs/semicolons/pipes for CSV & delimited parsing
    const csvText = text
      .replace(/\t+/g, ",")
      .replace(
        /^\s*(?:provincia|ciudad|city)\s*,\s*tr[aá]mite\s*,\s*(?:nie|dni|doc(?:ument)?|document\s*number|pasaporte|passport)(?:\s*\/\s*(?:nie|dni|pasaporte|passport))?\s*,\s*(?:full\s*)?(?:name|nombre)(?:\s*,\s*(?:passport\s*name|date\s*of\s*birth|dob|nacimiento|birth\s*year|a[ñn]o(?:\s*de\s*nacimiento)?|expiry(?:\s*date)?|card\s*expiry|fecha(?:\s*de)?\s*caducidad|caducidad|ciudad|office|oficina|nationality|nacionalidad|pa[ií]s|phone|tel[eé]fono|email))*\s*/i,
        ""
      );
    const normCsv = !csvText.includes(",") && csvText.includes(";") ? csvText.replace(/;/g, ",") : csvText;

    // 3. Smashed single-line or standard Provincia,Tramite,NIE,Name CSV
    const docRe = /,\s*([XYZxyz]\d{7}[A-Za-z]|\d{8}[A-Za-z]|(?=(?:[A-Za-z]*\d){4})[A-Za-z0-9]{6,15})\s*,(?=\s*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ])/g;
    const matches = [...normCsv.matchAll(docRe)].filter(m => {
      const cand = m[1];
      if (isPhoneLike(cand)) return false;
      const after = normCsv.slice(m.index + m[0].length).split(/[\n,]/)[0].trim();
      if (isEmailLike(after)) return false;
      return true;
    });

    if (matches.length > 0) {
      const results = [];
      let currentProv = upper(defaultProv);
      let currentTram = upper(defaultTram);

      for (let i = 0; i < matches.length; i++) {
        const m = matches[i];
        const docNumber = upper(m[1]).replace(/\s+/g, "");
        const docType = detectDocType(docNumber);
        const segStart = i === 0 ? 0 : matches[i - 1].index + matches[i - 1][0].length;
        const between = normCsv.slice(segStart, m.index).trim();

        let prevName = "";
        let prevExtras = [];
        let thisProv = "";
        let thisTram = "";

        if (i === 0) {
          const parts = between.split(",").map(s => s.trim()).filter(Boolean);
          if (parts.length >= 2) {
            const pSplit = splitTrailingProvince(parts[parts.length - 2], true);
            thisProv = resolveProvinceOrCityExact(pSplit.prov || parts[parts.length - 2]) || upper(parts[parts.length - 2]);
            thisTram = upper(parts[parts.length - 1]);
          } else if (parts.length === 1) {
            const pEx = resolveProvinceOrCityExact(parts[0]);
            if (pEx) thisProv = pEx;
            else thisTram = upper(parts[0]);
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
            thisProv = resolveProvinceOrCityExact(pSplit.prov || nextParts[nextParts.length - 2]) || upper(nextParts[nextParts.length - 2]);
            thisTram = upper(nextParts[nextParts.length - 1]);
          } else if (nextParts.length === 1) {
            const pEx = resolveProvinceOrCityExact(nextParts[0]);
            if (pEx) thisProv = pEx;
            else thisTram = upper(nextParts[0]);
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
          tramites: resolvedTram,
          docType,
          docNumber,
          fullName: "",
          nationality: "",
          birthYear: "",
          cardExpiry: ""
        });
      }

      const lastMatch = matches[matches.length - 1];
      const tail = normCsv.slice(lastMatch.index + lastMatch[0].length).trim();
      if (tail && results.length) {
        const firstLine = tail.split("\n")[0].trim();
        const tailParts = firstLine.split(",").map(s => s.trim()).filter(Boolean);
        const lastRec = results[results.length - 1];
        lastRec.fullName = upper(tailParts[0] || "");
        lastRec.name = lastRec.fullName || `${lastRec.provincias} ${lastRec.docNumber}`;
        assignTailExtras(lastRec, tailParts.slice(1));
      }

      const validCsv = results.filter(r => r.docNumber && (r.fullName || r.provincias || r.tramites));
      // Only trust standard positional CSV if the first entry looks like a real name (not a reordered date/city/tramite!)
      const firstLooksStandard = validCsv.length > 0 && !validExpiry(validCsv[0].fullName) && !/^(?:19|20)\d{2}$/.test(validCsv[0].fullName) && !resolveProvinceOrCityExact(validCsv[0].fullName) && !TRAMITE_KEYWORD_RE.test(validCsv[0].fullName);
      if (firstLooksStandard) {
        return validCsv.map(finalizeRec);
      }
    }

    // 4. Universal smart parser for ANY reordered CSV, pipe/semicolon/tab, or free-form plain text
    const smart = parseSmartFreeText(text, defaultProv, defaultTram);
    if (smart.length > 0) return smart;

    return [];
  }

  let profiles = [];
  let active = 0;
  let profile = null;
  let last = {};
  let lastProvince = "";
  let lastTramite = "";
  let globalSettings = {
    defaultCountry: "ANGOLA"
  };
  let panelProvince = "";
  let panelTramite = "__ALL__";
  let userPickedFilter = false;
  let userPickedTramite = false;
  const visitedTramites = new Set();
  const lastActiveByTramite = new Map();
  let docFillTimer = null;
  let addFormOpen = false;
  let bulkDraft = "";
  let panelMsg = "";
  let panelMsgType = "ok";
  let busy = false;
  const autoFillEnabled = true;

  // Pause guard so manual dropdown changes on province/procedure pages never snap back
  let manualPausedPage = "";
  let lastObservedPageKind = "";

  function clearDocFillTimer() {
    if (docFillTimer) {
      clearTimeout(docFillTimer);
      docFillTimer = null;
    }
  }

  function clearManualPause() {
    manualPausedPage = "";
  }

  function pausePageForUser(kind = pageKind()) {
    if (kind === "province" || kind === "procedure" || kind === "applicant") {
      manualPausedPage = kind;
    }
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

  function setField(e, value, keepCase = false) {
    if (!e || value == null || value === "") return "";
    const v = keepCase ? String(value) : upper(value);
    if (e.value !== v) {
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
    const known = [...lines(p?.provincias), ...lines(p?.tramites)].map(norm);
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
    const nonName = textInputs.filter(e => !/nombre y apellidos|ano de nacimiento|anio de nacimiento|nacimiento|caducidad|fecha de caducidad|tarjeta actual|anno|fecha|pais de nacionalidad|nacionalidad/.test(context(e)));

    const explicit = nonName.find(e => /idcitado|nie|dni|pasaporte|passport|documento|numero/.test(context(e)));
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
    const selects = [...document.querySelectorAll("select")].filter(e => visible(e) && !e.closest("#exas-v5-panel"));
    const inputs = [...document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="radio"]):not([type="checkbox"])')]
      .filter(e => visible(e) && !e.closest("#exas-v5-panel"));

    const hasTramiteSelect = selects.some(e => /tramites policia|tramite oficinas|tramite|procedimiento/.test(context(e)));
    const hasOfficeSelect = selects.some(e => /oficina|office|comisaria|sede/.test(context(e)));
    const hasProvSelect = selects.some(e => /provincia|province/.test(context(e)));
    const hasPhoneOrEmail = inputs.some(e => e.type === "tel" || e.type === "email" || /telefono|movil|phone|correo|email|e mail/.test(context(e)));
    const hasApplicantInput = inputs.some(e => /nombre y apellidos|pais de nacionalidad/.test(context(e)));

    if (hasTramiteSelect) return "procedure";
    if (hasPhoneOrEmail && !hasApplicantInput) return "contact";
    if (hasOfficeSelect && !hasProvSelect) return "office";
    if (hasProvSelect) return "province";
    if (/por favor introduce los siguientes datos del solicitante|pais de nacionalidad|nombre y apellidos|tipo de documento/.test(b)) return "applicant";
    if (/selecciona tramite|tramites oficinas de extranjeria|tramites policia nacional/.test(b)) return "procedure";
    if (/provincias disponibles|selecciona provincia/.test(b)) return "province";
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

  function getDocRadioLabelEl(e) {
    if (!e) return null;
    if (e.id) {
      const lblFor = document.querySelector(`label[for="${CSS.escape(e.id)}"]`);
      if (lblFor) return lblFor;
    }
    return e.closest("label");
  }

  function getDocRadioText(e) {
    if (!e) return "";
    const parts = [];
    const lbl = getDocRadioLabelEl(e);
    if (lbl?.innerText) parts.push(lbl.innerText);
    const own = [e.getAttribute("aria-label"), e.getAttribute("title"), e.value, e.id].filter(Boolean);
    if (!parts.length && own.length) parts.push(own.join(" "));
    if (!parts.length && e.parentElement && e.parentElement.querySelectorAll('input[type="radio"]').length === 1) {
      parts.push(e.parentElement.innerText || "");
    }
    return norm(parts.join(" "));
  }

  function selectedDoc() {
    const r = [...document.querySelectorAll('input[type="radio"]:checked')].find(e => !e.closest("#exas-v5-panel") && (visible(e) || visible(getDocRadioLabelEl(e) || e)));
    if (!r) return "";
    const lbl = getDocRadioLabelEl(r);
    return (lbl?.innerText || r.value || r.getAttribute("aria-label") || "").trim();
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

  function matchesDocRadio(e, dt) {
    const t = getDocRadioText(e);
    const meta = norm([e.id, e.value, e.getAttribute("aria-label"), e.getAttribute("title")].filter(Boolean).join(" "));
    const compactId = String(e.id || "").toLowerCase();
    const compactVal = String(e.value || "").toLowerCase();

    if (dt === "nie") {
      return (
        t === "nie" ||
        t === "n i e" ||
        /\bnie\b|\bn i e\b/.test(t) ||
        /\bnie\b/.test(meta) ||
        /tipodocnie|^nie$/.test(compactId) ||
        /^nie$/.test(compactVal)
      );
    }
    if (dt === "dni") {
      return (
        t === "dni" ||
        t === "d n i" ||
        /\bdni\b|\bd n i\b/.test(t) ||
        /\bdni\b/.test(meta) ||
        /tipodocdni|^dni$/.test(compactId) ||
        /^dni$/.test(compactVal)
      );
    }
    if (dt === "pasaporte") {
      return (
        t.includes("pasaporte") ||
        t.includes("passport") ||
        meta.includes("pasaporte") ||
        meta.includes("passport") ||
        /tipodocpas|pasaporte|passport/.test(compactId) ||
        /pasaporte|passport|^pas/.test(compactVal)
      );
    }
    return t === dt;
  }

  function selectDocRadio(docType) {
    const dt = norm(docType || "");
    if (!dt) return { matched: false, changed: false };
    const allRadios = [...document.querySelectorAll('input[type="radio"]')].filter(e => !e.closest("#exas-v5-panel") && !e.disabled);
    const visRadios = allRadios.filter(e => visible(e) || visible(getDocRadioLabelEl(e) || e));
    const pool = visRadios.length ? visRadios : allRadios;
    const r = pool.find(e => matchesDocRadio(e, dt)) || (pool !== allRadios ? allRadios.find(e => matchesDocRadio(e, dt)) : null);
    if (!r) return { matched: false, changed: false };

    let changed = false;
    if (!r.checked) {
      changed = true;
      const sx = window.scrollX;
      const sy = window.scrollY;
      const prevActive = document.activeElement;
      try {
        r.click();
      } catch (_) {}
      if (!r.checked) {
        const lbl = getDocRadioLabelEl(r);
        if (lbl) {
          try { lbl.click(); } catch (_) {}
        }
      }
      if (!r.checked) {
        r.checked = true;
        fire(r, ["click"]);
      } else {
        fire(r);
      }
      // Keep the page normal and unlocked: don't leave focus on the radio or jump scroll
      if (document.activeElement === r && prevActive !== r) {
        try { r.blur(); } catch (_) {}
      }
      if (window.scrollX !== sx || window.scrollY !== sy) {
        try { window.scrollTo(sx, sy); } catch (_) {}
      }
    }
    return { matched: true, changed };
  }

  function applyProfile(opts = { report: false, manual: false }) {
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

    if (k === "procedure" && profile) {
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

    if (k === "applicant" && profile) {
      const effectiveDocType = profile.docType || (profile.docNumber ? detectDocType(profile.docNumber) : "");
      const radioRes = selectDocRadio(effectiveDocType);
      if (radioRes.matched) {
        notes.push(`Type: ${upper(effectiveDocType)}`);
      }
      const docOk = validDocument(effectiveDocType, profile.docNumber);
      if (docOk) {
        const filledDoc = fillNieNumber(profile.docNumber);
        if (filledDoc) notes.push(`Doc: ${filledDoc}`);
        // If switching radio (e.g. NIE -> PASAPORTE) triggers a site onclick handler that
        // clears/re-renders the doc input, re-verify and re-fill once after 90ms.
        if (radioRes.changed) {
          clearDocFillTimer();
          const expectedDoc = upper(profile.docNumber);
          docFillTimer = setTimeout(() => {
            docFillTimer = null;
            if (pageKind() !== "applicant") return;
            if (upper(profile?.docNumber || "").replace(/\s+/g, "") !== expectedDoc.replace(/\s+/g, "")) return;
            const inp = findDocInput();
            if (inp && upper(inp.value).replace(/\s+/g, "") !== expectedDoc.replace(/\s+/g, "")) {
              setField(inp, expectedDoc);
            }
          }, 90);
        }
      } else if (profile.docNumber && opts.report) {
        setStatusMessage(`Invalid ${upper(effectiveDocType || "DOC")} format: ${upper(profile.docNumber)}`, "err");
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
    h += `<textarea id="exas-bulk-input" class="exas-textarea exas-quick-ta" placeholder="Paste ANY format: CSV, WhatsApp, or plain text (auto-detects &amp; saves)">${esc(bulkDraft)}</textarea>`;
    h += `<div class="exas-tool-row" style="margin:5px 0 0">`;
    h += `<button type="button" class="exas-tool-btn bulk" id="exas-bulk-save">Split &amp; Save</button>`;
    h += `<button type="button" class="exas-tool-btn${addFormOpen ? " active" : ""}" id="exas-toggle-add">${addFormOpen ? "Cancel" : "+ Add 1 Entry"}</button>`;
    h += `</div>`;
    h += `<div id="exas-bulk-preview" class="exas-bulk-preview"></div>`;
    h += `</div>`;

    // Default País / Nacionalidad setting right inside Tayyab panel
    h += `<div class="exas-settings-box">`;
    h += `<div class="exas-add-title">Default País / Nacionalidad</div>`;
    h += `<label class="exas-label" for="exas-set-country">Default País / Nacionalidad (change anytime)</label>`;
    h += `<input id="exas-set-country" class="exas-input" value="${esc(globalSettings.defaultCountry ?? "ANGOLA")}" placeholder="ANGOLA">`;
    h += `<button type="button" class="exas-save-entry" id="exas-save-settings" style="margin-top:6px;background:linear-gradient(135deg,#0f172a 0%,#3730a3 60%,#0284c7 100%)!important">Save País Setting</button>`;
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

    info.innerHTML = h;

    const saveCountrySettings = async () => {
      const countryVal = upper(($("exas-set-country")?.value ?? "").trim());
      globalSettings = { defaultCountry: countryVal };
      await chrome.storage.local.set({ globalSettings });
      setStatusMessage("Default País saved!", "ok");
      panelHTML();
    };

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
        globalSettings = { defaultCountry: v.trim() };
        await chrome.storage.local.set({ globalSettings });
        if (pageKind() === "applicant") applyProfile({ report: false, manual: true });
      });
    }

    $("exas-save-settings")?.addEventListener("click", saveCountrySettings);

    // Shared bulk paste importer
    const importBulkText = async raw => {
      const defP = panelProvince !== "__ALL__" && panelProvince !== "__UNASSIGNED__" ? panelProvince : "";
      const defT = panelTramite !== "__ALL__" && panelTramite !== "__UNASSIGNED__" ? panelTramite : "";
      const parsed = parseBulkEntries(raw, defP, defT);
      if (!parsed.length) {
        setStatusMessage("No valid NIE/DNI/Pasaporte or Name data found.", "err");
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
            nationality: item.nationality || (norm(profiles[existingIdx].nationality) === norm(item.fullName || profiles[existingIdx].fullName) ? "" : profiles[existingIdx].nationality),
            birthYear: item.birthYear || profiles[existingIdx].birthYear || "",
            cardExpiry: item.cardExpiry || profiles[existingIdx].cardExpiry || ""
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
        bulkPreview.textContent = "Paste any format: NIE, Name, Año, Caducidad, Ciudad/Provincia, Trámite";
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
        tramites: tramVal || sibling.tramites || "",
        docType: docTypeVal,
        docNumber: docNumVal,
        fullName: fullNameVal,
        nationality: natVal || sibling.nationality || "",
        birthYear: birthVal,
        cardExpiry: expiryVal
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

    const getFilteredEntries = (provName, tramName) =>
      profiles
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => matchesProvince(item, provName) && matchesTramite(item, tramName));

    const selectEntryByIndex = async (idx, opts = { report: true, clearEmptyDates: true, manual: true, apply: true }) => {
      if (idx < 0 || !profiles[idx]) return;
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
      if (chosenProv && chosenTram) {
        const tKey = `${norm(chosenProv)}|${norm(chosenTram)}`;
        visitedTramites.add(tKey);
        lastActiveByTramite.set(tKey, active);
      }

      await chrome.storage.local.set({
        activeProfile: active,
        lastProvince,
        lastTramite
      });
      if (opts.apply !== false) {
        applyProfile({ report: opts.report, clearEmptyDates: opts.clearEmptyDates, manual: opts.manual });
      }
    };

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

          const matching = getFilteredEntries(picked, autoTram);
          if (matching.length > 0 && !matching.some(m => m.idx === active)) {
            await selectEntryByIndex(matching[0].idx, { report: false, clearEmptyDates: true, manual: true, apply: pageKind() === "applicant" });
          }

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

        const isRealTram = panelTramite !== "__ALL__" && panelTramite !== "__UNASSIGNED__";
        if (isRealTram) {
          const matching = getFilteredEntries(panelProvince, panelTramite);
          if (matching.length > 0) {
            const tramKey = `${norm(panelProvince)}|${norm(panelTramite)}`;
            if (!visitedTramites.has(tramKey)) {
              visitedTramites.add(tramKey);
              await selectEntryByIndex(matching[0].idx, { report: true, clearEmptyDates: true, manual: true, apply: true });
            } else {
              const prevIdx = lastActiveByTramite.get(tramKey);
              const restoreIdx = matching.some(m => m.idx === prevIdx)
                ? prevIdx
                : matching.some(m => m.idx === active)
                  ? active
                  : matching[0].idx;
              if (restoreIdx !== active) {
                await selectEntryByIndex(restoreIdx, { report: true, clearEmptyDates: true, manual: true, apply: true });
              }
            }
          }
        }

        if (pageKind() === "procedure" && isRealTram) {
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
        if (
          ev.target.closest("[data-delete-profile]") ||
          ev.target.closest("label.exas-inline-field") ||
          ev.target.closest("input.exas-inline-input")
        ) return;
        const idx = Number(rowEl.dataset.profile);
        await selectEntryByIndex(idx, { report: true, clearEmptyDates: true, manual: true, apply: true });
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

    info.querySelectorAll("[data-delete-profile]").forEach(btn =>
      btn.addEventListener("click", async ev => {
        ev.stopPropagation();
        const idx = Number(btn.dataset.deleteProfile);
        if (profiles.length <= 1) {
          profiles = [{ name: "Profile 1", provincias: "", tramites: "", docType: "NIE", docNumber: "", fullName: "", nationality: "", birthYear: "", cardExpiry: "" }];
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
    const show = ["province", "procedure", "applicant"].includes(pageKind());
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
#exas-v5-panel .exas-entry-row{display:flex!important;align-items:center!important;gap:8px!important;margin:6px 0!important;padding:9px 10px!important;border:1px solid #cbd5e1!important;border-left:3.5px solid #94a3b8!important;border-radius:10px!important;background:#fff!important;cursor:pointer!important;touch-action:manipulation!important;-webkit-tap-highlight-color:rgba(13,148,136,.16)!important;box-shadow:0 1px 3px rgba(15,23,42,.04)!important;transition:all .14s ease!important}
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
        clearManualPause();
        applyProfile({ report: true, manual: true });
        panelHTML();
      });
    }
    updateButtonVisibility();
  }

  function isEditingPanel() {
    const ae = document.activeElement;
    if (!ae) return false;
    if (ae.classList && ae.classList.contains("exas-inline-input")) return true;
    return ["exas-bulk-input", "exas-set-country", "exas-new-birth", "exas-new-expiry"].includes(ae.id);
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
        globalSettings: { defaultCountry: "ANGOLA" }
      });
      profiles = Array.isArray(d.profiles) ? d.profiles : [];
      if (!profiles.length && d.prefs) profiles = [{ ...d.prefs, name: "Profile 1" }];
      active = Math.min(d.activeProfile || 0, Math.max(0, profiles.length - 1));
      profile = profiles[active] || d.prefs || null;
      const rawGs = d.globalSettings || {};
      globalSettings = {
        defaultCountry: typeof rawGs.defaultCountry === "string" ? rawGs.defaultCountry : "ANGOLA"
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

  // Respect manual user changes on province, procedure (Trámite), and applicant pages so
  // dropdowns/radios never snap back, and ignore synthetic events fired by the extension.
  document.addEventListener("change", ev => {
    if (!ev.isTrusted) return;
    const e = ev.target;
    if (!(e instanceof Element) || e.closest("#exas-v5-panel")) return;
    if (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement) {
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

  document.addEventListener("pointerdown", ev => {
    if (!ev.isTrusted) return;
    const t = ev.target;
    if (!(t instanceof Element) || t.closest("#exas-v5-panel")) return;
    const kNow = pageKind();
    if (kNow !== "province" && kNow !== "procedure") return;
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
    if (!ev.isTrusted) return;
    const t = ev.target;
    if (!(t instanceof Element) || t.closest("#exas-v5-panel")) return;
    const kNow = pageKind();
    if (kNow !== "province" && kNow !== "procedure") return;
    const formCtrl = t.closest('input[type="radio"], input[type="checkbox"], select');
    const labelCtrl = t.closest("label");
    const labelTarget = labelCtrl
      ? (labelCtrl.htmlFor ? document.getElementById(labelCtrl.htmlFor) : labelCtrl.querySelector('input[type="radio"], input[type="checkbox"], select'))
      : null;
    if (formCtrl || labelTarget) {
      pausePageForUser(kNow);
    }
  }, true);

  document.addEventListener("keydown", ev => {
    if (!ev.isTrusted) return;
    const e = ev.target;
    if (!(e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement)) return;
    if (e.closest("#exas-v5-panel")) return;
    if (e.disabled || e.readOnly || e.type === "hidden" || e.type === "button" || e.type === "submit") return;
    if (["Tab", "Shift", "Control", "Alt", "Meta", "Escape", "CapsLock", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(ev.key)) return;
    const kNow = pageKind();
    if (kNow === "province" || kNow === "procedure") {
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
    if (kNow === "province" || kNow === "procedure") {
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