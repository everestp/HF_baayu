
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Logo from "../components/layout/Logo";
import { signUp } from "../api/auth";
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

export default function SignupPage() {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    wallet: "",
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
      await signUp(form);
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
            Premium DePIN onboarding
          </div>

          <h1 className={styles.title}>
            Create your private node owner account.
          </h1>

          <p className={styles.subtitle}>
            Sign up with full name, email, wallet and password.
          </p>

          <div className={styles.signalRail}>
            <SignalCard
              label="Identity"
              value="Full name"
              note="Operator profile binding"
            />

            <SignalCard
              label="Wallet"
              value="Solana address"
              note="Used for rewards"
            />

            <SignalCard
              label="Access"
              value="JWT session"
              note="Protected account access"
            />
          </div>
        </div>

        {/* RIGHT SIDE FORM */}
        <div className={styles.card}>
          <div className={styles.formHeader}>
            <div>
              <div className={styles.eyebrow}>Signup</div>
              <div className={styles.formTitle}>
                Create account
              </div>
            </div>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Full name</span>

              <input
                className={styles.input}
                name="fullName"
                value={form.fullName}
                onChange={handleChange}
                required
              />
            </label>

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
              <span className={styles.fieldLabel}>Wallet</span>

              <input
                className={styles.input}
                name="wallet"
                value={form.wallet}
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
              {isSubmitting ? "Creating account..." : "Sign up"}
            </button>
          </form>

          <div className={styles.switchRow}>
            <span className={styles.switchText}>
              Already have an account?
            </span>

            <Link className={styles.linkBtn} to="/login">
              Go to login
            </Link>
          </div>
        </div>

      </section>
    </div>
  );
}
