export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://velmora-six-woad.vercel.app").replace(/\\/+$/, "");

export function absoluteUrl(path: string): string {
  return new URL(path.startsWith("/") ? path : `/${path}`, SITE_URL).toString();
}
