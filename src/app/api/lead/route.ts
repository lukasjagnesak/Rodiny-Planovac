import { NextResponse, type NextRequest } from "next/server";
import { HODINA, klicVolajiciho, Limit } from "@/lib/limit";
import { ulozLead } from "@/lib/leady";
import { podepsanyOdkaz } from "@/lib/stahovani";

/** Materiály, které se vydávají až po odeslání e-mailu: magnet → adresa. */
const ZA_EMAIL: Record<string, string> = {
  "vanocni-planovac": "/api/vanocni-planovac",
};

/**
 * Sběr kontaktů z veřejného webu.
 *
 * Pojistka proti zaplavení je společná pro všechny veřejné koncové body
 * — viz `lib/limit.ts`. Patnáct odeslání za hodinu je nad rámec toho,
 * co udělá člověk, a pod tím, co stihne robot.
 */
const LIMIT = new Limit(15, HODINA);

function text(hodnota: unknown, maxDelka: number): string | null {
  if (typeof hodnota !== "string") return null;
  const orezano = hodnota.trim().slice(0, maxDelka);
  return orezano || null;
}

export async function POST(request: NextRequest) {
  if (LIMIT.prekrocen(klicVolajiciho(request.headers) ?? "neznámá")) {
    return NextResponse.json(
      { error: "Zkoušíte to moc často. Zkuste to prosím za chvíli." },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => null);

  // Návnada pro roboty: pole, které živý člověk nevidí a nevyplní.
  if (text(body?.web, 200)) {
    return NextResponse.json({ ok: true });
  }

  const email = text(body?.email, 200);
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "E-mail nevypadá platně." }, { status: 400 });
  }

  const magnet = text(body?.magnet, 60) ?? "newsletter";

  const vysledek = await ulozLead({
    email,
    magnet,
    jmeno: text(body?.jmeno, 120),
    organizace: text(body?.organizace, 160),
    telefon: text(body?.telefon, 40),
    zprava: text(body?.zprava, 2000),
    utm_source: text(body?.utm_source, 80),
    utm_medium: text(body?.utm_medium, 80),
    utm_campaign: text(body?.utm_campaign, 120),
    ref: text(body?.ref, 80),
    referrer: text(body?.referrer, 500),
    landing: text(body?.landing, 200),
    marketing_consent: body?.marketing_consent === true,
    marketing_consent_version: text(body?.marketing_consent_version, 60),
  });

  if (vysledek === "chyba") {
    return NextResponse.json({ error: "Uložení se nepovedlo." }, { status: 500 });
  }

  const cesta = ZA_EMAIL[magnet];
  return NextResponse.json(
    cesta ? { ok: true, soubor: podepsanyOdkaz(cesta, magnet) } : { ok: true },
  );
}
