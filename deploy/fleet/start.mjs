// Real entry point. pm2 runs this file; server.mjs only defines things.
//
// Why a separate file: server.mjs used to decide "am I the entry point?" by comparing
// process.argv[1] with import.meta.url. Under pm2 that guess can be wrong, and when it was
// wrong the process stayed alive, reported `online`, and listened on nothing — the failure was
// invisible from pm2 and only showed up as a refused connection. An explicit entry point has no
// guess to get wrong, and importing server.mjs (tests, one-off reports) can never bind a port.
import { start } from "./server.mjs";

start();
