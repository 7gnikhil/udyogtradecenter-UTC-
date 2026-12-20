import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

// Read the public Auth settings so enabling the provider needs no redeploy.
export function GoogleSignIn({
  client,
  listing,
  disabled,
  onError,
}: {
  client: SupabaseClient;
  listing: boolean;
  disabled: boolean;
  onError: (message: string) => void;
}) {
  const [available, enable] = useState(false);
  const [starting, start] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    const clear = () => start(false);
    window.addEventListener("pageshow", clear);
    fetch(new URL("/auth/v1/settings", process.env.NEXT_PUBLIC_SUPABASE_URL!), {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
      cache: "no-store",
      signal: abort.signal,
    })
      .then(async (r) => {
        if (r.ok && (await r.json()).external?.google === true) enable(true);
      })
      .catch(() => {
        /* Email remains available when settings are unreachable. */
      });
    return () => {
      abort.abort();
      window.removeEventListener("pageshow", clear);
    };
  }, []);
  if (!available) return null;
  async function signIn() {
    if (starting || disabled) return;
    start(true);
    onError("");
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo:
            location.origin + "/?dashboard=" + (listing ? "new" : "1"),
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch {
      start(false);
      onError("Couldn’t start Google sign-in. Try again or use your email.");
    }
  }
  return (
    <>
      <button
        type="button"
        className="google-login"
        disabled={disabled || starting}
        onClick={signIn}
      >
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
          <path
            fill="#4285F4"
            d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84a10.12 10.12 0 0 1-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17Z"
          />
          <path
            fill="#34A853"
            d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7A22 22 0 0 0 24 46Z"
          />
          <path
            fill="#FBBC05"
            d="M11.69 28.18a13.23 13.23 0 0 1 0-8.36v-5.7H4.34a22 22 0 0 0 0 19.76Z"
          />
          <path
            fill="#EA4335"
            d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2A22 22 0 0 0 4.34 14.12l7.35 5.7C13.42 14.62 18.27 10.75 24 10.75Z"
          />
        </svg>
        {starting ? "Opening Google…" : "Continue with Google"}
      </button>
      <div className="auth-divider">or use email</div>
    </>
  );
}
