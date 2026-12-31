/** The website that may receive a message from this extension. */
export const LIVE = "https://brief-ready-web-ecru.vercel.app";
const LOCAL = ["http://localhost:5173", "http://127.0.0.1:5173"];
export const SITES = [LIVE, ...LOCAL];
/** `pnpm --filter @briefready/extension dev` opens your local website. Every other build opens the live one. */
export const SITE = import.meta.env.MODE === "development" ? LOCAL[0] : LIVE;
