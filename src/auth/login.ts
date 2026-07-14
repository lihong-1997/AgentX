import {
  getSupabaseClient,
  getValidSession,
  getCurrentUser,
  clearLocalSession,
  OAUTH_CALLBACK_PORT,
  OAUTH_CALLBACK_PATH,
  OAUTH_REDIRECT_URL,
} from "../supabase/client";

export interface LoginResult {
  success: boolean;
  email?: string;
  name?: string;
  error?: string;
}

export interface LogoutResult {
  success: boolean;
  error?: string;
}

/** Open a URL in the default browser (best-effort, cross-platform). */
function openBrowser(url: string): void {
  try {
    if (process.platform === "win32") {
      Bun.spawn(["cmd", "/c", "start", "", url], {
        stdio: ["ignore", "ignore", "ignore"],
      });
    } else if (process.platform === "darwin") {
      Bun.spawn(["open", url], { stdio: ["ignore", "ignore", "ignore"] });
    } else {
      Bun.spawn(["xdg-open", url], { stdio: ["ignore", "ignore", "ignore"] });
    }
  } catch {
    // ignore; the URL is printed so the user can open it manually
  }
}

function timeout(ms: number): Promise<null> {
  return new Promise((resolve) => setTimeout(() => resolve(null), ms));
}

function htmlPage(title: string, body: string, ok: boolean): string {
  const color = ok ? "#16a34a" : "#dc2626";
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>` +
    `<style>body{font-family:system-ui,sans-serif;display:flex;align-items:center;` +
    `justify-content:center;height:100vh;margin:0;background:#0a0a0a;color:#e5e5e5}` +
    `h1{color:${color}}</style></head><body><div style="text-align:center">` +
    `<h1>${title}</h1><p>${body}</p></div></body></html>`;
}

/**
 * Run the GitHub OAuth (PKCE) login flow:
 *  1. start a local callback server on port 4319
 *  2. get the OAuth URL from Supabase and open the browser
 *  3. exchange the returned code for a session (persisted to ~/.agentx)
 */
export async function doLogin(): Promise<LoginResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      error:
        "Supabase is not configured. Set AGENTX_SUPABASE_URL and AGENTX_SUPABASE_ANON_KEY first.",
    };
  }

  let resolveCode: (code: string | null) => void = () => {};
  const codePromise = new Promise<string | null>((resolve) => {
    resolveCode = resolve;
  });

  const server = Bun.serve({
    port: OAUTH_CALLBACK_PORT,
    fetch(req) {
      const url = new URL(req.url);
      if (url.pathname !== OAUTH_CALLBACK_PATH) {
        return new Response("Not found", { status: 404 });
      }
      const code = url.searchParams.get("code");
      const err = url.searchParams.get("error_description") || url.searchParams.get("error");
      if (code) {
        resolveCode(code);
        return new Response(
          htmlPage("Login successful", "You can close this tab and return to the terminal.", true),
          { headers: { "content-type": "text/html; charset=utf-8" } }
        );
      }
      resolveCode(null);
      return new Response(
        htmlPage("Login failed", err || "No authorization code received.", false),
        { headers: { "content-type": "text/html; charset=utf-8" } }
      );
    },
  });

  try {
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "github",
      options: {
        redirectTo: OAUTH_REDIRECT_URL,
        skipBrowserRedirect: true,
      },
    });
    if (error || !data?.url) {
      return {
        success: false,
        error: error?.message || "Supabase returned no OAuth URL.",
      };
    }

    console.log(`Opening browser for GitHub login...`);
    console.log(`If it does not open, visit:\n  ${data.url}\n`);
    openBrowser(data.url);

    const code = await Promise.race([codePromise, timeout(120_000)]);
    if (!code) {
      return { success: false, error: "Login timed out or was cancelled." };
    }

    const { error: exErr } = await client.auth.exchangeCodeForSession(code);
    if (exErr) {
      return { success: false, error: exErr.message };
    }

    const user = await getCurrentUser();
    return { success: true, email: user?.email, name: user?.name };
  } finally {
    server.stop(true);
  }
}

/** Log out: invalidate the session server-side and clear local credentials. */
export async function doLogout(): Promise<LogoutResult> {
  const client = getSupabaseClient();
  if (!client) {
    clearLocalSession();
    return { success: true };
  }
  // Ensure we had a session before attempting sign-out.
  const session = await getValidSession().catch(() => null);
  if (session) {
    const { error } = await client.auth.signOut();
    if (error) {
      // Still clear locally even if the server call failed.
      clearLocalSession();
      return { success: false, error: error.message };
    }
  } else {
    clearLocalSession();
  }
  return { success: true };
}
