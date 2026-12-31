import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Modal } from "@/components/ui";
import { useBrief, type Project } from "@/store";
import { askDeepCheck, readBy, worthIt } from "./askDeepCheck";

export function DeepCheck({ p }: { p: Project }) {
  const [params, setParams] = useSearchParams();
  const [asking, setAsking] = useState(params.get("deep") === "1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messages = readBy(p);
  const unread = messages.filter((m) => !p.deep?.messageIds.includes(m.id)).length;

  function close() {
    setAsking(false);
    if (params.has("deep")) setParams({}, { replace: true });
  }

  async function run() {
    close();
    setBusy(true);
    setError(null);
    try {
      const result = await askDeepCheck(messages, p.projectType);
      // The answer belongs to this project only, even if another one was opened while waiting.
      if (useBrief.getState().project?.id === p.id) useBrief.getState().addDeepCheck(result, messages.map((m) => m.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-line p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1">
          {busy ? <span role="status">Deep Check is reading the messages. This can take up to 30 seconds.</span>
            : p.deep ? unread ? `Deep Check has not read ${unread} newer message${unread > 1 ? "s" : ""}.` : "Deep Check has read every message. Points that only the AI found are marked Unclear."
              : worthIt(p) ? "This request is long or mixed. A Deep Check by an AI service may find more." : "Want a second reading? A Deep Check uses an AI service."}
        </p>
        <Button variant="secondary" disabled={busy} onClick={() => setAsking(true)}>{p.deep ? "Run Deep Check again" : "Deep Check"}</Button>
      </div>
      {error ? <p role="alert" className="mt-2 text-[var(--danger)]">{error} Your Quick Check result is still here and still works.</p> : null}
      <Modal open={asking} title="Send this text to an AI service?" onClose={close}>
        <div className="space-y-3 text-sm">
          <p>Deep Check sends {messages.length === 1 ? "the client message" : `all ${messages.length} client messages`} to Groq, an external AI service. Groq says it does not normally keep the text, but it may store it for up to 30 days to fix errors or check for abuse.</p>
          <p>Do not continue if the messages contain passwords, private data or anything confidential.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={run}>I agree, send it</Button>
            <Button variant="secondary" onClick={close}>Stay with Quick Check</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
