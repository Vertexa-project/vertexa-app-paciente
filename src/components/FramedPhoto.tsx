import { useState } from "react";
import { cropOf, frameStyle, type CropRow } from "@/lib/photoFrame";

/** Ocupa o quadro 3:4 do pai (que precisa ser `relative` e `overflow-hidden`): foto inteira ou no enquadramento do profissional. */
export default function FramedPhoto({ src, alt, photo, lazy }: { src: string; alt: string; photo?: CropRow | null; lazy?: boolean }) {
  const [ratio, setRatio] = useState<number | null>(null);
  const crop = cropOf(photo);
  return (
    <img
      src={src}
      alt={alt}
      loading={lazy ? "lazy" : undefined}
      draggable={false}
      onLoad={(e) => {
        const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
        if (w && h) setRatio(w / h);
      }}
      className={crop && ratio ? "absolute max-w-none" : "absolute inset-0 w-full h-full object-contain"}
      style={crop && ratio ? frameStyle(crop, ratio) : undefined}
    />
  );
}
