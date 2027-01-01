import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Modal } from "@/components/ui";
import type { Project } from "@/store";
import { readBy, unclearWords, worthIt } from "./askDeepCheck";
import { useHandover } from "./handover";

/** Passes the message to the AI when our own check is not sure. Asks first, unless the visitor chose "always". */
export function DeepCheck({ p }: { p: Project }) {
  const [params, setParams] = useSearchParams();
  const wanted = params.get("ai");
  const h = useHandover();
  const [asking, setAsking] = useState<string | null>(null);
  const step = h.projectId === p.id ? h.step : "idle";
  const working = step === "busy" || step === "waiting";
  const messages = readBy(p);
  const unread = messages.filter((m) => !p.deep?.messageIds.includes(m.id)).length;
  const words = unclearWords(p);

  useEffect(() => {
    if (!wanted) return;
    setParams({}, { replace: true });
    if (useHandover.getState().always) void useHandover.getState().send(p);
    else setAsking(wanted);
  }, [wanted, p, setParams]);

  function agree(always: boolean) {
    if (always) h.setAlways(true);
    setAsking(null);
    void h.send(p);
  }

  const ask = () => (h.always ? void h.send(p) : setAsking("button"));
  const why = words.length ? `${words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0]} ${words.length > 1 ? "are" : "is"} unclear to me` : "I am not sure I understood everything";

  return (
    <div className={`rounded-2xl border p-4 text-sm ${working ? "border-accent" : "border-line"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-60 items-start gap-2">
          <Sparkles size={18} className={`mt-0.5 shrink-0 text-accent ${step === "busy" ? "motion-safe:animate-pulse" : ""}`} aria-hidden />
          <p className="min-w-0 break-words">
            {step === "busy" ? <span role="status"><strong>{why[0].toUpperCase() + why.slice(1)}, so I passed this to the AI.</strong> It is doing the heavy work now. This can take up to 30 seconds. You can keep reading.</span>
              : step === "waiting" ? <span><strong>The free AI is busy.</strong> I will try again in {h.seconds} seconds. You can keep working.</span>
                : step === "done" ? <span role="status">{h.text}</span>
                  : p.deep ? unread ? `The AI has not read ${unread} newer message${unread > 1 ? "s" : ""}.` : "The AI has read every message. Points that only the AI found are marked Unclear."
                    : words.length || worthIt(p) ? `${why[0].toUpperCase() + why.slice(1)}. The AI can take a deeper look.` : "Want a second reading? The AI can take a deeper look."}
          </p>
        </div>
        {step === "waiting" ? <Button variant="secondary" onClick={h.stop}>Stop waiting</Button>
          : <Button variant="secondary" disabled={working} onClick={ask}>{p.deep ? "Run Deep Check again" : "Deep Check"}</Button>}
      </div>
      {step === "error" ? <p role="alert" className="mt-2 text-[var(--danger)]">{h.text} Your Quick Check result is still here and still works.</p> : null}
      {h.always ? <p className="mt-2 text-xs text-muted">Unclear messages go to the AI automatically. <button className="underline hover:text-ink" onClick={() => h.setAlways(false)}>Ask me first instead</button></p> : null}
      <Modal open={!!asking} title={asking === "unclear" ? "Some of this is unclear to me" : "Send this text to an AI service?"} onClose={() => setAsking(null)}>
        <div className="space-y-3 text-sm">
          {asking === "unclear" ? <p className="break-words text-base">{why[0].toUpperCase() + why.slice(1)}. Shall I pass it to the AI? It does the heavy work and looks deeper.</p> : null}
          <p>This sends {messages.length === 1 ? "the client message" : `all ${messages.length} client messages`} to Groq, an external AI service. Groq says it does not normally keep the text, but it may store it for up to 30 days to fix errors or check for abuse.</p>
          <p>Do not continue if the messages contain passwords, private data or anything confidential.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => agree(false)}>Yes, send it</Button>
            <Button variant="secondary" onClick={() => agree(true)}>Yes, and always do this</Button>
            <Button variant="secondary" onClick={() => setAsking(null)}>No, keep it on my device</Button>
          </div>
          <p className="text-xs text-muted">“Always” also sends your later messages when something is unclear. You can turn it off on this page.</p>
        </div>
      </Modal>
    </div>
  );
}
