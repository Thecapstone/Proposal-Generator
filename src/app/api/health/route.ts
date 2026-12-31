import { NextResponse } from "next/server";
import { findDelays, pingWorkflow, webhooks } from "@/lib/health";

export const dynamic = "force-dynamic";

const settings = () => ({ canPing: webhooks().length > 0, support: process.env.SUPPORT_CONTACT ?? "" });

export async function GET() {
  try {
    return NextResponse.json({ ...(await findDelays()), ...settings() });
  } catch (error) {
    console.error("Health check failed", error);
    return NextResponse.json({ database: false, ...settings() }, { status: 503 });
  }
}

export async function POST() {
  if (!webhooks().length) return NextResponse.json({ ok: false, message: "No workflow address is set up." }, { status: 404 });
  return NextResponse.json(await pingWorkflow());
}
