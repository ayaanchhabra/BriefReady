import { useToast } from "@/components/ui";
import { useBrief } from "@/store";

/** Runs a change and offers to take it back for ten seconds. */
export function useUndo() {
  const toast = useToast();
  return (text: string, change: () => void) => {
    const before = useBrief.getState().project;
    change();
    const after = useBrief.getState().project;
    if (!before || !after || before === after) return;
    toast(text, () => { if (!useBrief.getState().takeBack(before, after)) toast("Something else changed since then, so this cannot be undone here."); });
  };
}
