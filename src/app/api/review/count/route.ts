import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/** Number of generated proposals nobody has opened yet. */
export async function GET() {
  try {
    const { data, error } = await getSupabase().from("proposals")
      .select("id").eq("status", "READY_FOR_REVIEW").is("viewed_at", null);
    if (error) throw error;
    return NextResponse.json({ count: data.length, ids: data.map((p) => p.id) });
  } catch (error) {
    console.error("Counting new proposals failed", error);
    return NextResponse.json({ count: 0, ids: [] }, { status: 500 });
  }
}
