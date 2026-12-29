Tayyab · Cita Previa Extranjería – V9.1

Features:
- Compact floating button on the page labeled "Tayyab".
- Quick Paste Data field (always visible in both popup and floating panel): paste `Provincia,Tramite,NIE,Name` (plus optional `Año nacimiento` and `Fecha caducidad`, with or without newlines) to automatically split and save all entries immediately.
- Button-based navigation in the panel:
  1. Tap a Provincia button (e.g., BARCELONA, ALICANTE, ALMERIA, NAVARRA).
  2. Tap a Trámite button saved under that Provincia.
  3. All saved applicants appear with radio buttons — tap any entry to select and fill Document Type, Document Number, Full Name, Año de nacimiento (aaaa), Fecha de Caducidad de tu tarjeta actual (dd/mm/aaaa), and Nationality.
- Preferred Office auto-selection (after Solicitar Cita):
  - Enter office names in priority order (e.g. `rambla, igualada, vilafranca, vilanova, cualquier`).
  - Matches any listed office in priority order; if none match and `cualquier` is listed, picks any available office. Without `cualquier`, it waits.
  - When an office matches (and the checkbox is enabled), clicks `Siguiente` once automatically.
- Phone & Email auto-fill (single combined field):
  - Paste multiple phone numbers and email addresses together into one field (comma, space, or line separated). It automatically separates and saves them as removable phone/email lists.
  - On opening the phone/email page, it immediately picks a saved phone and email automatically, fills BOTH email fields with the same email, pastes the phone number, waits 300ms to remove the last 3 digits, then after 300ms re-types those same 3 digits.
  - Never clicks `Siguiente` on the phone/email page.

Applicant data validation:
- NIE: only X/Y/Z + 7 digits + final letter (example: Z2132963V).
- DNI: only 8 digits + final letter (example: 27336736J).
- Passport: accepts another non-empty sequence, but rejects values matching NIE or DNI patterns.
- Full name: fills only a plausible human name containing at least two letter-based words; rejects exact saved province/office/trámite values and common administrative labels.

Install in Kiwi / Chrome: extract the folder, remove/disable previous version, open chrome://extensions > Load unpacked and select this folder. Reload the Cita Previa tab.

Web preview (AI Studio):
- Run `npm run dev` to launch the interactive workbench on port 3000 with live simulated Provincia, Procedure, Office, Applicant/NIE, and Phone/Email pages powered directly by the real `content.js`.

Please verify every detail before confirming an appointment. The extension does not bypass CAPTCHA or book appointments.
