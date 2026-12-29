Cita Previa Extranjería – V9.1

Bulk Paste & Provincia › Trámite › Radio Applicant workflow:
- Use "Bulk Paste List" (in either the floating page panel or the extension popup) to paste many entries at once in `Provincia,Tramite,NIE,Name` format.
  - Supports multi-line CSV, Excel/Sheets tabs, AND single-line pasted text without newlines.
  - Automatically splits entries by Provincia & Trámite, detects NIE/DNI/Passport types, and updates duplicate NIE/DNI records instead of creating duplicates.
- In the floating page panel:
  1. Tap a Provincia button (e.g., BARCELONA, ALICANTE, NAVARRA, ALMERIA).
  2. Tap a Trámite button saved under that Provincia (auto-selected when only one exists).
  3. All saved applicants appear with radio buttons — tap any row/radio button to select it and immediately fill Document Type, Document Number, Full Name, and Nationality on the page.

Applicant data validation:
- NIE: only X/Y/Z + 7 digits + final letter (example: Z2132963V).
- DNI: only 8 digits + final letter (example: 27336736J).
- Passport: accepts another non-empty sequence, but rejects values matching NIE or DNI patterns.
- Full name: fills only a plausible human name containing at least two letter-based words; rejects exact saved province/office/trámite values and common administrative labels.
- Profile button is visible only on Provincia and Applicant/NIE pages.
- Uppercase is preserved.

Install in Kiwi / Chrome: extract the folder, remove/disable previous version, open chrome://extensions > Load unpacked and select this folder. Reload the Cita Previa tab.

Web preview (AI Studio):
- Run `npm run dev` to launch the interactive workbench on port 3000 with the live extension popup and simulated Provincia / Procedure / Applicant pages powered directly by the real `content.js`.

Please verify the document number and name before pressing Aceptar. The extension does not submit or book an appointment.
