import type { ReactNode } from "react";
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from "react-router-dom";
import { AppLayout, ToastProvider } from "../components/ui";
import { AccuracyPage } from "../features/accuracy/AccuracyPage";
import { AnalysisPage } from "../features/analysis/AnalysisPage";
import { BriefPage } from "../features/brief/BriefPage";
import { ExtensionGuidePage } from "../features/landing/ExtensionGuidePage";
import { HomePage } from "../features/home/HomePage";
import { LandingPage } from "../features/landing/LandingPage";
import { personCPages } from "../features/literal-build/pages";
import { ScopePage } from "../features/scope/ScopePage";
import { useBrief } from "../store";

const Wide = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto max-w-7xl px-4 py-8">{children}</div>
);

/** These pages open together once a message was analysed. Links for a client carry their data after the #. */
function NeedsProject() {
  const project = useBrief((s) => !!s.project);
  const { pathname, hash } = useLocation();
  const linked = hash.length > 1 && (pathname === "/checkin" || pathname === "/expectations");
  return project || linked ? <Outlet /> : <Navigate to="/start" replace />;
}

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/start", element: <LandingPage /> },
      { path: "/extension", element: <ExtensionGuidePage /> },
      { path: "/accuracy", element: <AccuracyPage /> },
      {
        element: <NeedsProject />,
        children: [
          { path: "/analysis", element: <AnalysisPage /> },
          ...Object.entries(personCPages).map(([path, element]) => ({ path, element })),
          { path: "/brief", element: <Wide><BriefPage /></Wide> },
          { path: "/scope", element: <Wide><ScopePage /></Wide> },
        ],
      },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);

export default function AppRouter() {
  return (
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  );
}
