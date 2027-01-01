import { analyze } from "@briefready/nlp-engine";
import { mount } from "./app/mount";
import { LandingPage } from "./features/landing/LandingPage";
import { configureStore } from "./store";

configureStore({ analyze });
mount([{ path: "/start", element: <LandingPage /> }]);
