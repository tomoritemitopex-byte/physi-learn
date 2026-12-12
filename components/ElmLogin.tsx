"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

type ElmLoginApp = {
  ports: {
    navigateHome: {
      subscribe: (callback: () => void) => { unsubscribe: () => void };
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

    const subscription = app.ports.navigateHome.subscribe(() => {
      router.push("/");
      router.refresh();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  return <div ref={holderRef} />;
}
