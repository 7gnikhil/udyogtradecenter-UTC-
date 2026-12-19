import { createClient } from "@supabase/supabase-js";
export async function POST(req: Request) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!,
      db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
      });
    const f = await req.formData(),
      get = (key: string) => String(f.get(key) || "").trim();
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
      const client = createClient(
        url,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          global: {
            headers: { Authorization: req.headers.get("authorization") || "" },
          },
        },
      );
      const email = get("email").toLowerCase(),
        role = get("role");
      const { error } = await client
        .from("members")
        .insert({ company_id, email, role });
      if (error) throw error;
      const sent = await db.auth.admin.inviteUserByEmail(email, {
        redirectTo: process.env.SITE_URL + "/?dashboard=1",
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
}
