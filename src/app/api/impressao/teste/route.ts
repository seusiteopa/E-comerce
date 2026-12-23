import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/crypto";
import { testTicketLines, toThermerJson } from "@/lib/print/ticket";

/** Cupom de teste para o app Thermer, por link assinado de 10 minutos. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("t") ?? "";
  const payload = verifyToken(token); // formato: print-teste:<storeId>:<nome>
  if (!payload) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [kind, , encodedName] = payload.split(":");
  if (kind !== "print-teste") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const name = encodedName ? decodeURIComponent(encodedName) : "Vecorion";
  return NextResponse.json(toThermerJson(testTicketLines(name)), {
    headers: { "Cache-Control": "no-store" },
  });
}
