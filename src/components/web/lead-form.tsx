"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/format";
import { zapamatujPuvod } from "@/lib/atribuce";
import { zmer } from "@/lib/mereni";
import { PravniPoucka } from "./pravni-poucka";

/**
 * Sběr kontaktu na veřejném webu.
 *
 * Materiál nikam neposíláme e-mailem — na to zatím není odesílatel a slíbit
 * něco, co nedorazí, je horší než nesbírat nic. Místo toho se po odeslání
 * otevře přímo tady na webu; e-mail slouží k tomu, abychom se ozvali, až
 * bude co říct.
 */

export interface LeadFormProps {
  /** Za co člověk e-mail nechává — rozlišuje kanály ve statistikách. */
  magnet: string;
  nadpis: string;
  popis: string;
  tlacitko: string;
  /** Věta po odeslání. */
  hotovo: string;
  /**
   * Materiál, který se po odeslání zpřístupní. `stahnout` udělá z odkazu
   * stahování souboru místo přechodu na stránku.
   */
  odkaz?: { href: string; popisek: string; stahnout?: boolean };
  /** Partnerský formulář sbírá i jméno a organizaci. */
  partner?: boolean;
  /** Tmavý blok se hodí doprostřed článku, světlý na stránku s formulářem. */
  varianta?: "tmavy" | "svetly";
  id?: string;
  /**
   * Nezaškrtnuté políčko s marketingovým souhlasem (text a verze z
   * `lib/marketing-souhlas`). Materiál dostane i ten, kdo ho nezaškrtne.
   */
  souhlas?: { verze: string; text: string; zvyraznene?: string };
  /**
   * Formulář, jehož jediným účelem je odběr (např. „pošlete mi tipy“):
   * odeslání = souhlas. Text souhlasu stojí přímo nad tlačítkem, políčko
   * by bylo navíc. Nepoužívat u formulářů, které vydávají materiál.
   */
  souhlasOdeslanim?: { verze: string; text: string };
  /** Nepovinné pole na křestní jméno. */
  jmeno?: boolean;
  /** Po odeslání přejít sem (děkovací stránka) místo zprávy na místě. */
  dekovaciStranka?: string;
}

