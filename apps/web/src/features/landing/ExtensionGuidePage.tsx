import { Download } from "lucide-react";
import { Card } from "@/components/ui";

export function ExtensionGuidePage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="font-display text-4xl">Chrome extension</h1>
      <p className="mt-3 text-muted">Check a client message without leaving Gmail or WhatsApp Web. The website works fully without it.</p>
      <a href="/briefready-extension.zip" download className="mt-5 inline-flex items-center gap-2 rounded-xl bg-strong px-4 py-2 text-sm font-medium text-[#fff]">
        <Download size={16} aria-hidden /> Download the extension
      </a>
      <Card className="mt-6 space-y-3 text-sm">
        <h2 className="font-display text-xl">Install it</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Download the ZIP, right-click it and choose Extract All.</li>
          <li>Open chrome://extensions in Chrome on a computer.</li>
          <li>Turn on Developer mode.</li>
          <li>Choose Load unpacked and pick the extracted briefready-extension folder, the one with manifest.json in it.</li>
          <li>Reload any Gmail or WhatsApp Web tab that was already open.</li>
        </ol>
        <h2 className="font-display text-xl">Use it</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Select a client message.</li>
          <li>Right-click it and choose Check with BriefReady.</li>
          <li>Copy the questions, or choose Open full brief to continue here.</li>
        </ol>
        <p>
          The side panel runs Quick Check only and holds no API key. Open full brief sends this site a one-time ID. The message itself is never in the web address.
        </p>
        <p className="text-muted">
          It reads only the text you selected, and only after you click. It never scans pages, never sends messages, and forgets the text when Chrome closes.
        </p>
      </Card>
    </div>
  );
}
