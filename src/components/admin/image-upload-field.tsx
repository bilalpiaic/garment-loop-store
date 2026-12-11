"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  isProductImageSrc,
  PRODUCT_IMAGE_ACCEPT,
  PRODUCT_IMAGE_FORMAT_HINT,
} from "@/lib/product-images";

export function ImageUploadField({
  name = "image",
  label = "Image",
  defaultValue = "",
  required = false,
  endpoint = "/api/admin/uploads",
}: {
  name?: string;
  label?: string;
  defaultValue?: string;
  required?: boolean;
  endpoint?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [uploading, setUploading] = useState(false);

  async function uploadFile(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(endpoint, { method: "POST", body: form });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        toast.error(data.error ?? `Could not upload ${file.name}.`);
        return;
      }
      setValue(data.url);
      toast.success("Image uploaded.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <p className="text-xs text-muted-foreground">
        Upload JPG, JPEG, or PNG ({PRODUCT_IMAGE_FORMAT_HINT}), or paste an HTTPS URL.
      </p>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-3 py-5 text-center text-sm transition hover:bg-muted/40">
        <input
          type="file"
          accept={PRODUCT_IMAGE_ACCEPT}
          className="sr-only"
          disabled={uploading}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void uploadFile(file);
            event.target.value = "";
          }}
        />
        <span className="font-medium">{uploading ? "Uploading…" : "Upload image"}</span>
      </label>
      <Input
        id={name}
        name={name}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="https://… or /uploads/…"
        className="h-10"
        required={required}
        onBlur={() => {
          const trimmed = value.trim();
          if (trimmed && !isProductImageSrc(trimmed)) {
            toast.error("Use a JPG/PNG upload or a valid http(s) image URL.");
          }
        }}
      />
      {value ? (
        <div className="relative aspect-[3/4] max-w-[160px] overflow-hidden rounded-lg bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="size-full object-cover" />
        </div>
      ) : null}
    </div>
  );
}
