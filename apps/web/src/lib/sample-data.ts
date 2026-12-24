import { usePathname } from "next/navigation";
import { create } from "zustand";

import { IS_DEMO_MODE } from "@/lib/demo-mode";

type SampleDataState = {
  paths: Record<string, true>;
  mark: (path: string) => void;
  clear: (path: string) => void;
};

export const useSampleDataStore = create<SampleDataState>((set) => ({
  paths: {},
  mark: (path) =>
    set((state) => (state.paths[path] ? state : { paths: { ...state.paths, [path]: true } })),
  clear: (path) =>
    set((state) => {
      if (!state.paths[path]) return state;
      const paths = { ...state.paths };
      delete paths[path];
      return { paths };
    }),
}));

/** Record that the page on screen is showing sample data, so the banner says so. */
export function noteSampleData() {
  if (typeof window === "undefined") return;
  useSampleDataStore.getState().mark(window.location.pathname);
}

/** Component version of isShowingSampleData, kept current while the page loads. */
export function useShowingSampleData() {
  const pathname = usePathname() ?? "/";
  const flagged = useSampleDataStore((state) => Boolean(state.paths[pathname]));
  return IS_DEMO_MODE || flagged;
}

/** Whether anything on the page on screen came from sample data. */
export function isShowingSampleData() {
  return (
    IS_DEMO_MODE ||
    (typeof window !== "undefined" &&
      Boolean(useSampleDataStore.getState().paths[window.location.pathname]))
  );
}
