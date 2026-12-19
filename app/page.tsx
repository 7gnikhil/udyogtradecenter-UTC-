import { createClient } from "@supabase/supabase-js";
import { web, Row } from "../model";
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
  const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  let query = db
    .from("companies")
    .select("company_id,slug,name,gst_checked,udyam_checked,featured,joined")
    .eq("approved", true)
    .order("featured", { ascending: false });
  if (params.site) query = query.eq("slug", params.site);
  const cs = (await query.throwOnError()).data;
  const rows: Row[] = cs.length
    ? (
        await db
          .from("entries")
          .select()
          .in(
            "company_id",
            cs.map((c) => c.company_id),
          )
          .in("kind", web)
          .eq("data->>Status", "Published")
          .throwOnError()
      ).data
    : [];
  const initial = cs.flatMap((c) => {
    const items = rows.filter((r) => r.company_id === c.company_id),
      profile = items.find((r) => r.kind === "Profile")?.data;
    if (!profile) return [];
    return [
      {
        slug: c.slug,
        items,
        profile,
        featured: c.featured,
        joined: c.joined,
        gst: !!c.gst_checked && c.gst_checked === profile.GSTIN,
        udyam: !!c.udyam_checked && c.udyam_checked === profile.Udyam,
      },
    ];
  });
  return <Market initial={initial} slug={params.site} />;
}
