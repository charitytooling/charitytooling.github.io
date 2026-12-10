// mcp.charitytooling.com: CharityTooling's verbs for an agent.
//
// An agent connects, its person signs in to charitytooling.com and approves
// it, and from then on each verb runs as that person. See README.md.

import { createMcpHandler } from 'agents/mcp/server';
import {
  getOAuthProtectedResourceMetadataUrl,
  McpServer,
  oauthMetadataResponse,
  requireBearerAuth,
  type AuthInfo,
} from '@modelcontextprotocol/server';
import { authServerMetadata, envProblem, supabaseVerifier, type Env } from './auth';
import { callerFor } from './context';
import { registerCharityVerbs } from './verbs/charities';
import { registerFindVerbs } from './verbs/find';
import { registerSponsorVerbs } from './verbs/sponsors';
import { registerUserVerbs } from './verbs/users';

const ROUTE = '/mcp';
const VERSION = '0.2.0';

const INSTRUCTIONS = [
  'CharityTooling keeps each charity\'s list of sponsors and the people who work them.',
  'Every verb here acts as the person who signed in, and can do only what that person can do in the app.',
  'Call whoami first. Ids come from list_charities, list_members, find_user, find_sponsors and list_sponsors.',
  'Sponsors, their notes, follow-ups and donations can be read here and not changed: a note, a follow-up and a gift are written by a person, in the app.',
  'A refusal that says "not allowed" is the app\'s own rule, not a fault: tell your person, do not look for a way round it.',
  'invite_user and an approved decide_access_request send a real email. remove_member, revoke_invitation and set_account_suspended take access away. Confirm each of those with your person before calling it.',
  'This server never hands out a password, a sign-in link or a join code. Those are given by a person, in the app.',
].join(' ');

export function buildServer(env: Env, auth: AuthInfo): McpServer {
  const server = new McpServer({ name: 'charitytooling', version: VERSION }, { instructions: INSTRUCTIONS });
  const caller = callerFor(env, auth);
  registerFindVerbs(server, caller);
  registerSponsorVerbs(server, caller);
  registerCharityVerbs(server, caller);
  registerUserVerbs(server, caller);
  return server;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body, null, 2), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/' && request.method === 'GET') {
      return new Response(
        `CharityTooling MCP server, version ${VERSION}.\n\nAgents connect to ` +
          new URL(ROUTE, env.PUBLIC_URL || url.origin).toString() +
          '\nYou sign in to charitytooling.com and approve the agent; it then acts as you, and can do only what your account can.\n',
        { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
      );
    }

    const problem = envProblem(env);
    if (problem) return json({ error: 'server_misconfigured', error_description: problem }, 500);

    const serverUrl = new URL(ROUTE, env.PUBLIC_URL);

    // Where a client with no token learns who signs people in.
    if (url.pathname.startsWith('/.well-known/')) {
      try {
        const metadata = await authServerMetadata(env);
        return (
          oauthMetadataResponse(request, { oauthMetadata: metadata, resourceServerUrl: serverUrl, resourceName: 'CharityTooling' }) ??
          json({ error: 'not_found' }, 404)
        );
      } catch (err) {
        return json({ error: 'temporarily_unavailable', error_description: err instanceof Error ? err.message : String(err) }, 503);
      }
    }

    if (url.pathname !== ROUTE) return json({ error: 'not_found' }, 404);

    // The factory runs once per request, after the token is checked, so the
    // server it builds is already bound to one person.
    const handler = createMcpHandler(
      (ctx) => {
        if (!ctx.authInfo) throw new Error('No signed-in person on this request.');
        return buildServer(env, ctx.authInfo);
      },
      {
        route: ROUTE,
        allowedHostnames: [serverUrl.hostname],
        // Shows in the Worker's logs. Never the token: only what went wrong.
        onerror: (error) => console.error('mcp handler error:', error instanceof Error ? error.stack ?? error.message : error),
      },
    );

    // A browser's preflight carries no token; the handler answers it.
    if (request.method === 'OPTIONS') return handler.fetch(request);

    const gate = requireBearerAuth({
      verifier: supabaseVerifier(env),
      resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(serverUrl),
    });
    const auth = await gate(request);
    if (auth instanceof Response) return auth;

    return handler.fetch(request, { authInfo: auth });
  },
} satisfies ExportedHandler<Env>;
