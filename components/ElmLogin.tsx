"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

type ElmLoginApp = {
  ports: {
    navigateHome: {
      subscribe: (callback: () => void) => void;
    unsubscribe: (callback: () => void) => void;
    };
  };
};

export default function ElmLogin() {
  const router = useRouter();
  const holderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const holder = holderRef.current;
    const elm = (window as unknown as {
      Elm?: { Login: { init: (options: { node: HTMLElement }) => ElmLoginApp } };
    }).Elm;
    if (!holder || !elm) return;

    const app = elm.Login.init({ node: holder });

    const onNavigateHome = () => {
      router.push("/");
      router.refresh();
    };
    app.ports.navigateHome.subscribe(onNavigateHome);

    return () => {
      app.ports.navigateHome.unsubscribe(onNavigateHome);
    };
  }, [router]);

  return <div ref={holderRef} />;
}
