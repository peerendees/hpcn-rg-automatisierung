import { NextResponse } from "next/server";
import { getApprovalSecret } from "@/lib/approval-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Healthcheck für den Container: 503, solange das Freigabe-Geheimnis fehlt. Keine Details nach außen. */
export function GET() {
  try {
    getApprovalSecret();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
