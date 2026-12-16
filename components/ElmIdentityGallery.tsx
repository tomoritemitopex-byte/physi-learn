"use client";

import { useEffect, useRef } from "react";

export default function ElmIdentityGallery() {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = container.current;
    const instance = (window as unknown as { Elm?: { IdentityGallery?: { init: (input: { node: HTMLElement }) => unknown } } }).Elm;
    if (!node || !instance?.IdentityGallery) return;
    instance.IdentityGallery.init({ node });
  }, []);
  return <div ref={container} aria-label="PHYSI Learn identity collection design preview" />;
}
