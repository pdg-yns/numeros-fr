import type { Server } from 'node:http';

/** Crée le serveur HTTP de l'API, sans le démarrer. */
export function createServer(): Server;
/** Démarre l'API (par défaut 127.0.0.1:8080, ou les variables PORT et HOST). */
export function serve(options?: { port?: number; host?: string }): Promise<Server>;
