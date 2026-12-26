import React from "react";
import { getDisplayUrl, getMediaType } from "../lib/media";
import { Icon } from "./Art";

/** A small preview of an uploaded file. Videos show their first frame. */
export default function MediaThumb({ url, alt = "", className = "" }) {
  const type = getMediaType(url);
  if (type === "image") return <img src={getDisplayUrl(url)} alt={alt} className={className} loading="lazy" />;
  if (type === "video") {
    return (
      <span className={`video-thumb ${className}`}>
        <video src={`${getDisplayUrl(url)}#t=0.1`} aria-label={alt || undefined} muted playsInline preload="metadata" />
        <span className="play-mark"><Icon name="play" /></span>
      </span>
    );
  }
  return (
    <span className={`file-thumb ${className}`} role={alt ? "img" : undefined} aria-label={alt || undefined}>
      <Icon name="file" size={32} />
    </span>
  );
}
