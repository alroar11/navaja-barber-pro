import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/errors";
import { requireServerSession } from "@/modules/auth/session";
import { getClientPortalOverview } from "@/modules/portal/portal.service";

export async function GET(): Promise<NextResponse> {
  try {
    const session = await requireServerSession();
    const overview = await getClientPortalOverview(session);

    return NextResponse.json(overview, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error);
  }
}