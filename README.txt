Cita Previa Extranjería – V9.1

Provincia › Trámite › NIE & Name workflow:
- Add multiple NIE/DNI/Passport and Full Name entries organized under a Provincia and Trámite (either from the extension popup or directly inside the floating page panel via "+ Add NIE / Name").
- In the floating page panel:
  1. Select a Provincia (synced with the Provincia page dropdown and remembered across pages).
  2. Pick one of the saved Trámites under that Provincia.
  3. View all saved NIE & Name entries for that Provincia + Trámite, and tap any entry to immediately select and fill its Document Type, Document Number, Full Name, and Nationality on the page.
- On the Procedure page, the extension automatically prioritizes the last selected Trámite when filling the trámite dropdown.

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
