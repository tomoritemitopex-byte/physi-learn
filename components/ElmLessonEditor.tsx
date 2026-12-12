"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type ElmLessonEditorApp = {
  ports: {
    navigate: {
      subscribe: (callback: (url: string) => void) => void;
    unsubscribe: (callback: (url: string) => void) => void;
    };
  };
};

export default function ElmLessonEditor({ id }: { id: string }) {
  const router = useRouter();
  const holderRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if (!scriptReady) return;
    const holder = holderRef.current;
    const elm = (window as unknown as {
      Elm?: { LessonEditor: { init: (options: { node: HTMLElement; flags: unknown }) => ElmLessonEditorApp } };
    }).Elm;
    if (!holder || !elm) return;

    const app = elm.LessonEditor.init({
      node: holder,
      flags: { id },
    });

    const onNavigate = (url: string) => {
      router.push(url);
      router.refresh();
    };
    app.ports.navigate.subscribe(onNavigate);

    return () => {
      app.ports.navigate.unsubscribe(onNavigate);
    };
  }, [id, router, scriptReady]);

  return (
    <>
      <Script
        src="/elm/lessonEditor.js"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
      />
      <div ref={holderRef} />
    </>
  );
}
