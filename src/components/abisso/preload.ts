import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { boatModelFor } from "@/components/abisso/boatModels";
import { CHARGE_MODELS, chargeModelFor } from "@/components/abisso/chargeModels";

/**
 * Mette in viaggio i modelli del caso corrente mentre il motore 3D si sta ancora scaricando.
 * Solo questi: gli altri si chiedono quando servono. Niente three.js qui, o tornerebbe nel
 * codice iniziale.
 */
export function preloadModels(input: SimInput) {
  const charge = chargeModelFor(input.weaponId);
  const urls = [boatModelFor(boatById(input.boatId).family, input.era).url, charge && CHARGE_MODELS[charge].url];
  for (const href of urls) {
    if (!href) continue;
    const link = document.createElement("link");
    // Stessa modalità della richiesta di three.js, altrimenti il file si scarica due volte.
    Object.assign(link, { rel: "preload", as: "fetch", crossOrigin: "anonymous", href });
    document.head.append(link);
  }
}
