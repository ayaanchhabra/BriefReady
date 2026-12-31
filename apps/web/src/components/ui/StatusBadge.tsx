import type { Status } from "@briefready/shared";
import { Badge } from "./Badge";

const labels: Record<Status, string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <Badge tone={status} aria-label={labels[status]}>
      {labels[status]}
    </Badge>
  );
}
