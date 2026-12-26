import React from "react";
import { getDisplayUrl, getMediaType } from "../lib/media";

/** A small preview of an uploaded file. Videos show their first frame. */
export default function MediaThumb({ url, alt = "", className }) {
  const type = getMediaType(url);
  if (type === "image") return <img src={getDisplayUrl(url)} alt={alt} className={className} />;
  if (type === "video") {
    return (
      <video
        src={`${getDisplayUrl(url)}#t=0.1`} aria-label={alt || undefined}
        className={className} muted playsInline preload="metadata"
      />
    );
  }
  return (
    <div className={className} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
      📄
    </div>
  );
}
