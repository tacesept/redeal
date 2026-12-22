"use client";

import Image from "next/image";
import { ImageOff } from "lucide-react";
import { useState } from "react";

const supportedSource =
  /^\/(?:demo\/[a-z-]+\.jpg|api\/photos\/(?:product|shop|correction|report|file)\/[a-f0-9-]+(?:\?[a-z\d=&]+)?)$/;

function PhotoContent({
  src,
  alt,
  eager,
  sizes,
}: {
  src?: string | null;
  alt: string;
  eager: boolean;
  sizes: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src || !supportedSource.test(src)) {
    return (
      <div
        className="photo-placeholder"
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
      >
        <ImageOff size={28} aria-hidden="true" />
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized
      preload={eager}
      onError={() => setFailed(true)}
    />
  );
}

export function Photo({
  src,
  alt,
  className = "",
  eager = false,
  sizes = "(max-width: 640px) 100vw, (max-width: 950px) 50vw, 33vw",
}: {
  src?: string | null;
  alt: string;
  className?: string;
  eager?: boolean;
  sizes?: string;
}) {
  return (
    <div className={`photo ${className}`}>
      <PhotoContent key={src} src={src} alt={alt} eager={eager} sizes={sizes} />
    </div>
  );
}
