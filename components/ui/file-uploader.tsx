"use client";

import * as React from "react";
import { Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { uploadFile } from "@/server/actions/upload";
import { toast, Spinner } from "@/components/ui/feedback";
import { Label } from "@/components/ui/form";

type Shape = "square" | "wide" | "avatar";

export function FileUploader({
  value,
  onChange,
  bucket = "content-forge-thumbnails",
  label,
  className,
  shape = "square",
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  bucket?: string;
  label?: string;
  className?: string;
  shape?: Shape;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);

  async function handlePick(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", bucket);
      const res = await uploadFile(fd);
      if (res.ok) {
        onChange(res.url);
        toast("Uploaded");
      } else {
        toast(res.error, "error");
      }
    } catch {
      toast("Upload failed", "error");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const previewClass =
    shape === "avatar"
      ? "h-16 w-16 rounded-full object-cover"
      : shape === "wide"
        ? "aspect-video w-full rounded-lg object-cover"
        : "h-24 w-24 rounded-lg object-cover";

  const dropClass =
    shape === "avatar"
      ? "h-16 w-16 rounded-full flex-col"
      : shape === "wide"
        ? "aspect-video w-full rounded-lg flex-col"
        : "h-24 w-24 rounded-lg flex-col";

  return (
    <div className={className}>
      {label ? <Label>{label}</Label> : null}
      {value ? (
        <div className="relative inline-block group">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className={cn("border border-border", previewClass)} />
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Remove image"
            className="absolute -top-2 -right-2 grid h-6 w-6 place-items-center rounded-full bg-card-2 border border-border text-muted hover:text-danger hover:border-danger/50 transition-colors"
          >
            <X size={13} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex items-center justify-center gap-2 border border-dashed border-border bg-card-2 text-faint hover:border-accent/40 hover:text-muted transition-colors disabled:opacity-60 disabled:cursor-wait text-xs",
            dropClass,
          )}
        >
          {uploading ? (
            <Spinner size={18} />
          ) : (
            <>
              <Upload size={shape === "avatar" ? 16 : 18} />
              {shape !== "avatar" ? <span>Upload image</span> : null}
            </>
          )}
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handlePick(e.target.files?.[0])}
      />
    </div>
  );
}
