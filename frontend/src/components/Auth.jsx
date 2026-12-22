import React, { useState } from "react";
import { api } from "../services/api";
export default function Auth({ close, save }) {
  const [signup, toggle] = useState(false),
    [error, warn] = useState(""),
    [busy, set] = useState(false);
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={close}
    >
      <button className="float-right" onClick={close} aria-label="Close">
        ×
      </button>
      <h2>{signup ? "Join the stands" : "Welcome back"}</h2>
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          set(true);
          try {
            save(
              await api(
                "/auth/" + (signup ? "signup" : "login"),
                Object.fromEntries(new FormData(e.target)),
              ),
            );
          } catch (e) {
            warn(e.message);
          } finally {
            set(false);
          }
        }}
      >
        {signup && (
          <input
            required
            name="name"
            placeholder="Display name"
            aria-label="Display name"
            maxLength="32"
          />
        )}
        <input
          required
          name="email"
          type="email"
          placeholder="Email"
          aria-label="Email"
        />
        <input
          required
          minLength="8"
          name="password"
          type="password"
          aria-label="Password"
          placeholder="Password · 8+ characters"
        />
        <p role="alert">{error}</p>
        <button className="primary" disabled={busy}>
          {signup ? "Create account" : "Sign in"}
        </button>
      </form>
      <button
        onClick={() => {
          toggle(!signup);
          warn("");
        }}
      >
        {signup ? "Already a fan? Sign in" : "New here? Sign up"}
      </button>
    </dialog>
  );
}
