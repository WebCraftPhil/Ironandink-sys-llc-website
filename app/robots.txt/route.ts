import { IS_INDEXABLE, robotsText } from "@/lib/seo";

export function GET() {
  return new Response(robotsText(IS_INDEXABLE), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
