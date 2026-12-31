# BriefReady Chrome extension

## Install it

1. Open https://brief-ready-web-ecru.vercel.app/extension and choose **Download the extension**.
2. Right-click the ZIP and choose **Extract All**.
3. Open `chrome://extensions` in Chrome (116 or newer) and turn on **Developer mode**.
4. Choose **Load unpacked** and pick the extracted `briefready-extension` folder, the one with `manifest.json` in it.
5. Reload any Gmail or WhatsApp Web tab that was already open.

## Use it

Select a client message, right-click and choose **Check with BriefReady**. The side panel runs a Quick Check. Copy the questions, or choose **Open full brief** to continue on the website. If the website does not receive the text, use **Copy message** and paste it there.

## Work on it

`pnpm --filter @briefready/extension build` creates `apps/extension/dist` and the ZIP. `pnpm --filter @briefready/extension dev` rebuilds on every change and opens `http://localhost:5173` instead of the live site.

## Privacy

It reads only the text you selected, and only after you click. It never scans pages, never sends or edits messages, and holds no API key. Text is forgotten when Chrome closes.
