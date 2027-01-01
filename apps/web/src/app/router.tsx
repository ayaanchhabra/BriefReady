import type { ReactNode } from "react";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import { AppLayout, ToastProvider } from "../components/ui";
import { AccuracyPage } from "../features/accuracy/AccuracyPage";
import { AnalysisPage } from "../features/analysis/AnalysisPage";
import { BriefPage } from "../features/brief/BriefPage";
import { ExtensionGuidePage } from "../features/landing/ExtensionGuidePage";
import { HomePage } from "../features/home/HomePage";
import { LandingPage } from "../features/landing/LandingPage";
import { personCPages } from "../features/literal-build/pages";
import { ScopePage } from "../features/scope/ScopePage";

const Wide = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto max-w-7xl px-4 py-8">{children}</div>
);

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/start", element: <LandingPage /> },
      { path: "/analysis", element: <AnalysisPage /> },
      { path: "/extension", element: <ExtensionGuidePage /> },
      { path: "/accuracy", element: <AccuracyPage /> },
      ...Object.entries(personCPages).map(([path, element]) => ({ path, element })),
      { path: "/brief", element: <Wide><BriefPage /></Wide> },
      { path: "/scope", element: <Wide><ScopePage /></Wide> },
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
