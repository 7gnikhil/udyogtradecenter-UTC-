"use client";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  CarFront,
  Factory,
  MapPin,
  Package,
  Pill,
  Search,
  Storefront,
  WhatsappLogo,
  Wheat,
  Wrench,
  X,
  Zap,
} from "./icons";
import { Brand } from "./brand";
import { useState, useEffect } from "react";

import { industries } from "../industries";
import { categories, Row, web, blank } from "../model";
type Listing = {
  slug: string;
  profile: Row["data"];
  items: Row[];
  gst: boolean;
  udyam: boolean;
  featured: boolean;
  joined: string;
};
const icons = [Factory, Boxes, Package, Pill, CarFront, Wheat, Zap, Wrench];
export default function Market({
  initial,
  slug,
}: {
  initial: Listing[];
  slug?: string;
}) {
  const [all, set] = useState(initial),
    [cat, C] = useState(""),
    [q, Q] = useState(""),
    [city, Y] = useState(""),
    [form, F] = useState(""),
    [subject, T] = useState(""),
    [message, M] = useState("");
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL)
      set(
        JSON.parse(localStorage.companies || "[]").flatMap(
          (c: typeof blank) => {
            const items: Row[] = JSON.parse(
                localStorage.getItem(c.company_id) || "[]",
              ).filter(
                (r: Row) =>
                  web.includes(r.kind) && r.data.Status === "Published",
              ),
              profile = items.find((r) => r.kind === "Profile")?.data;
            return profile && c.approved
              ? [
                  {
                    ...c,
                    profile,
                    items,
                    gst: c.gst_checked && c.gst_checked === profile.GSTIN,
                    udyam: c.udyam_checked && c.udyam_checked === profile.Udyam,
                  },
                ]
              : [];
          },
        ),
      );
  }, []);
  const current = all.find((c) => c.slug === slug),
    matches = all.filter(
      (c) =>
        (!cat || c.profile.Category === cat) &&
        (!city || c.profile.City === city) &&
        c.items.some((r) =>
          Object.entries(r.data).some(
            ([k, v]) =>
              k !== "Image" && v.toLowerCase().includes(q.toLowerCase()),
          ),
        ),
    );
  const badges = (c: Listing) => (
    <div className="trust">
      {c.gst && (
        <span>
          <BadgeCheck /> GSTIN verified
        </span>
      )}
      {c.udyam && (
        <span>
          <BadgeCheck /> Udyam verified
        </span>
      )}
      {c.joined && "Member since " + c.joined.slice(0, 4)}
    </div>
  );
  return (
    <div className="market">
      <header className="mast">
        <Brand />
        <div className="grow" />
        <a href="/#how">How UTC works</a>
        <a href="/?dashboard=1">Dashboard</a>
        <a className="orange" href="/?dashboard=new">
          List your company <ArrowUpRight />
        </a>
      </header>
      {!slug ? (
        <>
          <div className="hero">
            <div className="wrap">
              <small>BUYERS &amp; SUPPLIERS</small>
              <h1>
                Find the right supplier
                <br />
                for your <span>business.</span>
              </h1>
              <p>
                Compare Indian suppliers, view their products and request a
                quote.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  location.hash = "companies";
                }}
              >
                <Search />
                <input
                  placeholder="Search companies, products, services"
                  value={q}
                  onChange={(e) => Q(e.target.value)}
                />
                <button className="orange">
                  Search <ArrowRight />
                </button>
              </form>
            </div>
          </div>
          <div className="wrap">
            <header>
              <h2>Browse by category</h2>
              <button
                onClick={() => {
                  Q("");
                  C("");
                  Y("");
                  location.hash = "companies";
                }}
              >
                All categories <ArrowRight />
              </button>
            </header>
            <div className="sectors">
              {categories.map((name, i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={name}
                    aria-pressed={cat === name}
                    onClick={() => {
                      C(name === cat ? "" : name);
                      location.hash = "companies";
                    }}
                  >
                    <Icon />
                    {name}
                  </button>
                );
              })}
            </div>
            <header id="companies">
              <h2 className="grow">{cat || "Company directory"}</h2>
              <select
                aria-label="Industry"
                style={{ maxWidth: "100%" }}
                value={cat}
                onChange={(e) => C(e.target.value)}
              >
                <option value="">All industries</option>
                {Array.from(
                  new Set([
                    ...industries,
                    ...all.map((c) => c.profile.Category).filter(Boolean),
                  ]),
                )
                  .sort()
                  .map((x) => (
                    <option key={x}>{x}</option>
                  ))}
              </select>
              <select
                aria-label="City"
                value={city}
                onChange={(e) => Y(e.target.value)}
              >
                <option value="">All cities</option>
                {Array.from(new Set(all.map((c) => c.profile.City))).map(
                  (x) => (
                    <option key={x}>{x}</option>
                  ),
                )}
              </select>
            </header>
            <div className="grid gap-4 md:grid-cols-3">
              {matches.map((c) => (
                <a
                  className="panel block"
                  key={c.slug}
                  href={"/?site=" + c.slug}
                >
                  {c.profile.Image && <img src={c.profile.Image} alt="" />}
                  <h2>{c.profile.Name}</h2>
                  <p className="listing-place">
                    <MapPin /> {c.profile.City} · {c.profile.Category}
                  </p>
                  {badges(c)}
                  {c.featured && "Featured"}
                </a>
              ))}
            </div>
            {!matches.length && (
              <div className="empty">
                <Factory />
                <div>
                  <h3>
                    {all.length
                      ? "No matching companies"
                      : "Be the first to list your company"}
                  </h3>
                  <p>
                    {all.length
                      ? "Try another city or category."
                      : "Publish your portfolio and receive buyer enquiries for free."}
                  </p>
                </div>
                <a href="/?dashboard=new">
                  List for free <ArrowRight />
                </a>
              </div>
            )}
            <section id="how">
              <h2>How UTC works</h2>
              <div className="grid md:grid-cols-2 gap-5">
                <article className="panel">
                  <Search />
                  <h3>Find a supplier</h3>
                  <p>
                    Search for a product, such as a bottle cap mould. Filter by
                    city, open a company profile and compare materials, photos
                    and specifications.
                  </p>
                  <p>
                    Choose <strong>Request quote</strong>, enter your quantity
                    and attach a drawing if needed. The supplier receives your
                    request and can contact you directly. No buyer account is
                    required.
                  </p>
                  <a href="#companies">
                    Explore companies <ArrowRight />
                  </a>
                </article>
                <article className="panel">
                  <Storefront />
                  <h3>List your business</h3>
                  <p>
                    Verify your work email and create a free workspace. Add your
                    company details, upload photos and publish your profile for
                    review. Once approved, buyers can find you in the directory.
                  </p>
                  <p>
                    When a buyer requests a quote, open the enquiry in your
                    private dashboard. Prepare a quotation, record the order and
                    issue an invoice in the same workspace.
                  </p>
                  <a href="/?dashboard=new">
                    Start a free listing <ArrowRight />
                  </a>
                </article>
              </div>
            </section>
          </div>
        </>
      ) : !current ? (
        <div className="wrap">
          This listing is unavailable or awaiting approval.
        </div>
      ) : (
        <div className="wrap">
          <header>
            <h1>{current.profile.Name}</h1>
            <button
              className="orange"
              onClick={() => {
                T("");
                F("Enquiries");
              }}
            >
              Send enquiry
            </button>
          </header>
          {badges(current)}
          {current.profile.Phone && (
            <a
              href={
                "https://wa.me/" +
                current.profile.Phone.replace(/\D/g, "").replace(
                  /^(\d{10})$/,
                  "91$1",
                )
              }
            >
              <WhatsappLogo /> WhatsApp supplier
            </a>
          )}
          {web.map((k) => {
            const items = current.items.filter((r) => r.kind === k);
            return (
              items.length > 0 && (
                <section key={k}>
                  <h2>{k}</h2>
                  <div className="grid gap-4 md:grid-cols-3">
                    {items.map((r) => (
                      <article className="panel" key={r.id}>
                        {r.data.Image && (
                          <img
                            src={r.data.Image}
                            alt={r.data.Title || r.data.Name}
                          />
                        )}
                        <h3>{r.data.Title}</h3>
                        {Object.entries(r.data).map(
                          ([key, v]) =>
                            !["Image", "Status", "Title"].includes(key) &&
                            v && (
                              <p key={key}>
                                {key} · {v}
                              </p>
                            ),
                        )}
                        {["Portfolio", "Services", "Jobs"].includes(k) && (
                          <button
                            onClick={() => {
                              T(r.data.Title);
                              F(k === "Jobs" ? "Applications" : "Enquiries");
                            }}
                          >
                            {k === "Jobs" ? "Apply now" : "Request quote"}{" "}
                            <ArrowRight />
                          </button>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              )
            );
          })}
          {form && (
            <div className="overlay">
              <form
                className="dialog panel"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  f.set("slug", slug);
                  f.set("kind", form);
                  try {
                    if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
                      const res = await fetch("/api/action", {
                        method: "POST",
                        body: f,
                      });
                      if (!res.ok) throw Error();
                    } else {
                      const id = (current as any).company_id,
                        rows = JSON.parse(localStorage[id] || "[]"),
                        file = f.get("File") as File;
                      const FileData = file?.size
                        ? await new Promise((resolve) => {
                            let reader = new FileReader();
                            reader.onload = () => resolve(reader.result);
                            reader.readAsDataURL(file);
                          })
                        : "";
                      rows.unshift({
                        id: crypto.randomUUID(),
                        company_id: id,
                        kind: form,
                        created_at: new Date().toISOString(),
                        data: {
                          ...Object.fromEntries(f),
                          Status: "New",
                          File: FileData,
                        },
                      });
                      localStorage[id] = JSON.stringify(rows);
                    }
                    F("");
                    M("Submitted successfully");
                  } catch {
                    M("Submission failed. Check the form and file size.");
                  }
                }}
              >
                <header>
                  <h2>
                    {form === "Enquiries" ? "Send enquiry" : "Apply for a job"}
                  </h2>
                  <button
                    aria-label="Close form"
                    type="button"
                    onClick={() => F("")}
                  >
                    <X />
                  </button>
                </header>
                {[
                  "Name",
                  "Email",
                  "Phone",
                  "Subject",
                  ...(form === "Enquiries" ? ["Quantity"] : []),
                  "Details",
                ].map((k) => (
                  <label key={k}>
                    {k}
                    <input
                      required={k !== "Details"}
                      name={k}
                      type={k === "Email" ? "email" : "text"}
                      defaultValue={k === "Subject" ? subject : ""}
                    />
                  </label>
                ))}
                <label>
                  {form === "Enquiries" ? "Drawing" : "Resume"} (4 MB)
                  <input type="file" name="File" />
                </label>
                <button className="orange">Submit</button>
              </form>
            </div>
          )}
          {message && (
            <button className="notice" onClick={() => M("")}>
              {message}
              <X />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
