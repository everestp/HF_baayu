
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Logo from "../components/layout/Logo";
import { signIn } from "../api/auth";
import styles from "./AuthPage.module.css";

function SignalCard({ label, value, note }) {
  return (
    <article className={styles.signalCard}>
      <div className={styles.signalLabel}>{label}</div>
      <div className={styles.signalValue}>{value}</div>
      <div className={styles.signalNote}>{note}</div>
    </article>
  );
}

export default function LoginPage() {
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  function handleChange(e) {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    setMessage("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setIsSubmitting(true);
    setMessage("");
    try {
      await signIn(form);
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <section className={styles.shell}>

        {/* LEFT SIDE */}
        <div className={styles.showcase}>
          <Logo />

          <div className={styles.orbitBadge}>
            AI-tech x DePIN
          </div>

          <h1 className={styles.title}>
            Operator access to your node dashboard.
          </h1>

          <p className={styles.subtitle}>
            Login securely to view AQI, device telemetry, and reward data.
          </p>

          <div className={styles.signalRail}>
            <SignalCard
              label="Identity"
              value="Email login"
              note="Secure authentication layer"
            />

            <SignalCard
              label="Security"
              value="JWT session"
              note="Protected authentication"
            />

            <SignalCard
              label="Dashboard"
              value="Private node data"
              note="Accessible after login"
            />
          </div>
        </div>

        {/* RIGHT SIDE FORM */}
        <div className={styles.card}>
          <div className={styles.formHeader}>
            <div>
              <div className={styles.eyebrow}>Login</div>
              <div className={styles.formTitle}>
                Welcome back
              </div>
            </div>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Email</span>

              <input
                className={styles.input}
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                required
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Password</span>

              <input
                className={styles.input}
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                required
              />
            </label>

            {message && (
              <div className={styles.errorBox}>
                {message}
              </div>
            )}

            <button
              className={styles.primaryBtn}
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Signing in..." : "Login"}
            </button>
          </form>

          <div className={styles.switchRow}>
            <span className={styles.switchText}>
              New operator?
            </span>

            <Link className={styles.linkBtn} to="/signup">
              Create account
            </Link>
          </div>
        </div>

      </section>
    </div>
  );
}
