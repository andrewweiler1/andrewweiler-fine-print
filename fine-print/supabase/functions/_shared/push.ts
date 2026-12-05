/** Send push notifications through Expo's push service. */
export async function sendPush(messages: { to: string; title: string; body: string; data?: Record<string, unknown> }[]) {
  if (!messages.length) return;
  const token = Deno.env.get("EXPO_ACCESS_TOKEN");
  for (let i = 0; i < messages.length; i += 100) {
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(messages.slice(i, i + 100).map((m) => ({ sound: "default", ...m }))),
    });
    if (!res.ok) console.error("push failed", res.status, await res.text());
  }
}
