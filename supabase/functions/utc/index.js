import { createClient } from "npm:@supabase/supabase-js@2";
Deno.serve(async (req) => {
  try {
    const url = Deno.env.get("SUPABASE_URL"),
      db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), {
        auth: { persistSession: false },
      });
    if (req.method === "GET") {
      const params = new URL(req.url).searchParams;
      let query = db
        .from("companies")
        .select(
          "company_id,slug,name,gst_checked,udyam_checked,featured,joined",
        )
        .eq("approved", true)
        .order("featured", { ascending: false });
      if (params.get("site")) query = query.eq("slug", params.get("site"));
      const cs = (await query.throwOnError()).data;
      const rows = cs.length
        ? (
            await db
              .from("entries")
              .select()
              .in(
                "company_id",
                cs.map((c) => c.company_id),
              )
              .in("kind", [
                "Profile",
                "Portfolio",
                "Services",
                "Gallery",
                "News",
                "Jobs",
              ])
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

      return Response.json(initial);
    }
    if (req.method !== "POST") throw Error();
    const f = await req.formData(),
      get = (key) => String(f.get(key) || "").trim();
    const { data: c } = await db
      .from("companies")
      .select()
      .eq("slug", get("slug"))
      .single();
    if (!c) throw Error();
    const company_id = c.company_id,
      kind = get("kind");
    if (kind !== "invite") {
      if (!c.approved) throw Error();
      const { data } = await db
        .from("entries")
        .select("id")
        .eq("company_id", company_id)
        .eq("kind", "Profile")
        .eq("data->>Status", "Published")
        .single();
      if (!data) throw Error();
    }
    if (kind === "invite") {
      const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
      if (!token || (await db.auth.getUser(token)).error) throw Error();
      const client = createClient(url, Deno.env.get("SUPABASE_ANON_KEY"), {
        global: {
          headers: { Authorization: req.headers.get("authorization") || "" },
        },
      });
      const email = get("email").toLowerCase(),
        role = get("role");
      const { error } = await client
        .from("members")
        .insert({ company_id, email, role });
      if (error) throw error;
      const sent = await db.auth.admin.inviteUserByEmail(email, {
        redirectTo: "https://udyogtradecenter.vercel.app" + "/?dashboard=1",
      });
      return Response.json({
        message: sent.error
          ? "Access granted. Invitation email unavailable. Ask the user to sign in by magic link."
          : "Invitation sent",
      });
    }
    if (
      !["Applications", "Enquiries"].includes(kind) ||
      !get("Name") ||
      !get("Email").includes("@")
    )
      throw Error();
    const file = f.get("File");
    let File = "";
    if (file instanceof Blob && file.size) {
      if (file.size > 4000000) throw Error();
      File = company_id + "/" + kind + "/" + crypto.randomUUID();
      const { error } = await db.storage
        .from("private")
        .upload(File, file, { contentType: "application/octet-stream" });
      if (error) throw error;
    }
    const { error } = await db.from("entries").insert({
      company_id,
      kind,
      data: {
        Name: get("Name"),
        Email: get("Email"),
        Phone: get("Phone"),
        Quantity: get("Quantity"),
        Subject: get("Subject"),
        Details: get("Details"),
        Status: "New",
        File,
      },
    });
    if (error) throw error;
    return Response.json({ message: "Submitted successfully" });
  } catch {
    return Response.json(
      { error: "Request failed. Check details and permissions." },
      { status: 400 },
    );
  }
});
