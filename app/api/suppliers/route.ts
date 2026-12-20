import type { Row } from "../../../model";
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return Response.json([]);
  const result = await fetch(new URL("/functions/v1/utc", url), {
    headers: { Authorization: "Bearer " + process.env.UTC_EDGE_KEY },
    cache: "no-store",
  });
  if (!result.ok) return Response.json([], { status: 503 });
  const data: { slug: string; profile: Row["data"]; items: Row[] }[] =
    await result.json();
  return Response.json(
    data.map(({ slug, profile, items }) => ({
      slug,
      name: profile.Name,
      category: profile.Category,
      city: profile.City,
      products: items
        .filter(
          (r) =>
            ["Services", "Portfolio"].includes(r.kind) &&
            r.data.Status === "Published",
        )
        .map((r) => [r.data.Title, r.data.Sector, r.data.Details].join(" "))
        .join(" "),
    })),
  );
}
