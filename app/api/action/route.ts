export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return Response.json({ error: "Unavailable" }, { status: 503 });
  const result = await fetch(new URL("/functions/v1/utc", url), {
    method: "POST",
    headers: {
      Authorization:
        req.headers.get("authorization") ||
        "Bearer " + process.env.UTC_EDGE_KEY,
    },
    body: await req.formData(),
  });
  if (!result.ok)
    return Response.json(
      { error: "Request failed. Check your details and permissions." },
      { status: result.status },
    );
  return Response.json(await result.json());
}
