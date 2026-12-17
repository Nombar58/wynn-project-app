import { NextResponse } from "next/server";
import { generateNotifications } from "@/lib/notifications";

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const created = await generateNotifications();
  return NextResponse.json({ created });
}
