import type { ReactNode } from "react";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import { AppLayout, ToastProvider } from "../components/ui";
import { AccuracyPage } from "../features/accuracy/AccuracyPage";
import { AnalysisPage } from "../features/analysis/AnalysisPage";
import { BriefPage } from "../features/brief/BriefPage";
import { ExtensionGuidePage } from "../features/landing/ExtensionGuidePage";
import { LandingPage } from "../features/landing/LandingPage";
import { personCPages } from "../features/literal-build/pages";
import { ScopePage } from "../features/scope/ScopePage";

/** The brief and scope screens are drawn for a light background, in both themes. */
const Paper = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto my-6 max-w-7xl rounded-2xl bg-slate-50 p-4 text-slate-900 sm:p-6">{children}</div>
);

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: "/", element: <LandingPage /> },
      { path: "/analysis", element: <AnalysisPage /> },
      { path: "/extension", element: <ExtensionGuidePage /> },
      { path: "/accuracy", element: <AccuracyPage /> },
      ...Object.entries(personCPages).map(([path, element]) => ({ path, element })),
      { path: "/brief", element: <Paper><BriefPage /></Paper> },
      { path: "/scope", element: <Paper><ScopePage /></Paper> },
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
