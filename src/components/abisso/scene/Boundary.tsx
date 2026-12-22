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
          <strong>Vista 3D non disponibile</strong>
          <p>
            Questo browser non ha concesso un contesto WebGL (accelerazione grafica disattivata o
            bloccata), oppure il motore 3D non si è scaricato: prova a ricaricare. Il calcolo, il diagramma e il rapporto restano validi nei pannelli a fianco.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
