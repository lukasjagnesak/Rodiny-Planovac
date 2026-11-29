"use client";

import * as React from "react";
import { VyzvaRegistrace } from "@/components/web/vyzva-registrace";
import { useZakladajiciVolno } from "@/components/web/zakladajici";
import { ZAKLADAJICI } from "@/lib/tarify";
import { cn } from "@/lib/format";
import { LeadForm } from "@/components/web/lead-form";
import { MARKETING_SOUHLAS } from "@/lib/marketing-souhlas";

/**
 * Formulář, za kterým je plánovač: e-mail povinný, marketingový souhlas
 * dobrovolný a nezaškrtnutý. Plánovač dostane každý, kdo vyplní e-mail —
 * podmínit ho souhlasem s marketingem GDPR nedovoluje (souhlas musí být
 * svobodný). Posílat obchodní sdělení smíme jen těm, kdo políčko zaškrtli.
 */
export function PlanovacFormular({ id }: { id?: string }) {
  return (
    <LeadForm
      id={id}
      varianta="svetly"
      magnet="vanocni-planovac"
      nadpis="Získejte plánovač zdarma"
      popis={`Napište e-mail a PDF se vám hned stáhne. Zaškrtnete-li souhlas níž, pošleme vám do 23. 12. i pět krátkých tipů, jak Vánoce ve dvou domovech zvládnout.`}
      tlacitko="Získat plánovač zdarma"
      hotovo="Hotovo, plánovač se stahuje. Kdyby se stahování nespustilo, klepněte na tlačítko."
      odkaz={{ href: "/vanocni-planovac", popisek: "Stáhnout plánovač (PDF)" }}
      souhlas={MARKETING_SOUHLAS}
      jmeno
    />
  );
}

/** Skok na formulář s plánovačem na téže stránce. */
export function ZiskatPlanovac({ className }: { className?: string }) {
  return (
    <a
      href="#planovac"
      className={cn(
        "inline-flex h-12 items-center justify-center rounded-xl bg-brand px-6 font-semibold text-brand-ink transition-colors hover:bg-brand-hover",
        className,
      )}
    >
      Získat plánovač zdarma
    </a>
  );
}

function mist(n: number): string {
  if (n === 1) return "1 místo";
  if (n >= 2 && n <= 4) return `${n} místa`;
  return `${n} míst`;
}

/** Druhá nabídka: plán v telefonu obou rodičů. Počet míst živě z databáze. */
export function NabidkaKlidoo({ misto }: { misto: string }) {
  const volno = useZakladajiciVolno();
  return (
    <div className="my-10 rounded-2xl bg-vyzva p-6 sm:p-8">
      <h2 className="font-display text-xl font-semibold tracking-tight text-vyzva-ink sm:text-2xl">
        Plán v telefonu obou rodičů
      </h2>
      <p className="mt-2 text-[0.95rem] leading-relaxed text-[var(--vyzva-ink-muted)]">
        V Klidoo uvidíte domluvené Vánoce oba: u každé předávky je napsané, kdo jede, den
        předem přijde připomínka a výdaje za dárky se rozdělí samy. Funguje, i když ho zatím
        používáte jen vy.
        {ZAKLADAJICI.aktivni && typeof volno === "number" && volno > 0
          ? ` Prvních ${ZAKLADAJICI.mist} rodin má rok zdarma, bez karty — zbývá ${mist(volno)}.`
          : null}
      </p>
      <VyzvaRegistrace
        stranka="vanocni-planovac"
        misto={misto}
        className="mt-5 inline-flex h-12 items-center rounded-xl bg-vyzva-btn px-6 font-semibold text-[var(--vyzva-btn-ink)] transition-all hover:brightness-110"
      >
        Založit rodinu zdarma
      </VyzvaRegistrace>
    </div>
  );
}
