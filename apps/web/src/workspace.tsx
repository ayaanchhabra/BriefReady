import { analyze } from "@briefready/nlp-engine";
import { useEffect, type ReactNode } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { mount } from "./app/mount";
import { closeTo } from "./app/pages";
import { AnalysisPage } from "./features/analysis/AnalysisPage";
import { BriefPage } from "./features/brief/BriefPage";
import { personCPages } from "./features/literal-build/pages";
import { ScopePage } from "./features/scope/ScopePage";
import { configureStore, useBrief } from "./store";

const Wide = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto max-w-7xl px-4 py-8">{children}</div>
);

/** These pages open together once a message was analysed. Links for a client carry their data after the #. */
function NeedsProject() {
  const project = useBrief((s) => !!s.project);
  const { pathname, hash } = useLocation();
  const open = project || (hash.length > 1 && (pathname === "/checkin" || pathname === "/expectations"));
  useEffect(() => { if (!open) closeTo("/start"); }, [open]);
  return open ? <Outlet /> : null;
}

configureStore({ analyze });
mount([
  {
    element: <NeedsProject />,
    children: [
      { path: "/analysis", element: <AnalysisPage /> },
      ...Object.entries(personCPages).map(([path, element]) => ({ path, element })),
      { path: "/brief", element: <Wide><BriefPage /></Wide> },
      { path: "/scope", element: <Wide><ScopePage /></Wide> },
    ],
  },
]);
