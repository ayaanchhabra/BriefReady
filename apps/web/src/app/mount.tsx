import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, useLocation, type RouteObject } from "react-router-dom";
import { AppLayout, ToastProvider } from "../components/ui";
import { syncTabs } from "../store";
import { addressOf, forgetPlace } from "./pages";
import "../index.css";

/** Opens an address that belongs to another HTML page, and sends unknown addresses to Home. */
export function Elsewhere() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    const to = addressOf(pathname);
    window.location.replace(to === pathname ? "/" : to + search + hash);
  }, [pathname, search, hash]);
  return null;
}

/** Starts one of the three HTML pages. */
export function mount(children: RouteObject[]) {
  syncTabs();
  forgetPlace();
  // A page that the browser kept in memory can be out of date after the Back button.
  window.addEventListener("pageshow", (e) => { if (e.persisted) window.location.reload(); });
  const router = createBrowserRouter([{ element: <AppLayout />, children: [...children, { path: "*", element: <Elsewhere /> }] }]);
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </StrictMode>,
  );
}
