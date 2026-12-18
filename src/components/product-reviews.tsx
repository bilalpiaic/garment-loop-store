"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProductReview } from "@/lib/commerce-types";
import { PRODUCT_IMAGE_ACCEPT, PRODUCT_IMAGE_FORMAT_HINT } from "@/lib/product-images";

export function ProductReviews({
  productId,
  productSlug,
  initialReviews,
  siteName = "GarmentLoop",
}: {
  productId: string;
  productSlug: string;
  initialReviews: ProductReview[];
  siteName?: string;
}) {
  const brand = siteName.trim() || "GarmentLoop";
  const [reviews] = useState(initialReviews);
  const [pending, setPending] = useState(false);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const average =
    reviews.length === 0
      ? 0
      : reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;

  async function uploadPhotos(fileList: FileList | null) {
    if (!fileList?.length) return;
    const remaining = 3 - photoUrls.length;
    if (remaining <= 0) {
      toast.error("You can attach up to 3 photos.");
      return;
    }
    setUploading(true);
    const added: string[] = [];
    try {
      for (const file of Array.from(fileList).slice(0, remaining)) {
        const tokenRes = await fetch("/api/uploads/token", { method: "POST" });
        const tokenData = (await tokenRes.json()) as { token?: string; error?: string };
        if (!tokenRes.ok || !tokenData.token) {
          toast.error(tokenData.error ?? "Could not start photo upload.");
          break;
        }
        const form = new FormData();
        form.append("file", file);
        form.append("uploadToken", tokenData.token);
        const response = await fetch("/api/uploads", {
          method: "POST",
          headers: { "X-Upload-Token": tokenData.token },
          body: form,
        });
        const data = (await response.json()) as { url?: string; error?: string };
        if (!response.ok || !data.url) {
          toast.error(data.error ?? `Could not upload ${file.name}.`);
          continue;
        }
        added.push(data.url);
      }
      if (added.length) {
        setPhotoUrls((current) => [...current, ...added].slice(0, 3));
        toast.success(added.length === 1 ? "Photo attached." : `${added.length} photos attached.`);
      }
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(formData: FormData) {
    setPending(true);
    try {
      const pasted = [1, 2, 3]
        .map((index) => String(formData.get(`photoUrl${index}`) ?? "").trim())
        .filter(Boolean);
      const urls = [...photoUrls, ...pasted].slice(0, 3);
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          productSlug,
          authorName: String(formData.get("authorName") ?? ""),
          authorEmail: String(formData.get("authorEmail") ?? ""),
          rating: Number(formData.get("rating") ?? 5),
          title: String(formData.get("title") ?? ""),
          body: String(formData.get("body") ?? ""),
          photoUrls: urls.length ? urls : undefined,
        }),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        toast.error(data.error ?? "Could not submit review.");
        return;
      }
      toast.success(data.message ?? "Review submitted for moderation.");
      setPhotoUrls([]);
      (document.getElementById("review-form") as HTMLFormElement | null)?.reset();
    } catch {
      toast.error("Network error.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-16 border-t pt-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Reviews</p>
          <h2 className="mt-1 font-serif text-3xl">What wearers say</h2>
        </div>
        {reviews.length > 0 ? (
          <p className="text-sm text-muted-foreground">
            {average.toFixed(1)} / 5 · {reviews.length} review{reviews.length === 1 ? "" : "s"}
          </p>
        ) : null}
      </div>

      {reviews.length === 0 ? (
        <p className="mb-8 text-sm text-muted-foreground">
          No published reviews yet. Be the first — submissions appear after moderation.
        </p>
      ) : (
        <ul className="mb-10 space-y-4">
          {reviews.map((review) => (
            <li key={review.id} className="rounded-xl border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{review.title}</p>
                <p className="text-xs text-muted-foreground">
                  {"★".repeat(review.rating)}
                  {"☆".repeat(5 - review.rating)}
                </p>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{review.body}</p>
              {review.photoUrls && review.photoUrls.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {review.photoUrls.map((url) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={url}
                      src={url}
                      alt=""
                      className="h-16 w-16 rounded-md object-cover"
                      loading="lazy"
                    />
                  ))}
                </div>
              ) : null}
              {review.adminReply ? (
                <p className="mt-3 rounded-lg bg-secondary/40 px-3 py-2 text-sm">
                  <span className="font-medium">{brand}:</span> {review.adminReply}
                </p>
              ) : null}
              <p className="mt-3 text-xs text-muted-foreground">
                {review.authorName} · {new Date(review.createdAt).toLocaleDateString()}
              </p>
            </li>
          ))}
        </ul>
      )}

      <form id="review-form" action={onSubmit} className="max-w-xl space-y-4 rounded-xl border bg-card/50 p-5">
        <h3 className="font-serif text-2xl">Write a review</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="authorName">Name</Label>
            <Input id="authorName" name="authorName" className="h-10" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="authorEmail">Email</Label>
            <Input id="authorEmail" name="authorEmail" type="email" className="h-10" required />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="rating">Rating</Label>
          <select
            id="rating"
            name="rating"
            className="h-10 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
            defaultValue="5"
          >
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {value} star{value === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="title">Headline</Label>
          <Input id="title" name="title" className="h-10" required minLength={3} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="body">Review</Label>
          <Textarea id="body" name="body" rows={4} required minLength={10} />
        </div>
        <div className="space-y-2">
          <Label>Photos (optional, max 3)</Label>
          <p className="text-xs text-muted-foreground">
            Upload JPG, JPEG, or PNG ({PRODUCT_IMAGE_FORMAT_HINT}), or paste HTTPS URLs.
          </p>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-3 py-5 text-center text-sm transition hover:bg-muted/40">
            <input
              type="file"
              accept={PRODUCT_IMAGE_ACCEPT}
              multiple
              className="sr-only"
              disabled={uploading || photoUrls.length >= 3}
              onChange={(event) => {
                void uploadPhotos(event.target.files);
                event.target.value = "";
              }}
            />
            <span className="font-medium">{uploading ? "Uploading…" : "Upload photos"}</span>
          </label>
          {photoUrls.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {photoUrls.map((url) => (
                <li key={url} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="h-16 w-16 rounded-md object-cover" />
                  <button
                    type="button"
                    className="absolute -right-1 -top-1 rounded-full bg-background px-1 text-xs text-destructive shadow"
                    onClick={() => setPhotoUrls((current) => current.filter((item) => item !== url))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="grid gap-2">
            <Input name="photoUrl1" placeholder="https://… or leave blank" className="h-10" />
            <Input name="photoUrl2" placeholder="https://… optional" className="h-10" />
            <Input name="photoUrl3" placeholder="https://… optional" className="h-10" />
          </div>
        </div>
        <Button type="submit" className="h-11 px-6" disabled={pending || uploading}>
          {pending ? "Sending…" : "Submit for moderation"}
        </Button>
      </form>
    </section>
  );
}
