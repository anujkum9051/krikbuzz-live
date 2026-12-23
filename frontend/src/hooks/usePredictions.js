import { useEffect, useState, useCallback, useRef } from "react";
import { api, match } from "../services/api";

export function usePredictions(user, connected, rows, game) {
  const [record, setRecord] = useState(null);
  const [failure, setFailure] = useState("");
  const [revision, reload] = useState(0);
  const generation = useRef(0);
  const refresh = useCallback(() => {
    generation.current++;
    reload((n) => n + 1);
  }, []);
  const target = game.predictionWindow;
  useEffect(() => {
    if (!user || !connected) {
      setRecord(null);
      setFailure("");
      return;
    }
    function changed(e) {
      if (e.detail === user) refresh();
    }
    function visible() {
      if (!document.hidden) refresh();
    }
    window.addEventListener("predictionChanged", changed);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", refresh);
    // A different instance may have accepted the pick while this socket stayed open.
    const check = setInterval(visible, 15000);
    return () => {
      clearInterval(check);
      window.removeEventListener("predictionChanged", changed);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", refresh);
    };
  }, [user, connected, refresh]);
  useEffect(() => {
    if (!user || !connected) return;
    const version = ++generation.current;
    let retry;
    api(match + "/predictions")
      .then((data) => {
        if (version !== generation.current) return;
        setRecord({ ...data, user });
        setFailure("");
      })
      .catch((e) => {
        if (version !== generation.current) return;
        setFailure(e.message);
        retry = setTimeout(refresh, 4000);
      });
    return () => {
      generation.current++;
      clearTimeout(retry);
    };
  }, [
    user,
    connected,
    rows,
    revision,
    game.cycle,
    target?.innings,
    target?.over,
    refresh,
  ]);

  const own = user && record?.user === user ? record : null;
  const ahead =
    own?.seq > game.seq &&
    (own.window?.cycle !== target?.cycle ||
      own.window?.innings !== target?.innings ||
      own.window?.over !== target?.over);
  return {
    history: own?.predictions ?? [],
    ready:
      game.predictionWindow !== undefined &&
      (!user || (!!own && !ahead && !failure)),
    refresh,
    accepted(pick) {
      setRecord((old) =>
        old?.user === pick.user
          ? {
              ...old,
              predictions: [
                pick,
                ...old.predictions.filter((p) => p.id !== pick.id),
              ],
            }
          : old,
      );
    },
    failure,
  };
}
