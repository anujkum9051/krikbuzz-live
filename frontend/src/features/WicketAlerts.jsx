import React, { useState, useEffect } from "react";
import { Bell, BellOff } from "lucide-react";
import { api, match } from "../services/api";
export default function WicketAlerts() {
  const [key, setKey] = useState(""),
    [on, setOn] = useState(false),
    [busy, setBusy] = useState(false),
    [error, warn] = useState("");
  useEffect(() => {
    if (
      !import.meta.env.PROD ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    )
      return;
    Promise.all([api(match + "/wickets"), navigator.serviceWorker.ready])
      .then(async ([info, reg]) => {
        const sub = await reg.pushManager.getSubscription();
        setOn(!!sub);
        setKey(info.publicKey);
      })
      .catch(() => {});
  }, []);
  if (!key && !on) return null;
  async function toggle() {
    setBusy(true);
    warn("");
    try {
      if (!on && (await Notification.requestPermission()) !== "granted")
        throw Error(
          "Allow notifications in browser settings to get wicket alerts.",
        );
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (on) {
        if (sub) {
          await sub.unsubscribe();
          await api(match + "/wickets", {
            endpoint: sub.endpoint,
            enabled: false,
          });
        }
        setOn(false);
      } else {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        });
        try {
          await api(match + "/wickets", {
            endpoint: sub.endpoint,
            enabled: true,
          });
        } catch (e) {
          await sub.unsubscribe();
          throw e;
        }
        setOn(true);
      }
    } catch (e) {
      warn(e.message);
      setOn(
        !!(await (
          await navigator.serviceWorker.ready
        ).pushManager.getSubscription()),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mb-3">
      <button
        className="light"
        aria-pressed={on}
        disabled={busy}
        onClick={toggle}
      >
        {on ? <BellOff size={16} /> : <Bell size={16} />}{" "}
        {on ? "Disable wicket alerts" : "Enable wicket alerts"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
