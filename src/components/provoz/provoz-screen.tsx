"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Eye, Users, Wallet, Sparkles, Radar, UserPlus, UserMinus } from "lucide-react";
import { Card, CardBody, CardHeader, StatTile } from "@/components/ui/card";
import { Segmented } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { formatDayShort } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import type { Den, Hodina, KrokTrychtyre, Radek } from "@/lib/provoz-souhrn";

/** V databázi jsou klíče bez diakritiky, na obrazovce patří česky. */
const NAZEV_ZARIZENI: Record<string, string> = {
  mobil: "Mobil",
  pocitac: "Počítač",
};

export function ProvozScreen({
  obdobi,
  dny,
  hodiny,
  trychtyr,
  vyzivne,
  vstupni,
  registrace,
  kanaly,
  stranky,
  zarizeni,
  zaklad,
  kontakty,
  ucty,
  odchody,
}: {
  obdobi: number;
  dny: Den[];
  /** Posledních 24 hodin — nezávisle na zvoleném období. */
  hodiny: Hodina[];
  trychtyr: KrokTrychtyre[];
  /** Kalkulačka výživného: všichni a jen lidé z reklamy. */
  vyzivne: { vse: KrokTrychtyre[]; placene: KrokTrychtyre[] };
  /** Registrační formulář: kde lidé odpadají. */
  registrace: KrokTrychtyre[];
  /** Vstupní stránka z reklamy: všichni, Google Ads, Facebook. */
  vstupni: { vse: KrokTrychtyre[]; google: KrokTrychtyre[]; facebook: KrokTrychtyre[] };
  kanaly: Radek[];
  stranky: Radek[];
  zarizeni: Radek[];
  zaklad: {
    rodin: number;
    platicich: number;
    vezkusebnim: number;
    leadu: number;
    uctu: number;
    bezRodiny: number;
    smazanychUctu: number;
    smazanychRodin: number;
  };
  /** Poslední registrace — i ty, které rodinu ještě nezaložily. */
  ucty: Ucet[];
  /** Smazané účty a rodiny, nejnovější první. */
  odchody: { druh: string; created_at: string }[];
  /** Posledních pár kontaktů z webu — sem vede oznámení o novém. */
  kontakty: { email: string; magnet: string; kdo: string | null; kdy: string }[];
}) {
  const router = useRouter();

  const zobrazeni = dny.reduce((s, d) => s + d.zobrazeni, 0);
  const navstevnici = dny.reduce((s, d) => s + d.navstevnici, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">Provoz</h1>
          <p className="text-sm text-ink-muted">
            Odkud lidé chodí a kam se dostanou. Bez cookies a bez třetí strany.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Konverze v Ads se lámou tiše, takže kontrola musí být na dosah. */}
          <ButtonLink href="/provoz/mereni" size="sm" variant="secondary">
            <Radar className="h-4 w-4" />
            Kontrola měření
          </ButtonLink>
          <Segmented
            value={String(obdobi)}
            onChange={(v) => router.push(`/provoz?dny=${v}`)}
            options={[
              { value: "7", label: "7 dní" },
              { value: "30", label: "30 dní" },
              { value: "90", label: "90 dní" },
            ]}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile
          label={`Návštěvy / ${obdobi} dní`}
          value={<span className="tnum">{formatNumber(navstevnici)}</span>}
          hint={`${formatNumber(zobrazeni)} zobrazení · 1 člověk = 1 návštěva denně`}
          icon={<Eye className="h-3.5 w-3.5" />}
          accent="var(--brand)"
        />
        <StatTile
          label="Rodiny celkem"
          value={<span className="tnum">{formatNumber(zaklad.rodin)}</span>}
          hint={`${zaklad.vezkusebnim} ve zkušebním`}
          icon={<Users className="h-3.5 w-3.5" />}
          accent="var(--parent-a)"
        />
        <StatTile
          label="Platící rodiny"
          value={<span className="tnum">{formatNumber(zaklad.platicich)}</span>}
          icon={<Wallet className="h-3.5 w-3.5" />}
          accent="var(--success)"
        />
        <StatTile
          label="Kontakty z webu"
          value={<span className="tnum">{formatNumber(zaklad.leadu)}</span>}
          hint="celkem"
          icon={<Sparkles className="h-3.5 w-3.5" />}
          accent="var(--warning)"
        />
        <StatTile
          label="Účty celkem"
          value={<span className="tnum">{formatNumber(zaklad.uctu)}</span>}
          hint={`${zaklad.bezRodiny} zatím bez rodiny`}
          icon={<UserPlus className="h-3.5 w-3.5" />}
          accent="var(--parent-b)"
        />
        <StatTile
          label="Odešli"
          value={<span className="tnum">{formatNumber(zaklad.smazanychUctu)}</span>}
          hint={`smazané účty · ${zaklad.smazanychRodin} smazaných rodin · počítá se od 30. 11.`}
          icon={<UserMinus className="h-3.5 w-3.5" />}
          accent="var(--danger)"
        />
      </div>

      {/* ── Návštěvnost ─────────────────────────────────────────── */}
      <Card>
        <CardHeader title="Návštěvnost" description="Návštěvníci po dnech" />
        <CardBody className="pt-2">
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dny} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="provozBarva" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis
                  dataKey="den"
                  tickFormatter={(d: string) => formatDayShort(d)}
                  tick={{ fontSize: 11, fill: "var(--ink-subtle)" }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--ink-subtle)" }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                  width={44}
                />
                <Tooltip
                  labelFormatter={(d) => formatDayShort(String(d))}
                  formatter={(v) => [formatNumber(Number(v ?? 0)), "návštěvníci"]}
                  contentStyle={{
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="navstevnici"
                  stroke="var(--brand)"
                  strokeWidth={2}
                  fill="url(#provozBarva)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardBody>
      </Card>

      {/* ── Trychtýř ────────────────────────────────────────────── */}
      <Card>
        <CardHeader
          title="Cesta zákazníka"
          description="Kolik lidí se dostane o krok dál. Procento je podíl na předchozím kroku."
        />
        {/* Otisk návštěvníka se každý den mění, takže kdo přijde dvakrát
            v různé dny, je nahoře dvakrát. Konverze je tím spíš
            podhodnocená než nadsazená — a to je lepší směr. */}
        <p className="px-4 pt-3 text-xs text-ink-subtle sm:px-5">
          Vrchol jsou návštěvy, ne lidé: kdo přijde v pondělí a ve středu, počítá se dvakrát.
          Skutečná konverze je tedy o něco lepší než tahle čísla.
        </p>
        <CardBody className="pt-3">
          <SeznamKroku kroky={trychtyr} />
        </CardBody>
      </Card>

      {/* ── Registrace ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader
          title="Registrační formulář"
          description="Kde lidé odpadají: nezačnou, začnou a nedokončí, nebo jdou přes Google."
        />
        <CardBody className="pt-3">
          <SeznamKroku kroky={registrace} />
        </CardBody>
      </Card>

      {/* ── Vstupní stránka z reklamy ─────────────────────────────── */}
      {/* Kam vede placená návštěva z Googlu i z Facebooku. Sloupce vedle
          sebe, protože otázka zní „který kanál přivádí lidi, co si rozpis
          opravdu uloží", ne „kolik lidí přišlo celkem". */}
      <Card>
        <CardHeader
          title="Vstupní stránka /vyzkouset"
          description="Po lidech. Kanál podle toho, odkud člověk v období přišel."
        />
        <CardBody className="grid gap-6 pt-3 lg:grid-cols-3">
          {(
            [
              ["Všichni", vstupni.vse],
              ["Google Ads", vstupni.google],
              ["Facebook a Instagram", vstupni.facebook],
            ] as const
          ).map(([nadpis, kroky]) => (
            <div key={nadpis}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                {nadpis}
              </h3>
              {kroky[0]?.pocet ? (
                <SeznamKroku kroky={kroky} />
              ) : (
                <p className="text-sm text-ink-muted">Zatím nikdo.</p>
              )}
            </div>
          ))}
        </CardBody>
      </Card>

      {/* ── Kalkulačka výživného ─────────────────────────────────── */}
      {/* Vedle sebe všichni a lidé z reklamy: placená kampaň na tuhle
          stránku vede, a bez rozdělení se nedá říct, jestli za peníze
          přicházejí lidé, kteří se chovají jinak než návštěvníci z vyhledávání. */}
      <Card>
        <CardHeader
          title="Kalkulačka výživného"
          description="Po lidech, ne po kliknutích. Po nabídce se cesta dělí na aplikaci a PDF."
        />
        <CardBody className="grid gap-6 pt-3 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
              Všichni
            </h3>
            <SeznamKroku kroky={vyzivne.vse} />
          </div>
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
              Z reklamy
            </h3>
            {vyzivne.placene[0]?.pocet ? (
              <SeznamKroku kroky={vyzivne.placene} />
            ) : (
              <p className="text-sm text-ink-muted">
                Žádná návštěva z reklamy. Buď kampaň neběží, nebo prokliky nenesou{" "}
                <code>gclid</code> ani <code>utm_medium=cpc</code> — v Google Ads zkontrolujte
                automatické označování.
              </p>
            )}
          </div>
        </CardBody>
      </Card>

      {/* ── Odkud a kam ─────────────────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Zebricek nadpis="Odkud chodí" popis="Podle návštěvníků, ne kliknutí" radky={kanaly} />
        <Zebricek nadpis="Kam přistávají" popis="Nejnavštěvovanější stránky" radky={stranky} />
      </div>

      <Zebricek
        nadpis="Na čem to čtou"
        popis={null}
        radky={zarizeni.map((r) => ({ ...r, nazev: NAZEV_ZARIZENI[r.nazev] ?? r.nazev }))}
      />

      <PoslednichDvacetCtyri hodiny={hodiny} />

      <PosledniRegistrace ucty={ucty} odchody={odchody} />

      <PosledniKontakty kontakty={kontakty} />
    </div>
  );
}

function Zebricek({
  nadpis,
  popis,
  radky,
}: {
  nadpis: string;
  popis: string | null;
  radky: Radek[];
}) {
  return (
    <Card>
      <CardHeader title={nadpis} description={popis ?? undefined} />
      <CardBody className="space-y-1.5 pt-3">
        {radky.length === 0 ? (
          <p className="text-sm text-ink-subtle">Zatím nic. Data přibudou s návštěvami.</p>
        ) : (
          radky.map((r) => (
            <div key={r.nazev} className="relative overflow-hidden rounded-lg">
              <div
                className="absolute inset-y-0 left-0 bg-brand-soft"
                style={{ width: `${r.podil}%` }}
                aria-hidden
              />
              <div className="relative flex items-center justify-between gap-3 px-2.5 py-1.5 text-sm">
                <span className="truncate text-ink">{r.nazev}</span>
                <span className="tnum shrink-0 text-ink-muted">
                  {r.pocet} <span className="text-ink-subtle">· {r.podil} %</span>
                </span>
              </div>
            </div>
          ))
        )}
      </CardBody>
    </Card>
  );
}


/**
 * Poslední kontakty z webu.
 *
 * Adresa je vidět schválně: u partnerských formulářů se odpovídá ručně
 * a stránka, na které je jen počet, znamená další hledání v databázi.
 * Je to interní přehled pro jednoho člověka, ne veřejný výpis.
 */
function PosledniKontakty({
  kontakty,
}: {
  kontakty: { email: string; magnet: string; kdo: string | null; kdy: string }[];
}) {
  if (kontakty.length === 0) return null;

  return (
    <Card>
      <CardHeader title="Poslední kontakty" description="Kdo nechal e-mail a za co" />
      <ul className="divide-y divide-line border-t border-line">
        {kontakty.map((k) => (
          <li key={`${k.email}-${k.kdy}`} className="flex items-start gap-3 px-4 py-3 sm:px-5">
            <div className="min-w-0 flex-1">
              <a
                href={`mailto:${k.email}`}
                className="block truncate font-medium text-ink hover:text-brand"
              >
                {k.email}
              </a>
              <p className="mt-0.5 truncate text-sm text-ink-muted">
                {k.magnet}
                {k.kdo ? ` · ${k.kdo}` : ""}
              </p>
            </div>
            <span className="shrink-0 text-xs text-ink-subtle">
              {new Date(k.kdy).toLocaleDateString("cs-CZ")}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}


/**
 * Posledních 24 hodin po hodinách.
 *
 * Denní graf je na krátké okno slepý: kampaň spuštěná v poledne,
 * výpadek v noci i příspěvek, který se chytil, v něm vypadají stejně.
 * Tohle je jediné místo v přehledu, kde je vidět dnešek — a při zapnuté
 * reklamě je to ta informace, kvůli které se sem chodí.
 *
 * Zvolené období na tuhle kartu nemá vliv. Je to schválně: „posledních
 * 24 hodin" je otázka, na kterou se člověk ptá nezávisle na tom, jestli
 * si zrovna prohlíží týden nebo čtvrtletí.
 */
function PoslednichDvacetCtyri({ hodiny }: { hodiny: Hodina[] }) {
  const celkem = hodiny.reduce((s, h) => s + h.zobrazeni, 0);
  const nejvic = Math.max(1, ...hodiny.map((h) => h.zobrazeni));

  return (
    <Card>
      <CardHeader
        title="Posledních 24 hodin"
        description={
          celkem === 0
            ? "Za posledních 24 hodin nikdo nepřišel."
            : `${formatNumber(celkem)} zobrazení po hodinách`
        }
      />
      <CardBody className="pt-3">
        <div className="flex h-28 items-end gap-[3px]">
          {hodiny.map((h) => (
            <div
              key={h.zpet}
              className="group relative flex h-full flex-1 items-end"
              title={`${h.popisek} — ${h.zobrazeni} zobrazení, ${h.navstevnici} lidí`}
            >
              {/* Nulová hodina má nechat stopu, jinak z pauzy vznikne
                  mezera, která vypadá jako chybějící data. */}
              <div
                className="w-full rounded-t-[3px] bg-brand/80 transition-colors group-hover:bg-brand"
                style={{
                  height: h.zobrazeni === 0 ? "2px" : `${Math.max(6, (h.zobrazeni / nejvic) * 100)}%`,
                  opacity: h.zobrazeni === 0 ? 0.25 : 1,
                }}
              />
            </div>
          ))}
        </div>

        {/* Popisky jen po šesti hodinách — dvacet čtyři čísel vedle sebe
            se na mobilu slije v šedý pruh. */}
        <div className="mt-2 flex gap-[3px] text-[11px] text-ink-subtle">
          {hodiny.map((h) => (
            <span key={h.zpet} className="flex-1 text-center">
              {h.zpet % 6 === 0 ? h.popisek : "\u00a0"}
            </span>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}

/**
 * Kroky trychtýře pod sebou.
 *
 * Procento je podíl na kroku, ze kterého ten vychází; pod deset procent
 * je červeně, protože tam se ztrácí nejvíc lidí a tam má smysl hledat.
 * Větve (`uroven`) jsou odsazené, aby bylo vidět, že se měří proti témuž
 * kroku a nesčítají se.
 */
function SeznamKroku({ kroky }: { kroky: KrokTrychtyre[] }) {
  return (
    <div className="space-y-2">
      {kroky.map((krok, i) => (
        <div key={krok.klic} className={krok.uroven ? "pl-4" : undefined}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-ink">{krok.popisek}</span>
            <span className="tnum shrink-0 text-ink-muted">
              {formatNumber(krok.pocet)}
              {i > 0 ? (
                <span className={krok.zPredchoziho < 10 ? "text-danger" : "text-ink-subtle"}>
                  {" "}
                  · {krok.zPredchoziho} %
                </span>
              ) : null}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-brand transition-all"
              style={{ width: `${Math.max(krok.zVrcholu, krok.pocet > 0 ? 1.5 : 0)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

interface Ucet {
  email: string;
  kdy: string;
  pres: string;
  rodina: boolean;
  naposledy: string | null;
}

const NAZEV_PRIHLASENI: Record<string, string> = {
  email: "e-mail",
  google: "Google",
  apple: "Apple",
  facebook: "Facebook",
};

/**
 * Poslední registrace a odchody.
 *
 * Počet rodin je až poslední krok: kdo se zaregistruje a průvodce
 * nedokončí, v něm není vidět. Tady je vidět každý účet a jestli už
 * rodinu má — u těch bez rodiny má smysl se ozvat.
 */
function PosledniRegistrace({
  ucty,
  odchody,
}: {
  ucty: Ucet[];
  odchody: { druh: string; created_at: string }[];
}) {
  const datum = (d: string) =>
    new Date(d).toLocaleString("cs-CZ", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <Card>
      <CardHeader
        title="Poslední registrace"
        description="Každý nový účet, i když ještě nezaložil rodinu"
      />
      {ucty.length === 0 ? (
        <CardBody>
          <p className="text-sm text-ink-subtle">Zatím nikdo.</p>
        </CardBody>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {ucty.map((u) => (
            <li key={`${u.email}-${u.kdy}`} className="flex items-start gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <a
                  href={`mailto:${u.email}`}
                  className="block truncate font-medium text-ink hover:text-brand"
                >
                  {u.email}
                </a>
                <p className="mt-0.5 truncate text-sm text-ink-muted">
                  přes {NAZEV_PRIHLASENI[u.pres] ?? u.pres}
                  {u.naposledy ? ` · naposledy ${datum(u.naposledy)}` : " · zatím bez přihlášení"}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={
                    u.rodina
                      ? "rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand"
                      : "rounded-full bg-canvas px-2 py-0.5 text-xs font-medium text-ink-muted"
                  }
                >
                  {u.rodina ? "má rodinu" : "bez rodiny"}
                </span>
                <span className="text-xs text-ink-subtle">{datum(u.kdy)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <CardBody className="border-t border-line">
        <p className="text-sm font-medium text-ink">Odchody</p>
        {odchody.length === 0 ? (
          <p className="mt-1 text-sm text-ink-subtle">
            Od 30. 11. nikdo účet ani rodinu nesmazal. Starší odchody se nezaznamenávaly.
          </p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm text-ink-muted">
            {odchody.map((o) => (
              <li key={`${o.druh}-${o.created_at}`} className="flex justify-between gap-3">
                <span>{o.druh === "ucet-smazan" ? "Smazaný účet" : "Smazaná rodina"}</span>
                <span className="text-ink-subtle">{datum(o.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
