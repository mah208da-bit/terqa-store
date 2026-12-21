"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Strings = {
  fullName: string;
  email: string;
  password: string;
  passwordHint: string;
  loginButton: string;
  signupButton: string;
  invalid: string;
  generic: string;
  checkEmail: string;
  refCode?: string;
  refHint?: string;
};

export default function AuthForm({
  mode,
  lang,
  t,
  initialRef = "",
}: {
  mode: "login" | "signup";
  lang: string;
  t: Strings;
  initialRef?: string;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [refCode, setRefCode] = useState(initialRef);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const supabase = createClient();
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              ...(refCode.trim() ? { referral_code: refCode.trim().toUpperCase() } : {}),
            },
          },
        });
        if (error) {
          setError(t.generic);
        } else if (data.session) {
          router.push(`/${lang}/account`);
          router.refresh();
        } else {
          setInfo(t.checkEmail);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          setError(t.invalid);
        } else {
          router.push(`/${lang}/account`);
          router.refresh();
        }
      }
    } catch {
      setError(t.generic);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={onSubmit}>
      {mode === "signup" && (
        <label>
          <span>{t.fullName}</span>
          <input
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </label>
      )}
      <label>
        <span>{t.email}</span>
        <input
          type="email"
          autoComplete="email"
          required
          dir="ltr"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        <span>{t.password}</span>
        <input
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          required
          minLength={8}
          dir="ltr"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {mode === "signup" && <small>{t.passwordHint}</small>}
      </label>
      {mode === "signup" && t.refCode && (
        <label>
          <span>{t.refCode}</span>
          <input
            type="text"
            dir="ltr"
            maxLength={16}
            value={refCode}
            onChange={(e) => setRefCode(e.target.value)}
          />
          {t.refHint && <small>{t.refHint}</small>}
        </label>
      )}
      {error && (
        <p className="auth-msg auth-error" role="alert">
          {error}
        </p>
      )}
      {info && (
        <p className="auth-msg auth-info" role="status">
          {info}
        </p>
      )}
      <button type="submit" className="btn btn-gold" disabled={busy}>
        {mode === "signup" ? t.signupButton : t.loginButton}
      </button>
    </form>
  );
}
