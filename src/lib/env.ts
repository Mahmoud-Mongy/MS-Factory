const url = import.meta.env.VITE_SUPABASE_URL ?? "https://wbzbswhvthdkafuhkfur.supabase.co";
const key = import.meta.env.VITE_SUPABASE_KEY ?? "sb_publishable_Awfhvqe-ynreCQlI2qm95g_OOiT8pKt";

export const env = {
  supabaseUrl: url,
  supabaseKey: key,
  demo: import.meta.env.VITE_DEMO === "1" || new URLSearchParams(window.location.search).has("demo"),
  portalDomain: "portal.malakandsons.com",
} as const;
