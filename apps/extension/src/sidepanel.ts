import { SITE } from "./site";
import { findVagueMatches, otherScript, previewAnalyze, unread, type AnalysisResult } from "@briefready/shared";

/** Longer messages are still handed over in full. Only this panel stops here. */
const LIMIT = 20000;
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

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    banner(done);
  } catch {
    banner("Copy failed. Select the text and copy it yourself.", true);
  }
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
  const whole = text;
  text = text.slice(0, LIMIT);
  banner(whole.length > LIMIT ? `This message is very long. Only the first ${LIMIT.toLocaleString("en-US")} characters are checked here. Open the full brief to check all of it.` : "Quick Check finished. Deep Check is only on the website.");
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
    li.textContent = `${req.status === "confirmed" && req.category === "exclusion" ? "left out" : req.status}: ${req.title}. ${quote}`;
    itemsEl.append(li);
  }
  const skipped = unread(messages, result.requirements).map((u) => `“${u.quote}”`);
  const notes = [...(otherScript(text) ? ["Part of this message is in a script we cannot read, such as Hindi."] : []), ...(skipped.length ? [`Not understood: ${skipped.join(", ")}`] : [])];
  for (const note of notes) {
    const li = document.createElement("li");
    li.className = "item";
    li.textContent = note;
    itemsEl.append(li);
  }
  questionsEl.replaceChildren();
  for (const q of result.questions.slice(0, 5)) {
    const li = document.createElement("li");
    li.textContent = q.text;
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

// Results of the old text would be wrong for the new one.
source.addEventListener("input", () => {
  itemsEl.replaceChildren();
  questionsEl.replaceChildren();
  countsEl.hidden = true;
  renderPlainPreview("");
  banner("The text changed. Run Quick Check again.");
});

document.getElementById("copy-msg")!.addEventListener("click", async () => {
  await copy(source.value, "Message copied. Paste it on the BriefReady website if Open full brief does not work.");
});

document.getElementById("copy-q")!.addEventListener("click", async () => {
  const lines = [...questionsEl.querySelectorAll("li")].map((li, i) => `${i + 1}. ${li.textContent}`).join("\n");
  if (lines) await copy(lines, "Questions copied.");
  else banner("There are no questions to copy yet.", true);
});

document.getElementById("open")!.addEventListener("click", () => {
  const text = source.value;
  if (!text.trim()) {
    banner("Paste a client message first.", true);
    return;
  }
  chrome.runtime.sendMessage({ type: "BRIEFREADY_STORE", text }, (res) => {
    if (chrome.runtime.lastError || !res?.id) {
      banner("Could not hand off to the website. Copy the message and paste it on BriefReady.", true);
      return;
    }
    chrome.tabs.create({ url: `${SITE}/?ext=${encodeURIComponent(res.id)}` });
  });
});
