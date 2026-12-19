// Keep the local demo available without silently deploying it to Vercel.
if (process.env.VERCEL === "1") {
  const required = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SITE_URL",
  ];
  const missing = required.filter((name) => !process.env[name]?.trim());
  if (missing.length) throw new Error("Missing deployment settings: " + missing.join(", "));
  for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "SITE_URL"]) {
    const value = process.env[name];
    const url = new URL(value);
    if (url.protocol !== "https:" || url.origin !== value)
      throw new Error(name + " must be an HTTPS origin without a trailing slash");
  }
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (key === process.env.SUPABASE_SERVICE_ROLE_KEY || key.startsWith("sb_secret_"))
    throw new Error("The Supabase public key must not be a secret key");
  if (!key.startsWith("sb_publishable_")) {
    let role;
    try {
      role = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role;
    } catch {}
    if (role !== "anon") throw new Error("Expected a publishable or legacy anon key");
  }
}

export default { devIndicators: false };
