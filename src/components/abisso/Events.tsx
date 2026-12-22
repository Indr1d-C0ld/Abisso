import { L } from "@/i18n/lang";
import { useState } from "react";
import { eventIntact, type HistEvent } from "@/data/events";
import type { SimInput } from "@/data/types";

export function EventLibrary({ events, onLoad }: { events: HistEvent[]; onLoad: (id: string) => void }) {
  const [id, setId] = useState(events[0]?.id ?? "");
  const event = events.find((e) => e.id === id) ?? events[0];
  if (!event) return null;
  return (
    <div className="workspace casi">
      <section className="scroll-col left">
        <p className="meta">{L("Casi documentati", "Documented cases")}</p>
        <p className="note">
          {L("Perdite o catture legate ai battelli di questo archivio. Si richiama il colpo solo quando un rapporto dice l’arma. Lo scarto in metri, quasi sempre, non c’è.", "Losses or captures of boats in this archive. The attack is recreated only when a report names the weapon. The miss distance in metres is almost never on record.")}
        </p>
        {events.map((e) => (
          <button key={e.id} type="button" className="hist" data-on={event.id === e.id} onClick={() => setId(e.id)}>
            <strong>
              {e.date} · {e.boat}
            </strong>
            <small>
              {e.recreable ? L("Ipotesi richiamabile", "Reconstruction available") : L("Fuori dalle cariche di questo studio", "Weapon not covered by this study")} · {e.attacker}
            </small>
          </button>
        ))}
      </section>
      <section className="scroll-col">
        <EventCard event={event} onLoad={onLoad} />
      </section>
    </div>
  );
}

export function EventCard({
  event,
  input,
  onLoad,
}: {
  event: HistEvent;
  input?: SimInput;
  onLoad?: (id: string) => void;
}) {
  const intact = input ? eventIntact(event, input) : false;
  return (
    <article className="event-card">
      <p className="meta">{onLoad ? L("Scheda", "Record") : L("Caso richiamato", "Loaded case")}</p>
      <h3>
        {event.boat} · {event.date}
      </h3>
      <p>
        {event.klass}. {event.place}. {event.attacker}.
      </p>
      <p>{event.result}</p>
      {!event.recreable && <p>{event.whyNot}</p>}
      {input && event.recreable && (
        <p className="note">{intact ? L("I comandi sono ancora l’ipotesi di questa scheda.", "The controls still match this record’s assumptions.") : L("Hai mosso i comandi: non è più l’ipotesi di partenza.", "You have moved the controls: this is no longer the starting assumption.")}</p>
      )}
      <p className="meta">{L("Documentato", "Documented")}</p>
      <ul>
        {event.known.map((k) => (
          <li key={k}>{k}</li>
        ))}
      </ul>
      {event.assumed.length > 0 && (
        <>
          <p className="meta">{L("Ipotesi del modello", "Model assumptions")}</p>
          <ul>
            {event.assumed.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
        </>
      )}
      <p className="meta">{L("Fonti", "Sources")}</p>
      <ul>
        {event.sources.map((k) => (
          <li key={k}>{k}</li>
        ))}
      </ul>
      {onLoad && (
        <button type="button" className="preset" onClick={() => onLoad(event.id)}>
          {event.recreable ? L("Ricostruisci nello studio", "Reconstruct in the studio") : L("Apri il battello, senza il colpo", "Open the boat, without the attack")}
        </button>
      )}
    </article>
  );
}
