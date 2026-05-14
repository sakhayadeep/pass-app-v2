"use client";

import Image from "next/image";

function getDomain(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

interface FaviconProps {
  url: string;
  size?: number;
  className?: string;
}

export function Favicon({ url, size = 16, className }: FaviconProps) {
  const domain = getDomain(url);
  if (!domain) return null;

  return (
    <Image
      src={`https://www.google.com/s2/favicons?domain=${domain}&sz=${size}`}
      alt=""
      width={size}
      height={size}
      className={className}
      referrerPolicy="no-referrer"
      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
    />
  );
}
