import { useEffect, useState } from "react";

// Only one tab may run the game: two would overwrite each other's progress, both
// in this browser's storage and on the server. The newest tab takes over, and the
// older one is told to stop. Browsers without Web Locks just carry on.
export function useActiveTab(): boolean {
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!navigator.locks) return;
    let release: () => void = () => {};
    let unmounted = false;
    navigator.locks
      .request("chronotransit-active-tab", { steal: true }, () => new Promise<void>((resolve) => { release = resolve; }))
      .catch(() => { if (!unmounted) setActive(false); });
    return () => {
      unmounted = true;
      release();
    };
  }, []);

  return active;
}
