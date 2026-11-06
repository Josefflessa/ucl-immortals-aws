import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import { Server as SocketIOServer } from "socket.io";
import { registerSocketHandlers } from "./server/handlers";
import type { RealtimeServer, RealtimeSocket } from "./server/realtime";
import type { RoomPlayerProfile } from "./shared/profileAppearance";

// Em dev o multiplayer roda via Socket.IO embutido no servidor do Vite, usando
// os mesmos handlers que o Durable Object executa em produção.
function vitePluginSocketIO(): Plugin {
  return {
    name: "vite-plugin-socket-io",
    configureServer(server) {
      if (!server.httpServer) return;
      const io = new SocketIOServer(server.httpServer, {
        cors: {
          origin: "*",
          methods: ["GET", "POST"]
        },
        perMessageDeflate: true,
        httpCompression: true,
      });
      // Fetch the authenticated account's permanent event-coach unlocks through the same
      // local Worker proxy used by the browser. The game handlers then enforce these IDs.
      io.use((socket, next) => {
        const cookie = socket.request.headers.cookie;
        if (!cookie) {
          (socket as unknown as RealtimeSocket).eventCoachIds = [];
          next();
          return;
        }
        const address = server.httpServer?.address();
        const port = address && typeof address === 'object' ? address.port : 3000;
        const local = (route: string) => fetch(`http://127.0.0.1:${port}${route}`, { headers: { cookie } });
        const optional = (route: string) => local(route).then(response => response.ok ? response.json() : null).catch(() => null);
        void Promise.all([local('/api/account/events'), optional('/api/auth/me'), optional('/api/account/album')])
          .then(async ([response, me, album]) => {
            const ids = response.ok ? (await response.json() as { eventCoaches?: unknown }).eventCoaches : [];
            (socket as unknown as RealtimeSocket).eventCoachIds = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
            // Same room profile the Worker builds in production, including the pitch used in home matches.
            const account = (me as { account?: RoomPlayerProfile } | null)?.account;
            if (account) {
              const pitchKey = (album as { pitchKey?: unknown } | null)?.pitchKey;
              (socket as unknown as RealtimeSocket).profile = {
                avatarKey: account.avatarKey,
                avatarUrl: account.avatarUrl,
                avatarBackgroundKey: account.avatarBackgroundKey,
                avatarFrameKey: account.avatarFrameKey,
                nameStyleKey: account.nameStyleKey,
                pitchKey: typeof pitchKey === 'string' ? pitchKey : null,
              };
            }
            next();
          })
          .catch(() => {
            (socket as unknown as RealtimeSocket).eventCoachIds = [];
            next();
          });
      });
      registerSocketHandlers(io as unknown as RealtimeServer);
      console.log("🔌 [Vite] Socket.io server integrated successfully!");
    }
  };
}

