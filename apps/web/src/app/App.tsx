import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout, ToastProvider } from "@/components/ui";
import { AnalysisPage } from "@/features/analysis/AnalysisPage";
import { ExtensionGuidePage } from "@/features/landing/ExtensionGuidePage";
import { LandingPage } from "@/features/landing/LandingPage";
import { PlaceholderPage } from "./PlaceholderPage";

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/analysis" element={<AnalysisPage />} />
            <Route path="/extension" element={<ExtensionGuidePage />} />
            <Route path="/build" element={<PlaceholderPage owner="Person C" title="Literal Build" />} />
            <Route path="/expectations" element={<PlaceholderPage owner="Person C" title="Expectation matching" />} />
            <Route path="/checkin" element={<PlaceholderPage owner="Person C" title="Client check-in" />} />
            <Route path="/disputes" element={<PlaceholderPage owner="Person C" title="Potential disputes" />} />
            <Route path="/brief" element={<PlaceholderPage owner="Person D" title="Project brief" />} />
            <Route path="/scope" element={<PlaceholderPage owner="Person D" title="Scope changes" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
