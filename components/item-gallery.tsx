"use client";

import { useState } from "react";
import { cn } from "@/components/ui/cn";

// Photo gallery for the item detail page: one big photo and small thumbnails.
// This is a Client Component only because tapping a thumbnail changes the
// selected photo. Photos are real listing photos, never decorative images.
export default function ItemGallery({
  images,
  title,
}: {
  images: string[];
  title: string;
}) {
  // Index of the photo shown in the big frame.
  const [selected, setSelected] = useState(0);

  if (images.length === 0) {
    return (
      <div className="flex aspect-[4/3] w-full items-center justify-center border-2 border-dashed border-line-medium bg-surface text-caption text-faint">
        No photo
      </div>
    );
  }

  // Guard against an old index if the photo list ever changes.
  const current = images[Math.min(selected, images.length - 1)];

  return (
    <div>
      <div className="aspect-[4/3] w-full overflow-hidden border-2 border-line bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current}
          alt={title}
          className="h-full w-full object-cover"
        />
      </div>

      {images.length > 1 && (
        <ul className="mt-2 grid grid-cols-4 gap-2">
          {images.map((url, index) => (
            <li key={url}>
              <button
                type="button"
                onClick={() => setSelected(index)}
                aria-label={`Show photo ${index + 1}`}
                aria-pressed={index === selected}
                className={cn(
                  "block aspect-square w-full cursor-pointer overflow-hidden border-2 bg-surface transition-colors focus-visible:shadow-focus focus-visible:outline-none",
                  index === selected
                    ? "border-ink"
                    : "border-line hover:border-line-medium"
                )}
              >
                {/* Small version of the same public Storage photo. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
