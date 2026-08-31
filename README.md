# WhatsApp Outreach V3

A browser-based outreach tool for local-business leads. It does **not** use the WhatsApp
Business API and does **not** send messages automatically. It generates `wa.me` links that
open WhatsApp with a personalized message pre-filled — you press **Send** yourself.

## Getting started

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually `http://localhost:5173`).

To build a production bundle:

```bash
npm run build
npm run preview
```

## How it works

1. **Upload** an Excel (`.xlsx` / `.xls`) or CSV file of leads.
2. The app **auto-detects** the business-name and phone-number columns (case-insensitively).
   If detection fails, pick the columns yourself from the dropdowns shown.
3. Phone numbers are **cleaned and normalized** into `91XXXXXXXXXX` form. Numbers whose
   10-digit local part doesn't start with 6, 7, 8, or 9 are marked **Invalid** and can't be
   selected or messaged.
4. **Duplicate** phone numbers (in any format) are skipped on import.
5. Edit the **Service** field and the **message template** — `{{name}}` and `{{service}}`
   are replaced live, with a WhatsApp-style preview.
6. Select up to **5 leads** (checkboxes, or the "Select 5" shortcut) and click **Send N
   Leads**. After you confirm, WhatsApp opens in a new tab for each lead (staggered by
   500ms) with the personalized message already filled in.
7. **You press Send inside WhatsApp yourself.** The app cannot detect whether a message was
   actually sent — it only knows a chat was *opened*. Once you've sent it, come back and
   click **Mark Sent**.
8. Track progress with the **Total / Ready / Opened / Sent** counters, search, and filters.

## Project structure

```text
whatsapp-outreach-v3/
├── package.json
├── index.html
├── vite.config.js
├── src/
│   ├── main.jsx      # entry point
│   ├── App.jsx        # application UI and state
│   ├── utils.js        # phone normalization, column detection, message helpers
│   └── styles.css     # design system + layout
└── README.md
```

## Notes

- No backend, no database, no authentication — everything lives in browser state for this
  version. Refreshing the page clears imported leads.
- No WhatsApp API of any kind is used; only manually-opened `wa.me` links.
- Built with React, Vite, `lucide-react`, and `xlsx`.
