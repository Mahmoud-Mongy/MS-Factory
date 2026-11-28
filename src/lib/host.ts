/** Short label for the Supabase project, e.g. "wbzb…kfur". */
export const supabaseUrlLabel = (url: string): string => {
  try {
    const host = new URL(url).hostname;
    const ref = host.split(".")[0];
    return ref.length > 10 ? `${ref.slice(0, 4)}…${ref.slice(-4)}` : ref;
  } catch {
    return url;
  }
};
