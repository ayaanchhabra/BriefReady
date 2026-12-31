import { findVagueMatches, previewAnalyze, type AnalysisResult } from "@briefready/shared";

const SITE = "http://localhost:5173";
const source = document.getElementById("source") as HTMLTextAreaElement;
const statusEl = document.getElementById("status") as HTMLElement;
const itemsEl = document.getElementById("items") as HTMLElement;
const questionsEl = document.getElementById("questions") as HTMLElement;
const countsEl = document.getElementById("counts") as HTMLElement;
const previewEl = document.getElementById("preview") as HTMLElement;

function banner(text: string, error = false) {
  statusEl.hidden = !text;
  statusEl.textContent = text;
  statusEl.classList.toggle("error", error);
}

function renderPlainPreview(text: string) {
  previewEl.hidden = !text;
  previewEl.textContent = "";
  const matches = findVagueMatches(text);
  let cursor = 0;
  for (const m of matches) {
    previewEl.append(text.slice(cursor, m.start));
    const mark = document.createElement("mark");
    mark.textContent = text.slice(m.start, m.end);
    previewEl.append(mark);
    cursor = m.end;
  }
  previewEl.append(text.slice(cursor));
}

function run(text: string) {
  if (!text.trim()) {
    banner("No text selected. Paste the message below, then run Quick Check.", true);
    itemsEl.replaceChildren();
    questionsEl.replaceChildren();
    countsEl.hidden = true;
    renderPlainPreview("");
    return;
  }
  banner("Quick Check finished. Deep Check is only on the website.");
  const messages = [{ id: "msg-original", kind: "original" as const, order: 0, text, createdAt: new Date().toISOString() }];
  const result: AnalysisResult = previewAnalyze(messages, { mode: "quick" });
  const confirmed = result.requirements.filter((r) => r.status === "confirmed");
  const unclear = result.requirements.filter((r) => r.status === "unclear");
  const missing = result.requirements.filter((r) => r.status === "missing");
  countsEl.hidden = false;
  countsEl.textContent = `${confirmed.length} confirmed · ${unclear.length} unclear · ${missing.length} missing`;
  renderPlainPreview(text);
  itemsEl.replaceChildren();
  for (const req of [...confirmed, ...unclear, ...missing]) {
    const li = document.createElement("li");
    li.className = "item";
    const quote = req.quote ? `Source: “${req.quote}”` : "To be confirmed";
    li.textContent = `${req.status}: ${req.title}. ${quote}`;
    itemsEl.append(li);
  }
  questionsEl.replaceChildren();
  for (const q of result.questions.slice(0, 5)) {
    const li = document.createElement("li");
    li.textContent = `[${q.priority}] ${q.text}`;
    questionsEl.append(li);
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "BRIEFREADY_SELECTION" && typeof msg.text === "string") {
    source.value = msg.text;
    run(msg.text);
  }
});

chrome.storage.session.get(["pendingText", "pendingError"]).then((data) => {
  if (typeof data.pendingText === "string" && data.pendingText) {
    source.value = data.pendingText;
    run(data.pendingText);
  } else if (data.pendingError === "no-selection") {
    banner("Nothing was selected. Paste the client message here.", true);
  }
});

document.getElementById("analyse")!.addEventListener("click", () => run(source.value));

document.getElementById("copy-msg")!.addEventListener("click", async () => {
  await navigator.clipboard.writeText(source.value);
  banner("Message copied. If Open full brief fails, paste it on the website.");
});

document.getElementById("copy-q")!.addEventListener("click", async () => {
  const lines = [...questionsEl.querySelectorAll("li")].map((li, i) => `${i + 1}. ${li.textContent}`).join("\n");
  await navigator.clipboard.writeText(lines || "No questions yet.");
  banner("Questions copied.");
});

document.getElementById("open")!.addEventListener("click", () => {
  const text = source.value;
  chrome.runtime.sendMessage({ type: "BRIEFREADY_STORE", text }, (res) => {
    if (chrome.runtime.lastError || !res?.id) {
      banner("Could not hand off to the website. Copy the message and paste it on BriefReady.", true);
      return;
    }
    chrome.tabs.create({ url: `${SITE}/?ext=${encodeURIComponent(res.id)}` });
  });
});
