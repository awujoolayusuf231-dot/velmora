export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const config = {
    apiKey: process.env.NEXT_FIREBASE_API_KEY ?? "",
    authDomain: process.env.NEXT_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.NEXT_FIREBASE_PROJECT_ID ?? "",
    storageBucket: process.env.NEXT_FIREBASE_STORAGE_BUCKET ?? "",
    messagingSenderId: process.env.NEXT_FIREBASE_MESSAGING_SENDER_ID ?? "",
    appId: process.env.NEXT_FIREBASE_APP_ID ?? "",
  };
  const vapidKey = process.env.NEXT_FIREBASE_VAPID_KEY ?? process.env.FIREBASE_VAPID_KEY ?? "";
  const complete = Boolean(config.apiKey && config.authDomain && config.projectId && config.messagingSenderId && config.appId && vapidKey);
  if (!complete) {
    return Response.json({ error: "Firebase browser configuration is incomplete." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return Response.json({ config, vapidKey }, {
    headers: { "Cache-Control": "no-store" },
  });
}
