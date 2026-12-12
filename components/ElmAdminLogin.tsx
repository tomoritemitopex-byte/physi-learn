"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type ElmAdminLoginApp = {
  ports: {
    navigate: {
      subscribe: (callback: (url: string) => void) => void;
    unsubscribe: (callback: (url: string) => void) => void;
    };
  };
};

export default function ElmAdminLogin() {
  const router = useRouter();
  const holderRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if (!scriptReady) return;
    const holder = holderRef.current;
    const elm = (window as unknown as {
      Elm?: { AdminLogin: { init: (options: { node: HTMLElement }) => ElmAdminLoginApp } };
    }).Elm;
    if (!holder || !elm) return;

    const app = elm.AdminLogin.init({ node: holder });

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
        src="/elm/adminLogin.js"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
      />
      <div ref={holderRef} />
    </>
  );
}
