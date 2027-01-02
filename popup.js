const fields = ["name", "provincias", "tramites", "docType", "docNumber", "fullName", "birthYear", "cardExpiry", "nationality"];
const $ = id => document.getElementById(id);

let profiles = [];
let active = 0;
let selectedProvFilter = "__ALL__";
let selectedTramFilter = "__ALL__";
let globalSettings = {
  defaultCountry: "ANGOLA"
};

const blank = () => ({
  name: "Profile 1",
  provincias: "",
  tramites: "",
  docType: "NIE",
  docNumber: "",
  fullName: "",
  birthYear: "",
  cardExpiry: "",
  nationality: ""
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
  let m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
  if (m) return `${m[3].padStart(2, "0")}/${m[2].padStart(2, "0")}/${m[1]}`;
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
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

function extractFromUnlabeledText(rawChunk, rec) {
  let text = String(rawChunk || "").trim();
  if (!text) return;

  text = text.replace(/https?:\/\/\S+/gi, " ").replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, " ");
  text = text.replace(/(?:^|[\s,;|])\+?(?:\d[\s\-().]?){9,15}(?=$|[\s,;|])/g, match => {
    const clean = match.replace(/[\s,;|]/g, "");
    if (validExpiry(clean)) return match;
    return " ";
  });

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

  let work = text;

  work = work.replace(/\b(\d{4}[\/\-.]\d{1,2}[\/\-.]\d{1,2}|\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4})\b/g, m => {
    if (validExpiry(m)) {
      const cls = classifyDate(m);
      if (cls?.kind === "birthYear" && !rec.birthYear) rec.birthYear = cls.value;
      else if (!rec.cardExpiry) rec.cardExpiry = normalizeExpiry(m);
      return " ";
    }
    return m;
  });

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

  const nowYr = new Date().getFullYear();
  work = work.replace(/\b((?:19|20)\d{2})\b/g, m => {
    const yr = Number(m);
    if (!rec.birthYear && yr >= 1920 && yr <= nowYr) {
      rec.birthYear = m;
      return " ";
    }
    return m;
  });

  if (!rec.tramites) {
    const tramMatch = work.match(/(?:polic[ií]a[\s\-]+)?(?:toma\s+de\s+huellas|recogida(?:\s+de\s+(?:la\s+)?tie)?|expedici[oó]n(?:\s+de\s+tarjeta(?:\s+de\s+identidad(?:\s+de\s+extranjero)?)?)?|renovaci[oó]n(?:\s+de\s+residencia)?|pr[oó]rroga(?:\s+de\s+estancia)?|arraigo(?:\s+(?:social|laboral|familiar|para\s+la\s+formaci[oó]n))?|asignaci[oó]n(?:\s+de\s+nie)?|certificados?(?:\s+de\s+(?:residente|no\s+residente|registro))?|reagrupaci[oó]n(?:\s+familiar)?|carta\s+de\s+invitaci[oó]n|autorizaci[oó]n(?:\s+de\s+regreso)?|larga\s+duraci[oó]n|familiar\s+de\s+ciudadano(?:\s+de\s+la\s+ue)?|duplicado|canje(?:\s+de\s+permiso)?|huellas|asilo|nacionalidad)/i);
    if (tramMatch) {
      rec.tramites = upper(tramMatch[0].trim());
      work = work.replace(tramMatch[0], " ");
    }
  }

  if (!rec.provincias) {
    const pHit = findProvinceOrCityInText(work);
    if (pHit) {
      rec.provincias = pHit.prov;
      const words = work.split(/\s+/).filter(Boolean);
      const matchWords = pHit.matched.split(/\s+/);
      for (let i = 0; i <= words.length - matchWords.length; i++) {
        const sliceNorm = norm(words.slice(i, i + matchWords.length).join(" "));
        if (sliceNorm === pHit.matched) {
          words.splice(i, matchWords.length);
          break;
        }
      }
      work = words.join(" ");
    }
  }

  const cleanedLeft = work.replace(/[–—\-_=•:;,|]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleanedLeft) return;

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
    const segments = /[|;]/.test(line) ? line.split(/[|;]+/).map(s => s.trim()).filter(Boolean) : [line];
    for (const seg of segments) {
      const pair = stripLabeledPrefix(seg);
      if (pair) {
        if (pair.kind === "ignore") continue;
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

  const labeledLines = text.split("\n").filter(l => {
    const p = stripLabeledPrefix(l.replace(/^[\s•▪*\-]+/, ""));
    return p && p.kind !== "ignore";
  });
  const hasInlineLabeled = /[|;][^|\n;]*[:=]/.test(text);
  if (labeledLines.length >= 1 || hasInlineLabeled) {
    const labeled = parseLabeledBlocks(text, defaultProv, defaultTram);
    if (labeled.length > 0) return labeled;
  }

  const csvText = text
    .replace(/\t+/g, ",")
    .replace(
      /^\s*(?:provincia|ciudad|city)\s*,\s*tr[aá]mite\s*,\s*(?:nie|dni|doc(?:ument)?|document\s*number|pasaporte|passport)(?:\s*\/\s*(?:nie|dni|pasaporte|passport))?\s*,\s*(?:full\s*)?(?:name|nombre)(?:\s*,\s*(?:passport\s*name|date\s*of\s*birth|dob|nacimiento|birth\s*year|a[ñn]o(?:\s*de\s*nacimiento)?|expiry(?:\s*date)?|card\s*expiry|fecha(?:\s*de)?\s*caducidad|caducidad|ciudad|office|oficina|nationality|nacionalidad|pa[ií]s|phone|tel[eé]fono|email))*\s*/i,
      ""
    );
  const normCsv = !csvText.includes(",") && csvText.includes(";") ? csvText.replace(/;/g, ",") : csvText;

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
    const firstLooksStandard = validCsv.length > 0 && !validExpiry(validCsv[0].fullName) && !/^(?:19|20)\d{2}$/.test(validCsv[0].fullName) && !resolveProvinceOrCityExact(validCsv[0].fullName) && !TRAMITE_KEYWORD_RE.test(validCsv[0].fullName);
    if (firstLooksStandard) {
      return validCsv.map(finalizeRec);
    }
  }

  const smart = parseSmartFreeText(text, defaultProv, defaultTram);
  if (smart.length > 0) return smart;

  return [];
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
  const known = [...lines(p?.provincias), ...lines(p?.tramites)].map(norm);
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

function writeGlobalSettings() {
  if ($("defaultCountry")) $("defaultCountry").value = typeof globalSettings.defaultCountry === "string" ? globalSettings.defaultCountry : "ANGOLA";
}

function saveCountrySettings() {
  globalSettings = {
    defaultCountry: $("defaultCountry") ? upper(($("defaultCountry").value ?? "").trim()) : (globalSettings.defaultCountry ?? "ANGOLA")
  };
  persist("Default País setting saved.", { globalSettings });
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
for (const id of ["profileName", "provincias", "tramites", "docNumber", "fullName", "birthYear", "cardExpiry", "nationality"]) {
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
        nationality: item.nationality || profiles[existingIdx].nationality,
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

$("saveSettings").addEventListener("click", () => {
  saveCountrySettings();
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
    globalSettings: { defaultCountry: "ANGOLA" }
  },
  d => {
    profiles = Array.isArray(d.profiles) ? d.profiles : [];
    if (!profiles.length && d.prefs) {
      profiles = [{ ...blank(), ...d.prefs, name: "Profile 1" }];
    }
    if (!profiles.length) profiles = [blank()];
    active = Math.min(d.activeProfile || 0, profiles.length - 1);
    const rawGs = d.globalSettings || {};
    globalSettings = {
      defaultCountry: typeof rawGs.defaultCountry === "string" ? rawGs.defaultCountry : "ANGOLA"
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
    globalSettings = {
      defaultCountry: typeof rawGs.defaultCountry === "string" ? rawGs.defaultCountry : "ANGOLA"
    };
    writeGlobalSettings();
  }
});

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
