import { Link as RouterLink, useLocation, type LinkProps } from "react-router-dom";
import { pageOf } from "@/app/pages";

/** A link that knows the three HTML pages. Another page opens as a new document. */
export function Link({ to, ...props }: LinkProps & { to: string }) {
  const from = pageOf(useLocation().pathname), target = pageOf(to);
  // The workspace counts as one page, so the browser's Back button leaves it and returns to Start.
  return <RouterLink to={to} reloadDocument={from !== target} replace={from === "workspace" && target === "workspace"} {...props} />;
}
