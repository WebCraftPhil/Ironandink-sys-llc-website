import { BirdClient } from "@messagebird/sdk";

export interface SendBirdEmailParams {
  to: string[];
  subject: string;
  html: string;
  text?: string;
  category?: "marketing" | "transactional";
  track_opens?: boolean;
  track_clicks?: boolean;
  from?: {
    email: string;
    name?: string;
  };
}

export function createBirdClient(apiKey = process.env.BIRD_API_KEY ?? "bk_xxxxxxxxx") {
  if (!apiKey || apiKey === "bk_xxxxxxxxx") {
    throw new Error(
      "BIRD_API_KEY is not configured. Replace bk_xxxxxxxxx with your real Bird API key."
    );
  }
  return new BirdClient({ apiKey });
}

export async function sendBirdEmail({
  to,
  subject,
  html,
  text,
  category,
  track_opens,
  track_clicks,
  from = { email: "onboarding@messagebird.dev", name: "Bird" },
}: SendBirdEmailParams) {
  const bird = createBirdClient();

  const msg = await bird.email.send({
    from,
    to,
    subject,
    html,
    ...(text !== undefined ? { text } : {}),
    ...(category !== undefined ? { category } : {}),
    ...(track_opens !== undefined ? { track_opens } : {}),
    ...(track_clicks !== undefined ? { track_clicks } : {}),
  });

  console.log(msg.id, msg.status);
  return msg;
}