export function LeadForm({
  magnet,
  nadpis,
  popis,
  tlacitko,
  hotovo,
  odkaz,
  partner = false,
  varianta = "tmavy",
  id,
  souhlas,
  souhlasOdeslanim,
  jmeno = false,
  dekovaciStranka,
}: LeadFormProps) {
  const [stav, setStav] = React.useState<"ceka" | "odesila" | "hotovo">("ceka");
  const [chyba, setChyba] = React.useState<string | null>(null);
  // Podepsaný odkaz na materiál za e-mail, pokud ho server vydal.
  const [soubor, setSoubor] = React.useState<string | null>(null);
  const tmavy = varianta === "tmavy";

  // Kolik lidí formulář vůbec vidí — jmenovatel pro podíl leadů.
  const obal = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const prvek = obal.current;
    if (!prvek || typeof IntersectionObserver === "undefined") return;
    const pozorovatel = new IntersectionObserver(
      (zaznamy) => {
        if (zaznamy.some((z) => z.isIntersecting)) {
          zmer("lead-formular-videt", undefined, { magnet });
          pozorovatel.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    pozorovatel.observe(prvek);
    return () => pozorovatel.disconnect();
  }, [magnet]);

  async function odesli(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (stav === "odesila") return;

    const form = event.currentTarget;
    const data = new FormData(form);

    setStav("odesila");
    setChyba(null);

    try {
      const odpoved = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          magnet,
          email: data.get("email"),
          jmeno: data.get("jmeno"),
          organizace: data.get("organizace"),
          telefon: data.get("telefon"),
          zprava: data.get("zprava"),
          marketing_consent: souhlasOdeslanim
            ? true
            : souhlas
              ? data.get("souhlas") === "ano"
              : false,
          marketing_consent_version: (souhlasOdeslanim ?? souhlas)?.verze ?? null,
          // Návnada pro roboty; člověk ji nevidí.
          web: data.get("web"),
          ...zapamatujPuvod(),
        }),
      });

      const telo = await odpoved.json().catch(() => null);
      if (!odpoved.ok) {
        throw new Error(telo?.error ?? "Odeslání se nepovedlo.");
      }
      const vydany =
        typeof telo?.soubor === "string" && telo.soubor.startsWith("/api/") ? telo.soubor : null;
      if (vydany) {
        setSoubor(vydany);
        zmer("lead-stazeno", undefined, { magnet, placement: "po-odeslani" });
        // Stažení se spustí samo; tlačítko níž je pro jistotu.
        const a = document.createElement("a");
        a.href = vydany;
        a.download = "";
        document.body.appendChild(a);
        a.click();
        a.remove();
      }

      zmer("lead-odeslano", undefined, { magnet });
      if (dekovaciStranka) {
        // Konverze „Lead“ (GA4, Meta) se pošle až z děkovací stránky —
        // a jen když na ni člověk přišel odesláním, ne přímým odkazem.
        try {
          sessionStorage.setItem("klidoo-lead", magnet);
          // Druhá šance na děkovací stránce: jen v tomto prohlížeči,
          // jen pro toho, kdo souhlas nezaškrtl.
          if (souhlas && data.get("souhlas") !== "ano") {
            sessionStorage.setItem("klidoo-lead-email", String(data.get("email") ?? ""));
          } else {
            sessionStorage.removeItem("klidoo-lead-email");
          }
        } catch {
          /* bez úložiště se konverze nezapočítá, nic víc */
        }
        window.location.assign(dekovaciStranka);
        return;
      }
      zmer("lead");
      setStav("hotovo");
    } catch (potiz) {
      setStav("ceka");
      setChyba(
        potiz instanceof Error
          ? potiz.message
          : "Odeslání se nepovedlo. Zkuste to prosím znovu.",
      );
    }
  }

  const poleTridy = cn(
    "w-full min-w-0 rounded-xl px-3.5 py-3 text-ink placeholder:text-ink-subtle",
    "border transition-colors focus:outline-none focus:ring-2",
    tmavy
      ? "border-transparent bg-surface focus:ring-vyzva-btn"
      : "border-line-strong bg-surface focus:border-brand focus:ring-brand/25",
  );

  return (
    <div
      id={id}
      ref={obal}
      className={cn("my-10 rounded-2xl p-6 sm:p-7", tmavy ? "bg-vyzva" : "card")}
    >
      <h3
        className={cn(
          "font-display text-xl font-semibold tracking-tight sm:text-2xl",
          tmavy ? "text-vyzva-ink" : "text-ink",
        )}
      >
        {nadpis}
      </h3>

      {stav === "hotovo" ? (
        <div className="mt-3 space-y-4">
          <p
            className={cn(
              "text-[0.95rem]",
              tmavy ? "text-[var(--vyzva-ink-muted)]" : "text-ink-muted",
            )}
          >
            {hotovo}
          </p>
          {soubor ? (
            <a
              href={soubor}
              download=""
              className={cn(
                "inline-flex h-11 items-center rounded-xl px-5 font-medium",
                tmavy
                  ? "bg-vyzva-btn text-[var(--vyzva-btn-ink)] hover:brightness-110"
                  : "bg-brand text-brand-ink hover:bg-brand-hover",
              )}
            >
              {odkaz?.popisek ?? "Stáhnout"}
            </a>
          ) : odkaz ? (
            <Link
              href={odkaz.href}
              {...(odkaz.stahnout ? { download: "", prefetch: false } : {})}
              className={cn(
                "inline-flex h-11 items-center rounded-xl px-5 font-medium",
                tmavy
                  ? "bg-vyzva-btn text-[var(--vyzva-btn-ink)] hover:brightness-110"
                  : "bg-brand text-brand-ink hover:bg-brand-hover",
              )}
            >
              {odkaz.popisek}
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          <p
            className={cn(
              "mt-2 text-[0.95rem]",
              tmavy ? "text-[var(--vyzva-ink-muted)]" : "text-ink-muted",
            )}
          >
            {popis}
          </p>

          <form onSubmit={odesli} className="mt-5 space-y-2.5" noValidate={false}>
            {partner ? (
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  name="jmeno"
                  type="text"
                  required
                  placeholder="Jméno a příjmení"
                  autoComplete="name"
                  className={poleTridy}
                />
                <input
                  name="organizace"
                  type="text"
                  placeholder="Kancelář nebo město"
                  autoComplete="organization"
                  className={poleTridy}
                />
              </div>
            ) : null}

            {jmeno ? (
              <input
                name="jmeno"
                type="text"
                placeholder="Křestní jméno (nepovinné)"
                autoComplete="given-name"
                aria-label="Křestní jméno, nepovinné"
                className={poleTridy}
              />
            ) : null}

            {(() => {
              const pole = (
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="vas@email.cz"
                  autoComplete="email"
                  aria-label="Váš e-mail"
                  className={cn(poleTridy, souhlas || souhlasOdeslanim ? "" : "flex-1 basis-56")}
                />
              );
              const tlacitkoOdeslat = (
                <button
                  type="submit"
                  disabled={stav === "odesila"}
                  className={cn(
                    "h-[3.125rem] shrink-0 rounded-xl px-5 font-semibold transition-all",
                    "disabled:cursor-progress disabled:opacity-60",
                    souhlas || souhlasOdeslanim ? "w-full" : "",
                    tmavy
                      ? "bg-vyzva-btn text-[var(--vyzva-btn-ink)] hover:brightness-110"
                      : "bg-brand text-brand-ink hover:bg-brand-hover",
                  )}
                >
                  {stav === "odesila" ? "Odesílám…" : tlacitko}
                </button>
              );
              if (souhlasOdeslanim) {
                return (
                  <>
                    {pole}
                    <p
                      className={cn(
                        "text-[0.95rem] leading-relaxed",
                        tmavy ? "text-[var(--vyzva-ink-muted)]" : "text-ink-muted",
                      )}
                    >
                      {souhlasOdeslanim.text}
                    </p>
                    {tlacitkoOdeslat}
                  </>
                );
              }
              if (!souhlas) {
                return (
                  <div className="flex flex-wrap gap-2.5">
                    {pole}
                    {tlacitkoOdeslat}
                  </div>
                );
              }
              // Se souhlasem: e-mail, políčko, tlačítko — políčko musí být
              // vidět dřív, než člověk klikne, jinak ho nikdo nezaškrtne.
              const zbytek = souhlas.zvyraznene && souhlas.text.startsWith(souhlas.zvyraznene)
                ? souhlas.text.slice(souhlas.zvyraznene.length)
                : null;
              return (
                <>
                  {pole}
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-[0.95rem] leading-relaxed",
                      tmavy
                        ? "border-white/15 text-[var(--vyzva-ink-muted)]"
                        : "border-line bg-surface text-ink-muted",
                    )}
                  >
                    <input
                      type="checkbox"
                      name="souhlas"
                      value="ano"
                      className="mt-0.5 h-5 w-5 shrink-0 rounded-md accent-[var(--brand)]"
                    />
                    <span>
                      {zbytek !== null ? (
                        <>
                          <strong className={tmavy ? "text-vyzva-ink" : "text-ink"}>
                            {souhlas.zvyraznene}
                          </strong>
                          {zbytek}
                        </>
                      ) : (
                        souhlas.text
                      )}
                    </span>
                  </label>
                  {tlacitkoOdeslat}
                </>
              );
            })()}

            {/* Návnada pro roboty. Skrytá před lidmi i odečítačkami. */}
            <input
              type="text"
              name="web"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="absolute left-[-9999px] h-px w-px opacity-0"
            />

            {chyba ? (
              <p className={cn("text-sm", tmavy ? "text-vyzva-ink" : "text-danger")}>
                {chyba}
              </p>
            ) : null}

            <p
              className={cn(
                "pt-1 text-xs",
                tmavy ? "text-[var(--vyzva-ink-muted)]" : "text-ink-subtle",
              )}
            >
              {souhlasOdeslanim
                ? "Nic jiného než tyhle tipy vám posílat nebudeme. Odhlásit se dá jedním klikem v každém e-mailu."
                : souhlas
                ? "Materiál si stáhnete hned po odeslání. E-maily posíláme jen tomu, kdo zaškrtne odběr, a odhlásit se dá jedním klikem."
                : "Pošleme vám materiál a k tomu pár zpráv o tom, jak Klidoo pomáhá s koordinací. Odhlásit se dá jedním klikem, odkaz je v každé zprávě."}
            </p>
            <PravniPoucka druh="odber" tmavy={tmavy} />
          </form>
        </>
      )}
    </div>
  );
}
