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
      target: { tabId: tab.id },
      func: () => {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0) return "";
        const range = sel.getRangeAt(0);
        const el = document.createElement("div");
        el.appendChild(range.cloneContents());
        return el.innerText;
      },
    });
    if (typeof result === "string" && result.trim()) text = result;
  } catch {
    // Restricted page: fall back to context-menu text.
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
  const origin = sender.origin ?? "";
  const allowed = origin === "http://localhost:5173" || origin === "http://127.0.0.1:5173";
  if (!allowed) {
    sendResponse({ error: "origin" });
    return false;
  }
  if (message?.type !== "BRIEFREADY_PULL" || typeof message.id !== "string") {
    sendResponse({ error: "bad-request" });
    return false;
  }
  const key = `xfer:${message.id}`;
  chrome.storage.session.get(key).then((data) => {
    const text = data[key];
    chrome.storage.session.remove(key);
    sendResponse({ text: typeof text === "string" ? text : null });
  });
  return true;
});
