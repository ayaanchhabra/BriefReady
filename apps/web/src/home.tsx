import { mount } from "./app/mount";
import { AccuracyPage } from "./features/accuracy/AccuracyPage";
import { HomePage } from "./features/home/HomePage";
import { ExtensionGuidePage } from "./features/landing/ExtensionGuidePage";

mount([
  { path: "/", element: <HomePage /> },
  { path: "/extension", element: <ExtensionGuidePage /> },
  { path: "/accuracy", element: <AccuracyPage /> },
]);
