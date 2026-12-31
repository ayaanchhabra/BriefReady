import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import { AppLayout, ToastProvider } from "../components/ui";
import { AnalysisPage } from "../features/analysis/AnalysisPage";
import { BriefPage } from "../features/brief/BriefPage";
import { ExtensionGuidePage } from "../features/landing/ExtensionGuidePage";
import { LandingPage } from "../features/landing/LandingPage";
import { personCPages } from "../features/literal-build/pages";
import { ScopePage } from "../features/scope/ScopePage";
import { ProjectGate } from "./ProjectGate";

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: "/", element: <LandingPage /> },
      { path: "/analysis", element: <AnalysisPage /> },
      { path: "/extension", element: <ExtensionGuidePage /> },
      ...Object.entries(personCPages).map(([path, element]) => ({ path, element })),
      { path: "/brief", element: <ProjectGate><BriefPage /></ProjectGate> },
      { path: "/scope", element: <ProjectGate><ScopePage /></ProjectGate> },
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
