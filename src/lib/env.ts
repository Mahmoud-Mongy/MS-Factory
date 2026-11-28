const url = import.meta.env.VITE_SUPABASE_URL ?? "https://wgdldjvmjrvpzqivauii.supabase.co";
const key = import.meta.env.VITE_SUPABASE_KEY ?? "sb_publishable_oZVoq2ST0dE46uMseGPY6g_wsXDb-zG";

export const env = {
  supabaseUrl: url,
  supabaseKey: key,
  demo: import.meta.env.VITE_DEMO === "1" || new URLSearchParams(window.location.search).has("demo"),
  portalDomain: "portal.malakandsons.com",
} as const;
