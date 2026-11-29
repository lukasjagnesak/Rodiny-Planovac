import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Podepsané odkazy na materiály, které se vydávají za e-mail.
 *
 * Soubor neleží ve `public/`, takže přímou adresu nikdo nesdílí. Odkaz
 * dostane jen ten, kdo odeslal formulář, a platí týden — dost na to,
 * aby si ho člověk stáhl i na druhém zařízení, a málo na to, aby
 * obíhal po skupinách.
 */

const PLATNOST_MS = 7 * 24 * 60 * 60 * 1000;

function klic(): string {
  const tajemstvi =
    process.env.TOKEN_ENCRYPTION_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!tajemstvi) throw new Error("Chybí TOKEN_ENCRYPTION_KEY pro podepisování odkazů.");
  return tajemstvi;
}

function podpis(material: string, plati: number): string {
  return createHmac("sha256", klic())
    .update(`stahovani:${material}:${plati}`)
    .digest("base64url")
    .slice(0, 32);
}

export function podepsanyOdkaz(cesta: string, material: string, ted = Date.now()): string {
  const plati = ted + PLATNOST_MS;
  return `${cesta}?p=${plati}&t=${podpis(material, plati)}`;
}

export function overOdkaz(
  material: string,
  plati: string | null,
  token: string | null,
  ted = Date.now(),
): boolean {
  const cas = Number(plati);
  if (!token || !Number.isFinite(cas) || cas < ted || cas > ted + PLATNOST_MS) return false;
  const ocekavany = Buffer.from(podpis(material, cas));
  const prisly = Buffer.from(token);
  return prisly.length === ocekavany.length && timingSafeEqual(prisly, ocekavany);
}
