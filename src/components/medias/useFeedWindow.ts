"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const batch = 5;

// Keep the full index and filters available. Only mount expensive cards near the reader.
export function useFeedWindow(total: number, editing: boolean, key: string) {
  const end = useRef<HTMLDivElement>(null);
  const [windowState, setWindow] = useState({key, size: batch});
  const size = editing ? total : windowState.key === key ? windowState.size : batch;

  useLayoutEffect(() => {
    const saved = history.state?.feedWindow;
    if (editing || saved?.url !== location.href || saved.key !== key) return;
    const {feedWindow, ...nextState} = history.state;
    history.replaceState(nextState, "");
    setWindow({key, size: feedWindow.size});
    const frame = requestAnimationFrame(() => window.scrollTo(0, saved.y));
    return () => cancelAnimationFrame(frame);
  }, [key, editing]);

  useEffect(() => {
    const node = end.current;
    if (!node || size >= total) return;
    if (!("IntersectionObserver" in window)) {
      setWindow({key, size: total});
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        setWindow({key, size: size + batch});
      }
    }, {rootMargin: "1200px 0px"});
    observer.observe(node);
    return () => observer.disconnect();
  }, [key, size, total]);

  function remember(event: React.MouseEvent) {
    if (editing || !(event.target instanceof Element)) return;
    const link = event.target.closest("a");
    if (!link || link.origin !== location.origin || link.target || event.metaKey || event.ctrlKey) return;
    history.replaceState({...history.state, feedWindow: {url: location.href, key, size, y: window.scrollY}}, "");
  }
  return {end, size, remember};
}
