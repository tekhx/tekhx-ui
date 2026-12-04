"use client";
/* The sign-in page. It checks the form and moves on — connect `signIn` to your auth
 * (your API, NextAuth / Auth.js, Clerk, Supabase…) and keep the rest. */
import { useState, type FormEvent } from "react";
import { AuthLayout, Button, Checkbox, Field, Input, toast, ArrowRightIcon, EyeIcon, EyeOffIcon } from "@/tekhx-ui";
import { APP_NAME, APP_TAGLINE, COMPANY, Logo, USER } from "@/brand";
import { useGo, usePageTitle } from "@/lib/nav";

const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

/** Replace with your auth call. Throw to refuse the sign-in with a message. */
async function signIn(email: string, password: string) {
  await new Promise((r) => setTimeout(r, 600));
  if (password === "wrong-password") throw new Error("That password doesn't match this account.");
  return { email };
}

export function SignIn() {
  usePageTitle("Sign in");
  const go = useGo();
  const [email, setEmail] = useState(USER.email);
  const [password, setPassword] = useState("sample-password");
  const [shown, setShown] = useState(false);
  const [remember, setRemember] = useState(true);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const bad = {
    email: !email.trim() ? "Enter your work email." : !validEmail(email) ? "That doesn't look like an email address." : undefined,
    password: !password ? "Enter your password." : password.length < 8 ? "Passwords are at least 8 characters." : refused ?? undefined,
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (bad.email || bad.password) return;
    setBusy(true);
    try {
      await signIn(email, password);
      toast.success(`Welcome back, ${USER.name.split(" ")[0]}`);
      go.replace("/");
    } catch (err) {
      setRefused(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      className="app-auth"
      brand={<span className="app-brand"><Logo size={28} /><span className="app-brand-name">{APP_NAME}</span></span>}
      aside={
        <div className="app-auth-aside">
          <Logo size={520} inverse decorative className="app-auth-art" />
          <Logo size={64} inverse className="app-auth-mark" />
          <p className="app-auth-quote">Every invoice, payment and overdue account — in one calm place.</p>
          <p className="app-auth-by">{APP_NAME} · {APP_TAGLINE}</p>
        </div>
      }
      title={`Sign in to ${APP_NAME}`}
      description="Welcome back. The sample account is filled in for you."
      footer={<><span>© {new Date().getFullYear()} {COMPANY.name}</span><span><a href="#terms">Terms</a> · <a href="#privacy">Privacy</a></span></>}
    >
      <form className="app-auth-form" onSubmit={submit} noValidate>
        <Field label="Work email" required error={tried ? bad.email : undefined}>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        </Field>
        <Field
          label="Password" required error={tried ? bad.password : undefined}
          labelAside={<a href="#forgot" onClick={(e) => { e.preventDefault(); toast.info("Password reset", { description: "Connect this link to your auth provider's reset flow." }); }}>Forgot password?</a>}
        >
          <Input
            type={shown ? "text" : "password"} value={password} onChange={(e) => { setPassword(e.target.value); setRefused(null); }} autoComplete="current-password"
            endAdornment={<button type="button" className="app-eye" onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}>{shown ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}</button>}
          />
        </Field>
        <Checkbox label="Keep me signed in for 30 days" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        <Button type="submit" size="lg" loading={busy} endIcon={<ArrowRightIcon />}>Sign in</Button>
        <p className="app-auth-hint">Try the password <code>wrong-password</code> to see a refused sign-in.</p>
      </form>
    </AuthLayout>
  );
}
