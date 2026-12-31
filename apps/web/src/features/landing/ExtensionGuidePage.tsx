import { Card } from "@/components/ui";

export function ExtensionGuidePage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="font-display text-4xl">Chrome extension</h1>
      <p className="mt-3 text-muted">
        Load BriefReady in Chrome developer mode. Store review can take time, so this is the judged delivery path.
      </p>
      <Card className="mt-6 space-y-3 text-sm">
        <ol className="list-decimal space-y-2 pl-5">
          <li>Open Chrome and go to chrome://extensions</li>
          <li>Turn on Developer mode</li>
          <li>Click Load unpacked and select the apps/extension/dist folder (or unzip briefready-extension.zip)</li>
          <li>Select a client message on Gmail or WhatsApp Web</li>
          <li>Right-click → Check with BriefReady</li>
        </ol>
        <p>
          The side panel runs Quick Check only. It never holds an API key. Open full brief stores the message under a one-time ID and opens this site with that ID in the URL — not the message text.
        </p>
        <p className="text-muted">
          Permissions used: contextMenus, sidePanel, storage, activeTab, scripting. The extension does not request access to all websites, does not scan in the background, and does not keep text after the browser session unless you save it here.
        </p>
      </Card>
    </div>
  );
}
