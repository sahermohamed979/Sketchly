import { NextRequest, NextResponse } from "next/server";

import {
  boardIdSchema,
  createShareRequestSchema,
} from "@/src/features/v1/schema/share.schema";
import { createSupabaseServerClient } from "@/src/features/v2/api/supabase-server";
import {
  createOwnerCapability,
  getOwnerCapabilityCookieName,
  isOwnerCapabilityValid,
  OWNER_CAPABILITY_COOKIE,
} from "@/src/features/v3/realtime/api/owner-capability";
import { routing } from "@/src/i18n/routing";
import { siteUrl } from "@/src/shared/lib/site-url";
import { ApiResponse, CreateShareRecord } from "@/src/shared/types/response-types";
import { ShareLinkPayload } from "@/src/features/v1/types/share.types";

function errorResponse(
  message: string,
  code: number,
): NextResponse<ApiResponse<never>> {
  return NextResponse.json({ status: false, message, code }, { status: code });
}

function getLocale(request: NextRequest): string | null {
  const localeHeader = request.headers.get("x-next-intl-locale");
  if (
    localeHeader &&
    routing.locales.includes(localeHeader as (typeof routing.locales)[number])
  ) {
    return localeHeader;
  }

  const referer = request.headers.get("referer");
  if (!referer) return null;

  try {
    const pathname = new URL(referer).pathname;
    const locale = pathname.split("/")[1];
    return routing.locales.includes(locale as (typeof routing.locales)[number])
      ? locale
      : null;
  } catch {
    return null;
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ boardId: string }> },
): Promise<NextResponse<ApiResponse<ShareLinkPayload>>> {
  const { boardId } = await params;
  const parsedBoardId = boardIdSchema.safeParse(boardId);

  if (!parsedBoardId.success) {
    return errorResponse("Invalid board ID", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON", 400);
  }

  const parsedBody = createShareRequestSchema.safeParse(body);
  if (!parsedBody.success) {
    return errorResponse("Request body contains invalid board data", 400);
  }

  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch (err) {
    console.error("Supabase client creation failed:", err);
    return errorResponse("Share service is not configured", 500);
  }

  // SEC-02: Prevent unauthenticated board overwrites by checking whether the board already exists
  const { data: existingBoard, error: existingBoardError } = await supabase
    .from("boards")
    .select("id")
    .eq("id", parsedBoardId.data)
    .maybeSingle();

  if (existingBoardError) {
    console.error("Board existence check failed:", existingBoardError);
    return errorResponse("Unable to verify board status", 500);
  }

  if (existingBoard) {
    // Disallow unauthorized overwrite of existing boards
    const boardCookie =
      request.cookies.get(getOwnerCapabilityCookieName(parsedBoardId.data))?.value ??
      request.cookies.get(OWNER_CAPABILITY_COOKIE)?.value;
    const authHeader =
      request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
      request.headers.get("x-owner-capability");
    const isAuthorized = isOwnerCapabilityValid(
      boardCookie ?? authHeader ?? undefined,
      parsedBoardId.data,
    );

    if (!isAuthorized) {
      return errorResponse("Unauthorized: Cannot overwrite an existing board", 403);
    }

    const { error: boardUpdateError } = await supabase
      .from("boards")
      .update({
        name: "Shared board",
        data: parsedBody.data.data,
      })
      .eq("id", parsedBoardId.data);

    if (boardUpdateError) {
      console.error("Board update error:", boardUpdateError);
      return errorResponse("Unable to prepare board for sharing", 500);
    }
  } else {
    const { error: boardInsertError } = await supabase.from("boards").insert({
      id: parsedBoardId.data,
      name: "Shared board",
      data: parsedBody.data.data,
    });

    if (boardInsertError) {
      console.error("Board insert error:", boardInsertError);
      return errorResponse("Unable to prepare board for sharing", 500);
    }
  }

  const { data, error } = await supabase.rpc("create_or_refresh_share", {
    p_board_id: parsedBoardId.data,
    p_data: parsedBody.data.data,
  });

  if (error) {
    console.error("Supabase RPC error:", error);
    return errorResponse("Unable to create share link", 500);
  }

  const share = Array.isArray(data) ? data[0] : data;
  if (!share || typeof share !== "object") {
    return errorResponse("Unable to create share link", 500);
  }

  const record = share as Partial<CreateShareRecord>;
  if (!record.token || !record.expires_at) {
    return errorResponse("Unable to create share link", 500);
  }

  const expiresAt = Date.parse(record.expires_at);
  if (!Number.isFinite(expiresAt)) {
    return errorResponse("Unable to create share link", 500);
  }

  const locale = getLocale(request);
  const sharePath = locale
    ? `/${locale}/share/${encodeURIComponent(record.token)}`
    : `/share/${encodeURIComponent(record.token)}`;

  const baseUrl = process.env.NODE_ENV === "production" ? siteUrl : request.url;

  const response = NextResponse.json({
    status: true,
    message: "Share link created",
    payload: {
      url: new URL(sharePath, baseUrl).toString(),
      expiresAt,
    },
  });

  const ownerCap = createOwnerCapability(parsedBoardId.data);
  if (ownerCap) {
    response.cookies.set(getOwnerCapabilityCookieName(parsedBoardId.data), ownerCap, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  return response;
}
