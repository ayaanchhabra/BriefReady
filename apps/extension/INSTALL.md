# BriefReady Chrome extension (developer mode)

1. Build: from the repo root, `pnpm --filter @briefready/extension build` (or unzip `briefready-extension.zip`).
2. Open Chrome → `chrome://extensions` → enable **Developer mode**.
3. **Load unpacked** → choose `apps/extension/dist`.
4. Select a client message (Gmail or WhatsApp Web) → right-click **Check with BriefReady**.

The side panel runs **Quick Check only** (no API keys). If **Open full brief** cannot hand the text to the website, use **Copy message** and paste it on the site.

The extension does not scan pages in the background, does not read anything beyond your selection (or what you paste), and does not send or edit messages.
