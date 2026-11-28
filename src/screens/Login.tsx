import { useState } from "react";
import { useAuth } from "../app/auth";
import { env } from "../lib/env";
import { Button, Field, Input } from "../ui/primitives";

export function Login() {
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await signIn(identifier, password);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <section className="login__brand">
        <div className="login__brand-inner">
          <img src="/logo.jpg" alt="Malak & Sons" className="login__logo" />
          <div className="login__eyebrow">Malak &amp; Sons</div>
          <h1>Production, stock and billing in one place.</h1>
          <p>
            Batches with step-by-step weighing, live raw-material stock, finished bins, client orders and invoices —
            built for the floor and the office.
          </p>
          <ul className="login__points">
            <li>Weigh-as-you-go batch cards, scaled to any multiplier</li>
            <li>Stock that updates itself from production and shipments</li>
            <li>Client ledger, invoices and payments that reconcile</li>
          </ul>
        </div>
      </section>

      <section className="login__panel">
        <div className="login__form">
          <div className="login__mobile-brand">
            <img src="/logo.jpg" alt="" />
            <div>
              <div className="login__eyebrow">Malak &amp; Sons</div>
              <strong>Sign in</strong>
            </div>
          </div>

          <h2 className="login__title">Welcome back</h2>
          <p className="muted" style={{ marginBottom: 18 }}>
            Staff sign in with their email. Clients use the client ID they were given.
          </p>

          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <Field label="Email or client ID" htmlFor="login-id">
              <Input
                id="login-id"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="username"
                inputMode="email"
                placeholder="you@malakandsons.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </Field>
            <Field label="Password" htmlFor="login-pw">
              <Input
                id="login-pw"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>

            {error && <div className="banner banner--danger">{error}</div>}

            <Button type="submit" variant="primary" size="lg" block loading={busy}>
              Sign in
            </Button>
          </form>

          <p className="login__foot">
            Sessions stay signed in on this device. {env.demo && <strong>Demo mode: password is “demo”.</strong>}
          </p>
        </div>
      </section>
    </div>
  );
}
