"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useSampleDataStore, useShowingSampleData } from "@/lib/sample-data";

export function SampleDataBanner() {
  const pathname = usePathname() ?? "/";
  const previousPath = useRef(pathname);
  const showing = useShowingSampleData();
  const clear = useSampleDataStore((state) => state.clear);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      clear(previousPath.current);
      previousPath.current = pathname;
    }
  }, [clear, pathname]);

  if (!showing) return null;

  return (
    <>
      <div aria-hidden className="h-[112px] md:h-8" />
      <div
        role="status"
        data-testid="sample-data-banner"
        className="pointer-events-none fixed inset-x-0 bottom-[84px] z-40 md:bottom-0 border-t border-[var(--praxis-violet)] bg-[rgba(28,26,46,0.96)] px-4 py-1.5 text-center font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--praxis-violet)]"
      >
        Sample data: demo records on this page are not live and were not checked.
      </div>
    </>
  );
}
