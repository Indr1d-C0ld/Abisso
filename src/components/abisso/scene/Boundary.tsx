import { L } from "@/i18n/lang";
import { Component, type ReactNode } from "react";

/** Se WebGL manca o il motore 3D non arriva, il resto della pagina continua a funzionare. */
export class Boundary extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  render() {
    if (this.state.bad) {
      return (
        <div className="webgl-fallback" role="status">
          <strong>{L("Vista 3D non disponibile", "3D view not available")}</strong>
          <p>
            {L("Questo browser non ha concesso un contesto WebGL (accelerazione grafica disattivata o bloccata), oppure il motore 3D non si è scaricato: prova a ricaricare. Il calcolo, il diagramma e il rapporto restano validi nei pannelli a fianco.", "This browser did not grant a WebGL context (graphics acceleration is off or blocked), or the 3D engine failed to download: try reloading. The calculation, the diagram and the report in the side panels remain valid.")}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
