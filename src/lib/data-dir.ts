import path from "path";

/**
 * Resolves the data directory path.
 *
 * In standalone mode (Synology), server.js calls process.chdir(__dirname)
 * so process.cwd() becomes .next/standalone/ — data stored there gets
 * wiped on every build.
 *
 * Set DATA_DIR env var in production to a stable path outside .next/.
 * Falls back to process.cwd()/data for local development.
 */
export const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), "data");
