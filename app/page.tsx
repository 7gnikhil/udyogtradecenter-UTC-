import Portal from "./portal";
import Market from "./market";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ dashboard?: string; site?: string }>;
}) {
  const params = await searchParams;
  if (params.dashboard && !params.site) return <Portal />;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return <Market slug={params.site} initial={[]} />;
  const endpoint = new URL("/functions/v1/utc", url);
  if (params.site) endpoint.searchParams.set("site", params.site);
  const result = await fetch(endpoint, {
    headers: { Authorization: "Bearer " + process.env.UTC_EDGE_KEY },
    cache: "no-store",
  });
  if (!result.ok) throw Error("Directory unavailable");
  const initial = await result.json();
  return <Market initial={initial} slug={params.site} />;
}
