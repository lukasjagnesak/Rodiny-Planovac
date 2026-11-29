import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { HODINA, klicVolajiciho, Limit } from "@/lib/limit";
import { overOdkaz } from "@/lib/stahovani";

/**
 * Vánoční plánovač ke stažení — jen s podepsaným odkazem, který vydá
 * `/api/lead` po odeslání e-mailu. Bez platného odkazu vrátí na stránku
 * s formulářem.
 */
const LIMIT = new Limit(30, HODINA);

let soubor: Buffer | null = null;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  if (!overOdkaz("vanocni-planovac", searchParams.get("p"), searchParams.get("t"))) {
    return NextResponse.redirect(new URL("/vanocni-planovac#planovac", request.url));
  }
  if (LIMIT.prekrocen(klicVolajiciho(request.headers) ?? "neznámá")) {
    return NextResponse.json(
      { error: "Zkoušíte to moc často. Zkuste to prosím za chvíli." },
      { status: 429 },
    );
  }

  soubor ??= await readFile(join(process.cwd(), "soubory", "klidoo-vanocni-planovac.pdf"));

  return new NextResponse(new Uint8Array(soubor), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="Klidoo-vanocni-planovac.pdf"',
      "Content-Length": String(soubor.length),
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
