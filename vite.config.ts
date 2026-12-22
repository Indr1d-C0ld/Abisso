import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Base relativa: lo stesso build funziona servito alla radice, in una sottocartella
// o impacchettato (PWA/APK) senza riscrivere i percorsi.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 2000,
    rolldownOptions: {
      // Una pagina per lingua, stesso programma: la lingua la dice <html lang>.
      input: ["index.html", "en.html"].map((f) => fileURLToPath(new URL(f, import.meta.url))),
      output: {
        // React da solo, così l'interfaccia non trascina il motore 3D (che ha il suo pezzo, con
        // un nome stabile da un rilascio all'altro). Il resto lo dividono gli import().
        codeSplitting: {
          groups: [
            { name: "react", test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 2 },
            { name: "three", test: /[\\/]node_modules[\\/]three[\\/]build[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
});