// Dev-only: the Única card editor (#unicas) saves a card's photo framing straight into
// UNIQUE_STYLE in PlayerCard.tsx. Only photoX / photoY / photoW of the selected card change.
function vitePluginUniqueStyleEditor(): Plugin {
  const file = path.resolve(import.meta.dirname, "client", "src", "components", "game", "PlayerCard.tsx");
  return {
    name: "vite-plugin-unique-style-editor",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__dev/kane-frame", (req, res) => {
        if (req.method !== "POST") { res.statusCode = 405; res.end(); return; }
        let body = "";
        req.on("data", chunk => { body += chunk; });
        req.on("end", async () => {
          try {
            const { level, left, top, width, height } = JSON.parse(body) as { level: number; left: number; top: number; width: number; height: number };
            const numbers = [left, top, width, height];
            if (![2, 3, 4, 5].includes(level) || numbers.some(n => typeof n !== "number" || !Number.isFinite(n) || n < -1 || n > 3)) throw new Error("dados inválidos");
            const fs = await import("node:fs/promises");
            const file = "client/src/components/game/AlbumLevelFrame.tsx";
            const source = await fs.readFile(file, "utf8");
            const start = source.indexOf("export const KANE_GALA_PLACEMENT");
            const end = source.indexOf("};", start);
            if (start < 0 || end < 0) throw new Error("KANE_GALA_PLACEMENT não encontrado");
            const block = source.slice(start, end);
            const line = new RegExp(String.raw`(\n\s*${level}: \{ left: )-?[\d.]+(, top: )-?[\d.]+(, width: )-?[\d.]+(, height: )-?[\d.]+( \})`);
            if (!line.test(block)) throw new Error(`nível ${level} não encontrado`);
            const r = (n: number) => Math.round(n * 10000) / 10000;
            const updated = block.replace(line, (_m, a: string, b: string, c: string, d: string, e: string) => `${a}${r(left)}${b}${r(top)}${c}${r(width)}${d}${r(height)}${e}`);
            await fs.writeFile(file, source.slice(0, start) + updated + source.slice(end));
            res.setHeader("content-type", "application/json");
            res.end(JSON.stringify({ ok: true }));
          } catch (error) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: error instanceof Error ? error.message : "erro" }));
          }
        });
      });
      server.middlewares.use("/__dev/unique-style", (req, res) => {
        if (req.method !== "POST") { res.statusCode = 405; res.end(); return; }
        let body = "";
        req.on("data", chunk => { body += chunk; });
        req.on("end", async () => {
          try {
            const { id, photoX, photoY, photoW } = JSON.parse(body) as { id: string; photoX: number; photoY: number; photoW: number };
            const numbers = [photoX, photoY, photoW];
            if (!/^[a-z0-9_]+_unico$/.test(id) || numbers.some(n => typeof n !== "number" || !Number.isFinite(n))) throw new Error("dados inválidos");
            const fs = await import("node:fs/promises");
            const source = await fs.readFile(file, "utf8");
            const entryPattern = new RegExp(`^[ \\t]*${id}:[ \\t]*\\{`, "m");
            const entry = entryPattern.exec(source);
            if (!entry) throw new Error(`carta ${id} não encontrada em UNIQUE_STYLE`);
            const entryStart = entry.index;
            const contentStart = entryStart + entry[0].length;
            const afterEntry = source.slice(contentStart);
            const nextEntry = /^[ \t]{2}[a-z0-9_]+_unico:[ \t]*\{/m.exec(afterEntry);
            const entryEnd = nextEntry ? contentStart + nextEntry.index : source.length;
            const block = source.slice(entryStart, entryEnd);
            const coordinates = /(photoX\s*:\s*)-?[\d.]+(\s*,\s*photoY\s*:\s*)-?[\d.]+(\s*,\s*photoW\s*:\s*)-?[\d.]+/;
            if (!coordinates.test(block)) throw new Error(`coordenadas da carta ${id} não encontradas`);
            const round = (n: number) => Math.round(n * 10) / 10;
            const updatedBlock = block.replace(coordinates, (_match, xLabel: string, yLabel: string, wLabel: string) => `${xLabel}${round(photoX)}${yLabel}${round(photoY)}${wLabel}${round(photoW)}`);
            await fs.writeFile(file, source.slice(0, entryStart) + updatedBlock + source.slice(entryEnd));
            res.setHeader("content-type", "application/json");
            res.end(JSON.stringify({ ok: true }));
          } catch (error) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: error instanceof Error ? error.message : "erro" }));
          }
        });
      });
    },
  };
}

// Catalogue and game-rule modules (client/src/lib and shared/game) grouped into the "catalog" and "engine" chunks.
const CATALOG_FILES = new Set([
  "gameData", "crests", "clubCatalog",
  "playerCatalog", "playerPhotoCatalog", "rarity",
]);
const ENGINE_FILES = new Set([
  "gameEngine", "missions", "matchNarrative", "discipline", "traits", "bets", "shop",
  "clubProjects", "coachPrime", "stadium", "market", "onlineReadiness", "historySnapshot", "random",
]);

export default defineConfig({
  plugins: [react(), tailwindcss(), vitePluginSocketIO(), vitePluginUniqueStyleEditor()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // Separate chunks download in parallel and stay cached independently:
        // third-party code rarely changes, the card catalogue and the game rules
        // change on their own schedules.
        manualChunks(id) {
          const file = id.split(path.sep).join("/");
          const inModule = (...names: string[]) => names.some(name => file.includes(`/node_modules/${name}/`));
          const libFile = file.match(/\/(?:client\/src\/lib|shared\/game)\/([^/]+)\.ts$/)?.[1];
          if (inModule("react", "react-dom", "scheduler")) return "react";
          if (inModule("framer-motion", "motion-dom", "motion-utils", "lucide-react", "sonner") || file.includes("/node_modules/@radix-ui/")) return "ui";
          if (inModule("socket.io-client", "engine.io-client", "socket.io-parser", "engine.io-parser")) return "realtime";
          if (file.includes("/shared/game/players/")) return "catalog";
          if (file.includes("/shared/game/engine/")) return "engine";
          if (!libFile) return undefined;
          if (CATALOG_FILES.has(libFile)) return "catalog";
          if (ENGINE_FILES.has(libFile) || libFile.startsWith("competition")) return "engine";
          return undefined;
        },
      },
    },
  },
  server: {
    port: 3000,
    strictPort: false, // Will find next available port if 3000 is busy
    host: true,
    // A UI local deve conversar com o Worker local, que mantém o D1 e os
    // Durable Objects separados da produção. Assim o cadastro/login pode ser
    // testado sem publicar cada alteração.
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8787",
        changeOrigin: false,
        ws: true,
      },
    },
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
