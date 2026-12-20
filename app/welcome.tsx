"use client";
import {
  ArrowLeft,
  ArrowRight,
  Inbox,
  LockKeyhole,
  Mail,
  MailCheck,
  Store,
} from "./icons";
import { GoogleSignIn } from "./google-sign-in";
import { Brand } from "./brand";
import { useEffect, useRef, useState, ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

export function Welcome({ children }: { children: ReactNode }) {
  return (
    <div className="welcome">
      <div className="intro">
        <Brand />
        <h1>
          Get found by buyers.
          <br />
          <span>Run your business.</span>
        </h1>
        <div className="benefits">
          <div>
            <Store />
            <div>
              <h3>Build your free storefront</h3>
              <p>
                Add photos, product specifications and services. Buyers can find
                your company by category or city after UTC approves your
                listing.
              </p>
            </div>
          </div>
          <div>
            <Inbox />
            <div>
              <h3>Receive quote requests</h3>
              <p>
                Buyers send quantities and drawings straight to your inbox.
                Track each request from the first enquiry to the final decision.
              </p>
            </div>
          </div>
          <div>
            <LockKeyhole />
            <div>
              <h3>Keep operations private</h3>
              <p>
                Manage staff, attendance, GST invoices and expenses. Only people
                with the right permissions can access these records.
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="entry">
        <a className="back" href="/">
          <ArrowLeft /> Back to directory
        </a>
        <div className="entrybox">
          {children}
          <div className="buyer">
            Looking for a supplier?{" "}
            <a href="/#companies">
              Browse without signing in <ArrowRight />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
export function Login({
  client,
  callbackError,
  listing,
}: {
  client: SupabaseClient;
  callbackError: string;
  listing: boolean;
}) {
  const [email, setEmail] = useState(""),
    [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false),
    [wait, setWait] = useState(0),
    [error, setError] = useState(callbackError),
    [code, setCode] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    const tick = () =>
      setWait(
        Math.max(
          0,
          Math.ceil(
            (Number(localStorage.utcNextRequest || 0) - Date.now()) / 1000,
          ),
        ),
      );
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, []);
  function pause(seconds: number) {
    localStorage.utcNextRequest = String(Date.now() + seconds * 1000);
    setWait(seconds);
  }
  async function send() {
    if (lock.current || Date.now() < Number(localStorage.utcNextRequest || 0))
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const { error } = await client.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo:
            location.origin + "/?dashboard=" + (listing ? "new" : "1"),
          shouldCreateUser: listing,
        },
      });
      if (!error) {
        setSent(true);
        pause(60);
        return;
      }
      if (error.status === 429) {
        const seconds = Number(
          error.message.match(/(\d+) seconds?/)?.[1] || 60,
        );
        pause(seconds);
        setError(
          "Too many requests. Check your inbox and spam folder for the latest email. If the limit continues, try again in an hour.",
        );
      } else if (error.status && error.status >= 500) {
        pause(60);
        setError(
          "We couldn’t confirm delivery. Check your inbox before trying again. If you already registered, choose Sign in.",
        );
      } else if (!listing) {
        setError(
          "Unable to send a link. Check your email address or use List your company to register.",
        );
      } else
        setError(
          "Unable to send a link. Check your email address and try again.",
        );
    } catch {
      setError("Connection failed. Check your network and try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function verify() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const { error } = await client.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code.trim(),
        type: "email",
      });
      if (error)
        setError("That code is invalid or expired. Use the most recent email.");
      else location.reload();
    } catch {
      setError("Connection failed. Try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Welcome>
      <div className="mailicon">{sent ? <MailCheck /> : <Mail />}</div>
      <small>
        {sent
          ? "EMAIL VERIFICATION"
          : listing
            ? "FREE COMPANY LISTING"
            : "COMPANY DASHBOARD"}
      </small>
      <h2>
        {sent
          ? "Check your inbox"
          : listing
            ? "List your company"
            : "Welcome back"}
      </h2>
      {sent ? (
        <>
          <p>
            Open the secure link sent to <strong>{email}</strong> in the browser
            where you want to stay signed in. Check spam if it hasn’t arrived.
          </p>
          <details>
            <summary>Received a numeric code instead?</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                verify();
              }}
            >
              <label>
                Email verification code
                <input
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  required
                  pattern="[0-9]{6,10}"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
              <button disabled={busy} className="orange">
                Verify code
              </button>
            </form>
          </details>
          <button className="orange" disabled={busy || wait > 0} onClick={send}>
            {wait ? "Resend in " + wait + "s" : "Resend email"}
          </button>
          <button
            className="change"
            disabled={busy}
            onClick={() => {
              setSent(false);
              setError("");
              setCode("");
            }}
          >
            Change email address
          </button>
        </>
      ) : (
        <>
          <p>
            {listing
              ? "Sign in with your work account to create a workspace. You can publish your profile for review when it’s ready."
              : "Use the same email address you used to join your company workspace."}
          </p>
          <GoogleSignIn
            client={client}
            listing={listing}
            disabled={busy}
            onError={setError}
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <label>
              Work email
              <input
                required
                type="email"
                name="Email"
                autoComplete="email"
                placeholder="you@company.com"
                disabled={busy}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <button className="orange" disabled={busy || wait > 0}>
              {busy
                ? "Sending…"
                : wait
                  ? "Try again in " + wait + "s"
                  : "Email me a secure link"}
              <ArrowRight />
            </button>
          </form>
          <div className="switch">
            {listing ? "Already have a workspace?" : "New to UTC?"}{" "}
            <a href={listing ? "/?dashboard=1" : "/?dashboard=new"}>
              {listing ? "Sign in" : "List your company"}
            </a>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </Welcome>
  );
}
