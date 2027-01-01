"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useToast } from "@/components/notifications";
import { ApiError, authFetch } from "@/lib/api";
import type { TicketAttachment } from "@/types";

/** Shown in a tab. Anything else is downloaded, because an SVG opened from this site could run scripts as it. */
const OPENS_IN_TAB = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "application/pdf", "text/plain"]);

/** A plain link or image address can't carry the sign-in, so the file is fetched with it. */
export async function fetchFile(path: string): Promise<Blob> {
  const response = await authFetch(path, { cache: "no-store" });
  if (!response.ok) throw new ApiError(path, response.status);
  return response.blob();
}

export function AttachmentLink({ attachment }: { attachment: TicketAttachment }) {
  const toast = useToast();

  async function open() {
    // Opened before the fetch: browsers block a tab that opens later than the click.
    const tab = OPENS_IN_TAB.has(attachment.mime_type) ? window.open("", "_blank") : null;
    try {
      const file = await fetchFile(attachment.url);
      // Some browsers ignore the charset of a text blob, but all of them read a byte order mark.
      const shown = tab && file.type.startsWith("text/plain") ? new Blob(["\ufeff", file], { type: file.type }) : file;
      const url = URL.createObjectURL(shown);
      if (tab) {
        tab.location.replace(url);
      } else {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = attachment.original_name;
        anchor.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      tab?.close();
      toast.error("File did not open", error instanceof Error ? error.message : attachment.original_name);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void open()}
      className="block max-w-full truncate text-left text-sm font-medium text-violet-100 hover:text-violet-200 hover:scale-[1.01] duration-500"
    >
      {attachment.original_name}
    </button>
  );
}

export function AttachmentPreview({ attachment, className }: { attachment: TicketAttachment; className: string }) {
  const path = attachment.url;
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    let url: string | null = null;
    setSrc(null);
    setFailed(false);
    fetchFile(path)
      .then((file) => {
        if (!current) return;
        url = URL.createObjectURL(file);
        setSrc(url);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);

  if (failed) return <div className="mt-3 text-xs text-zinc-500">The preview did not load.</div>;
  if (!src) return null;
  return <Image src={src} alt={attachment.original_name} width={1200} height={900} unoptimized className={className} />;
}
