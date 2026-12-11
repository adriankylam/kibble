// Kibble Worker. Everything under public/ is served as static files without
// running this script; the Worker only answers /api/* (see "run_worker_first"
// in wrangler.jsonc) and runs the daily clean-up. Every endpoint is listed in
// ROUTES. lib/http.js is the shared kit's copy (mini-apps-shared kit/http.js);
// don't edit it here.
import { router } from './lib/http.js';
import * as progress from './routes/progress.js';

export const ROUTES = {
  'GET /api/v1/progress/:id': progress.read,
  'PUT /api/v1/progress/:id': progress.write,
  'DELETE /api/v1/progress/:id': progress.remove,
};

const api = router(ROUTES);

export default {
  async fetch(request, env, ctx) {
    const res = await api(request, env, ctx);
    if (res) return res;
    // Not an API path: the static assets, so 404s and redirects behave as before.
    return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  },

  // Daily: drop saves no device has changed for 180 days.
  async scheduled(_event, env) {
    await progress.cleanUp(env);
  },
};
