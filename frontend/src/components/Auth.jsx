import React, { useState, useEffect, useRef } from "react";
import { X, Eye, EyeOff, ArrowRight } from "lucide-react";
import { api } from "../services/api";
export default function Auth({ close, save }) {
  const [signup, toggle] = useState(false),
    [error, warn] = useState(""),
    [busy, set] = useState(false),
    [show, reveal] = useState(false);
  const ref = useRef();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-labelledby="auth-title"
      className="panel"
    >
      <div className="spread">
        <span className="brand">
          <img src="/icon.svg" alt="" />
          Krikbuzz <em>Live</em>
        </span>
        <button className="icon" onClick={close} aria-label="Close">
          <X />
        </button>
      </div>
      <h2 id="auth-title">{signup ? "Create your account" : "Welcome back"}</h2>
      <p>
        {signup
          ? "Join fan chat and predict the next over."
          : "Sign in to predict, chat and ask about the match."}
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          set(true);
          warn("");
          try {
            save(
              await api(
                "/auth/" + (signup ? "signup" : "login"),
                Object.fromEntries(new FormData(e.target)),
              ),
            );
          } catch (e) {
            warn(
              signup && e.message.startsWith("Already")
                ? "This email is registered. Try signing in."
                : e.message,
            );
          } finally {
            set(false);
          }
        }}
      >
        {signup && (
          <label>
            Display name
            <input
              required
              name="name"
              autoComplete="nickname"
              placeholder="Your name"
              maxLength="32"
            />
          </label>
        )}
        <label>
          Email
          <input
            required
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
          />
        </label>
        <label htmlFor="password">Password</label>
        <div className="password">
          <input
            id="password"
            required
            minLength="8"
            maxLength="72"
            name="password"
            type={show ? "text" : "password"}
            autoComplete={signup ? "new-password" : "current-password"}
            placeholder="At least 8 characters"
          />
          <button
            type="button"
            className="icon"
            aria-label={show ? "Mask characters" : "Reveal characters"}
            onClick={() => reveal(!show)}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
          <ArrowRight />
        </button>
      </form>
      <button
        className="switch"
        disabled={busy}
        onClick={() => {
          toggle(!signup);
          warn("");
          reveal(false);
        }}
      >
        {signup ? "Already a fan? Sign in" : "New here? Sign up"}
      </button>
    </dialog>
  );
}
