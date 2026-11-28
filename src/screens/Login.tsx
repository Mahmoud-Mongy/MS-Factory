import { useState } from "react";
import { useAuth } from "../app/auth";
import { Button, Field, Input } from "../ui/primitives";

export function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await signIn(email, password);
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
          <img src="/logo.jpg" alt="MS-Factory" className="login__logo" />
          <div className="login__eyebrow">MS-Factory</div>
          <h1>Production, stock and books in one place.</h1>
          <p>
            Work orders with material costs, FIFO stock layers, purchases and sales invoices, payments and a full
            double-entry ledger — one database, one screen at a time.
          </p>
          <ul className="login__points">
            <li>Work orders that consume materials and post costs</li>
            <li>Stock on hand valued at FIFO, warehouse by warehouse</li>
            <li>Invoices, payments and a ledger that always balances</li>
          </ul>
        </div>
      </section>

      <section className="login__panel">
        <div className="login__form">
          <div className="login__mobile-brand">
            <img src="/logo.jpg" alt="" />
            <div>
              <div className="login__eyebrow">MS-Factory</div>
              <strong>Sign in</strong>
            </div>
          </div>

          <h2 className="login__title">Welcome back</h2>
          <p className="muted" style={{ marginBottom: 18 }}>
            Sign in with the email and password of your factory account.
          </p>

          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) void submit();
            }}
          >
            <Field label="Email" htmlFor="login-email">
              <Input
                id="login-email"
                type="email"
                autoComplete="username"
                inputMode="email"
                placeholder="you@msfactory.eg"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </Field>
            <Field label="Password" htmlFor="login-password" error={error || undefined}>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Button type="submit" variant="primary" block size="lg" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <p className="login__foot">Sessions stay signed in on this device.</p>
        </div>
      </section>
    </div>
  );
}
