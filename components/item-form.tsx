"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { createItem } from "@/app/sell/actions";
import { updateItem } from "@/app/my-listings/actions";
import { createClient } from "@/lib/supabase/client";
import {
  ALLOWED_PHOTO_TYPES,
  CATEGORIES,
  CONDITIONS,
  MAX_PHOTOS,
  MAX_PHOTO_BYTES,
  PHOTO_BUCKET,
  validateItem,
  type Item,
} from "@/lib/items";

// One form for both "Sell" and "Edit". In edit mode it starts with the
// listing's current values and photos.
type Props = { mode: "create" } | { mode: "edit"; item: Item };

type NewPhoto = { file: File; preview: string };

export default function ItemForm(props: Props) {
  const editing = props.mode === "edit" ? props.item : null;

  // Text fields. All are kept as text in state; validation happens on submit.
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [price, setPrice] = useState(editing ? String(editing.price) : "");
  const [negotiable, setNegotiable] = useState(editing?.negotiable ?? false);
  const [category, setCategory] = useState(editing?.category ?? "");
  const [condition, setCondition] = useState(editing?.condition ?? "");

  // Photos already in Storage (edit mode) and photos picked but not uploaded.
  const [existingPhotos, setExistingPhotos] = useState<string[]>(
    editing?.image_urls ?? []
  );
  const [newPhotos, setNewPhotos] = useState<NewPhoto[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const photoCount = existingPhotos.length + newPhotos.length;

  // Runs when the user picks files. Checks type, size and the 4 photo limit.
  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    // Clear the input so picking the same file again still works.
    event.target.value = "";

    if (files.length === 0) return;

    const room = MAX_PHOTOS - photoCount;
    if (room <= 0) {
      setError(`You can add up to ${MAX_PHOTOS} photos.`);
      return;
    }

    const accepted: NewPhoto[] = [];
    let message: string | null = null;

    for (const file of files.slice(0, room)) {
      if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
        message = "Photos must be JPG, PNG or WebP.";
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        message = "Each photo must be 5 MB or smaller.";
        continue;
      }
      accepted.push({ file, preview: URL.createObjectURL(file) });
    }

    if (files.length > room) {
      message = `You can add up to ${MAX_PHOTOS} photos.`;
    }

    if (accepted.length > 0) {
      setNewPhotos((current) => [...current, ...accepted]);
    }
    setError(message);
  }

  function removeNewPhoto(index: number) {
    setNewPhotos((current) => {
      // Free the temporary preview image.
      URL.revokeObjectURL(current[index].preview);
      return current.filter((_, i) => i !== index);
    });
  }

  function removeExistingPhoto(url: string) {
    setExistingPhotos((current) => current.filter((photo) => photo !== url));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const fields = { title, description, price, negotiable, category, condition };

    // 1. Check the text fields and the photo count before doing any work.
    const check = validateItem(fields, photoCount);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setPending(true);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Please log in again.");
      setPending(false);
      return;
    }

    // 2. Upload the new photos to Storage, one by one.
    //    They go in the user's own folder: <user-id>/<random>.jpg
    const uploadedPaths: string[] = [];
    try {
      for (const photo of newPhotos) {
        const path = `${user.id}/${crypto.randomUUID()}.${extensionFor(photo.file.type)}`;
        const { error: uploadError } = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(path, photo.file, {
            contentType: photo.file.type,
            upsert: false,
          });

        if (uploadError) {
          throw new Error(uploadError.message);
        }
        uploadedPaths.push(path);
      }
    } catch (uploadError) {
      // Remove whatever was uploaded already, so no junk is left behind.
      if (uploadedPaths.length > 0) {
        await supabase.storage.from(PHOTO_BUCKET).remove(uploadedPaths);
      }
      setError(
        uploadError instanceof Error
          ? `Photo upload failed: ${uploadError.message}`
          : "Photo upload failed. Please try again."
      );
      setPending(false);
      return;
    }

    const imageUrls = [
      ...existingPhotos,
      ...uploadedPaths.map(
        (path) => supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl
      ),
    ];

    // 3. Save the listing. The Server Action re-checks everything.
    const result =
      props.mode === "edit"
        ? await updateItem(props.item.id, { ...fields, imageUrls })
        : await createItem({ ...fields, imageUrls });

    if (result.error) {
      // The listing was not saved, so delete the photos we just uploaded.
      if (uploadedPaths.length > 0) {
        await supabase.storage.from(PHOTO_BUCKET).remove(uploadedPaths);
      }
      setError(result.error);
      setPending(false);
    }
    // On success the Server Action redirects to /my-listings.
  }

  const inputClass =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";
  const labelClass = "flex flex-col gap-1.5 text-sm font-medium";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <label className={labelClass}>
        Title <span className="text-red-600">*</span>
        <input
          type="text"
          name="title"
          required
          maxLength={100}
          placeholder="Engineering Mathematics textbook"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={inputClass}
        />
      </label>

      <label className={labelClass}>
        Description
        <textarea
          name="description"
          rows={4}
          maxLength={2000}
          placeholder="Condition, edition, why you are selling it…"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className={`${inputClass} resize-y`}
        />
      </label>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className={labelClass}>
          Price (₹) <span className="text-red-600">*</span>
          <input
            type="text"
            name="price"
            required
            inputMode="decimal"
            placeholder="1200"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            className={inputClass}
          />
        </label>

        <label className={labelClass}>
          Category <span className="text-red-600">*</span>
          <select
            name="category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className={inputClass}
          >
            <option value="">Choose a category</option>
            {CATEGORIES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <label className={labelClass}>
          Condition <span className="text-red-600">*</span>
          <select
            name="condition"
            value={condition}
            onChange={(event) => setCondition(event.target.value)}
            className={inputClass}
          >
            <option value="">Choose a condition</option>
            {CONDITIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="negotiable"
          checked={negotiable}
          onChange={(event) => setNegotiable(event.target.checked)}
          className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
        />
        Price is negotiable
      </label>

      {/* Photos */}
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Photos</span>

        {photoCount > 0 && (
          <ul className="grid grid-cols-4 gap-2">
            {existingPhotos.map((url) => (
              <li key={url} className="relative aspect-square overflow-hidden rounded-lg bg-zinc-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="h-full w-full object-cover" />
                <RemovePhotoButton onClick={() => removeExistingPhoto(url)} disabled={pending} />
              </li>
            ))}
            {newPhotos.map((photo, index) => (
              <li
                key={photo.preview}
                className="relative aspect-square overflow-hidden rounded-lg bg-zinc-100"
              >
                {/* Local preview before upload, so a plain img tag is enough. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.preview} alt="" className="h-full w-full object-cover" />
                <RemovePhotoButton onClick={() => removeNewPhoto(index)} disabled={pending} />
              </li>
            ))}
          </ul>
        )}

        <input
          type="file"
          accept={ALLOWED_PHOTO_TYPES.join(",")}
          multiple
          onChange={handleFiles}
          disabled={pending || photoCount >= MAX_PHOTOS}
          className="block w-full cursor-pointer rounded-lg border border-zinc-300 bg-white p-2 text-sm text-zinc-600 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white disabled:cursor-not-allowed disabled:opacity-60"
        />

        <p className="text-xs text-zinc-500">
          Up to {MAX_PHOTOS} photos, JPG/PNG/WebP, 5 MB each. {photoCount}/{MAX_PHOTOS} added.
        </p>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center rounded-lg bg-emerald-600 px-4 font-medium text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending
          ? "Saving…"
          : props.mode === "edit"
            ? "Save changes"
            : "Post item"}
      </button>

      <p className="text-center text-xs text-zinc-500">
        {props.mode === "edit"
          ? "Removing a photo deletes it when you save."
          : "You can change or delete the listing later from My listings."}
      </p>
    </form>
  );
}

// The small "×" button on each photo preview.
function RemovePhotoButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label="Remove photo"
      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-sm leading-none text-white transition-colors hover:bg-black/80 disabled:opacity-50"
    >
      ×
    </button>
  );
}

// Turns a MIME type into a file extension for the Storage path.
function extensionFor(mimeType: string) {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}
