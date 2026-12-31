import { SITES } from "./site";

const MENU_ID = "briefready-check";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: "Check with BriefReady",
    contexts: ["selection", "page"],
  });
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab?.id) return;
  await chrome.sidePanel.open({ tabId: tab.id });
  // Preserve paragraph and line-break structure from the selected message.
  let text = (info.selectionText ?? "").replace(/\r\n?/g, "\n").trim();
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id, ...(info.frameId ? { frameIds: [info.frameId] } : {}) },
      // Reads the selection as Chrome shows it, so line breaks stay.
      func: () => window.getSelection()?.toString() ?? "",
    });
    if (typeof result === "string" && result.trim()) text = result.replace(/\r\n?/g, "\n").trim();
  } catch {
    // Restricted page: keep the text from the menu click.
  }
  await chrome.storage.session.set({ pendingText: text, pendingError: text ? null : "no-selection" });
  chrome.runtime.sendMessage({ type: "BRIEFREADY_SELECTION", text }).catch(() => undefined);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "BRIEFREADY_STORE") {
    const id = crypto.randomUUID();
    chrome.storage.session.set({ [`xfer:${id}`]: message.text }).then(() => sendResponse({ id }));
    return true;
  }
  return false;
});

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  if (!SITES.includes(sender.origin ?? "")) {
    sendResponse({ error: "origin" });
    return false;
  }
  if (message?.type !== "BRIEFREADY_PULL" || typeof message.id !== "string") {
    sendResponse({ error: "bad-request" });
    return false;
  }
  const key = `xfer:${message.id}`;
  chrome.storage.session.get(key).then(async (data) => {
    const text = data[key];
    // Delete first, so the same ID never works twice.
    await chrome.storage.session.remove(key);
    sendResponse({ text: typeof text === "string" ? text : null });
  });
  return true;
});
