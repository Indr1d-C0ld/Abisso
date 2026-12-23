import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { ShockLens } from "@/render/ShockLens";
import type { Timeline } from "@/sim/timeline";

/**
 * Post-processing. Con il composer il tone mapping del renderer non arriva più allo
 * schermo, quindi è un effetto esplicito (ACES, come prima).
 * - Controllo: tone mapping e antialiasing, lettura neutra.
 * - Atlantico: occlusione ambientale (qualità alta), bloom sui lampi, vignettatura leggera.
 * Il composer non accetta figli vuoti: ogni combinazione è una lista esplicita.
 */
export function PostFX({ mode, quality, timeline, rooms }: { mode: "controllo" | "atlantico"; quality: "alta" | "media"; timeline: Timeline; rooms: "visita" | "spaccato" | null }) {
  if (rooms === "visita") {
    // Dentro i locali: occlusione a scala d'uomo, alone attorno alle lampade, niente onda d'urto.
    return quality === "alta" ? (
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={0.32} intensity={2.4} distanceFalloff={0.35} quality="medium" />
        <Bloom mipmapBlur intensity={0.55} luminanceThreshold={0.92} luminanceSmoothing={0.25} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.3} darkness={0.36} />
        <SMAA />
      </EffectComposer>
    ) : (
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.55} luminanceThreshold={0.92} luminanceSmoothing={0.25} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.3} darkness={0.36} />
        <SMAA />
      </EffectComposer>
    );
  }
  if (mode === "controllo") {
    return (
      <EffectComposer multisampling={0}>
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
      </EffectComposer>
    );
  }
  if (quality === "media") {
    return (
      <EffectComposer multisampling={0}>
        <ShockLens timeline={timeline} />
        <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.86} luminanceSmoothing={0.2} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.32} darkness={0.42} />
        <SMAA />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={0}>
      <N8AO aoRadius={rooms ? 0.6 : 2.2} intensity={2.2} distanceFalloff={0.6} quality="medium" />
      <ShockLens timeline={timeline} />
      <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.86} luminanceSmoothing={0.2} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.32} darkness={0.42} />
      <SMAA />
    </EffectComposer>
  );
}
