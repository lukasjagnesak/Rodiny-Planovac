import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { subDays } from "date-fns";
import { requireSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { jeSpravce } from "@/lib/provoz";
import {
  kanal,
  poDnech,
  poHodinach,
  trychtyr,
  trychtyrRegistrace,
  trychtyrRozvrhu,
  trychtyrVyzivneho,
  zebricek,
  type Udalost,
} from "@/lib/provoz-souhrn";
import { toDateKey } from "@/lib/dates";
import { ProvozScreen } from "@/components/provoz/provoz-screen";

export const metadata: Metadata = { title: "Provoz" };
export const dynamic = "force-dynamic";

/**
 * Interní přehled návštěvnosti a trychtýře.
 *
 * Neexistuje pro nikoho kromě provozovatele: kdo není v ADMIN_EMAILS,
 * dostane 404, ne „nemáte oprávnění". Stránka, o které se ostatní nedozví,
 * že existuje, je o starost míň.
 */
export default async function ProvozPage({
  searchParams,
}: {
  searchParams: Promise<{ dny?: string }>;
}) {
  const session = await requireSession();
  if (!jeSpravce(session.profile.email)) notFound();

  const { dny } = await searchParams;
  const obdobi = [7, 30, 90].includes(Number(dny)) ? Number(dny) : 30;

  const do_ = new Date();
  const od = subDays(do_, obdobi - 1);

  const admin = createAdminClient();
  const [
    { data: udalostiRaw },
    rodiny,
    predplatna,
    leady,
    posledniLeady,
    ucty,
    clenstvi,
    odchody,
  ] = await Promise.all([
    admin
      .from("provoz_udalosti")
      .select("druh, cesta, zdroj, utm_source, utm_medium, utm_campaign, ref, zarizeni, navstevnik, created_at")
      .gte("created_at", od.toISOString())
      .order("created_at"),
    admin.from("families").select("id", { count: "exact", head: true }),
    admin.from("predplatna").select("stav"),
    admin.from("leady").select("id", { count: "exact", head: true }),
    // Posledních pár kontaktů i s adresou. Oznámení o novém kontaktu
    // vede sem, a stránka, na které je jenom počet, nedá odpovědět.
    admin
      .from("leady")
      .select("email, magnet, jmeno, organizace, created_at")
      .order("created_at", { ascending: false })
      .limit(12),
    // Účty: rodina vzniká až po registraci, takže počet rodin neukáže
    // lidi, kteří se zaregistrovali a v průvodci skončili.
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from("family_members").select("user_id"),
    // Smazané účty a rodiny (zapisuje je lib/mazani od 30. 11. 2026).
    admin
      .from("provoz_udalosti")
      .select("druh, created_at")
      .in("druh", ["ucet-smazan", "rodina-smazana"])
      .order("created_at", { ascending: false }),
  ]);

  const sRodinou = new Set((clenstvi.data ?? []).map((c) => String(c.user_id)));
  const uzivatele = ucty.data?.users ?? [];
  const smazani = (odchody.data ?? []) as { druh: string; created_at: string }[];

  const udalosti = (udalostiRaw ?? []) as Udalost[];

  // Ze stejné dávky událostí, bez dalšího dotazu — posledních 24 hodin
  // je podmnožina každého zvoleného období.
  const hodiny = poHodinach(udalosti);

  const stavy = (predplatna.data ?? []) as { stav: string }[];
  const zaklad = {
    rodin: rodiny.count ?? 0,
    platicich: stavy.filter((s) => s.stav === "aktivni").length,
    vezkusebnim: stavy.filter((s) => s.stav === "zkusebni").length,
    leadu: leady.count ?? 0,
    uctu: uzivatele.length,
    bezRodiny: uzivatele.filter((u) => !sRodinou.has(u.id)).length,
    smazanychUctu: smazani.filter((s) => s.druh === "ucet-smazan").length,
    smazanychRodin: smazani.filter((s) => s.druh === "rodina-smazana").length,
  };

  const registrace = [...uzivatele]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 15)
    .map((u) => ({
      email: u.email ?? "(bez e-mailu)",
      kdy: u.created_at,
      pres: String(u.app_metadata?.provider ?? "email"),
      rodina: sRodinou.has(u.id),
      naposledy: u.last_sign_in_at ?? null,
    }));

  return (
    <ProvozScreen
      obdobi={obdobi}
      dny={poDnech(udalosti, toDateKey(od), toDateKey(do_))}
      hodiny={hodiny}
      trychtyr={trychtyr(udalosti)}
      vyzivne={{
        vse: trychtyrVyzivneho(udalosti),
        placene: trychtyrVyzivneho(udalosti, true),
      }}
      registrace={trychtyrRegistrace(udalosti)}
      vstupni={{
        vse: trychtyrRozvrhu(udalosti),
        google: trychtyrRozvrhu(udalosti, "google"),
        facebook: trychtyrRozvrhu(udalosti, "facebook"),
      }}
      kanaly={zebricek(udalosti, kanal)}
      stranky={zebricek(udalosti, (u) => u.cesta, "/")}
      zarizeni={zebricek(udalosti, (u) => u.zarizeni, "neznámé", 3)}
      zaklad={zaklad}
      ucty={registrace}
      odchody={smazani.slice(0, 15)}
      kontakty={(posledniLeady.data ?? []).map((l) => ({
        email: String(l.email),
        magnet: String(l.magnet),
        kdo: [l.jmeno, l.organizace].filter(Boolean).join(", ") || null,
        kdy: String(l.created_at),
      }))}
    />
  );
}
