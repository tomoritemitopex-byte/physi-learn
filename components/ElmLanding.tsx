"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

type ElmLesson = { slug: string; title: string; topic: string };

type ElmLandingProps = {
  dbDown: boolean;
  lessons: ElmLesson[];
};

type ElmApp = {
  ports: {
    reloadPage: {
      subscribe: (callback: () => void) => void;
    unsubscribe: (callback: () => void) => void;
    };
  };
};

export default function ElmLanding({ dbDown, lessons }: ElmLandingProps) {
  const router = useRouter();
  const holderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const holder = holderRef.current;
    const elm = (window as unknown as {
      Elm?: { Landing: { init: (options: { node: HTMLElement; flags: unknown }) => ElmApp } };
    }).Elm;
    if (!holder || !elm) return;

    const app = elm.Landing.init({
      node: holder,
      flags: { dbDown, lessons },
    });

    const onReloadPage = () => {
      router.refresh();
    };
    app.ports.reloadPage.subscribe(onReloadPage);

    return () => {
      app.ports.reloadPage.unsubscribe(onReloadPage);
    };
  }, [dbDown, lessons, router]);

  return <div ref={holderRef} />;
}
