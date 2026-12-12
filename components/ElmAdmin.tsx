"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type ElmAdminApp = {
  ports: {
    navigate: {
      subscribe: (callback: (url: string) => void) => void;
    unsubscribe: (callback: (url: string) => void) => void;
    };
  };
};

export default function ElmAdmin() {
  const router = useRouter();
  const holderRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if (!scriptReady) return;
    const holder = holderRef.current;
    const elm = (window as unknown as {
      Elm?: { Admin: { init: (options: { node: HTMLElement }) => ElmAdminApp } };
    }).Elm;
    if (!holder || !elm) return;

    const app = elm.Admin.init({ node: holder });

    const onNavigate = (url: string) => {
      router.push(url);
      router.refresh();
    };
    app.ports.navigate.subscribe(onNavigate);

    return () => {
      app.ports.navigate.unsubscribe(onNavigate);
    };
  }, [router, scriptReady]);

  return (
    <>
      <Script
        src="/elm/admin.js"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
      />
      <div ref={holderRef} />
    </>
  );
}
