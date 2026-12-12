"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";

export type ElmLesson = {
  slug: string;
  title: string;
  topic: string;
  understand_md: string;
  explore_md: string;
  check_question: string;
  check_keywords: string;
  review_md: string;
};

type ElmLessonFlowProps = {
  lesson: ElmLesson;
};

export default function ElmLessonFlow({ lesson }: ElmLessonFlowProps) {
  const holderRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if (!scriptReady) return;
    const holder = holderRef.current;
    const elm = (window as unknown as {
      Elm?: {
        LessonFlow: {
          init: (options: { node: HTMLElement; flags: unknown }) => {
            ports: {
              saveHandle: {
                subscribe: (callback: (value: string) => void) => void;
              unsubscribe: (callback: (value: string) => void) => void;
              };
              clearHandle: {
                subscribe: (callback: () => void) => void;
              unsubscribe: (callback: () => void) => void;
              };
            };
          };
        };
      };
    }).Elm;
    if (!holder || !elm) return;

    let handle = "";
    try {
      handle = localStorage.getItem("physi_learn_handle") ?? "";
    } catch {
      handle = "";
    }

    const app = elm.LessonFlow.init({
      node: holder,
      flags: {
        lesson: {
          ...lesson,
          understandMd: lesson.understand_md,
          exploreMd: lesson.explore_md,
          checkQuestion: lesson.check_question,
          checkKeywords: lesson.check_keywords,
          reviewMd: lesson.review_md,
        },
        handle,
      },
    });

    const onSaveHandle = (value: string) => {
      try {
        localStorage.setItem("physi_learn_handle", value);
      } catch {}
    };
    app.ports.saveHandle.subscribe(onSaveHandle);

    const onClearHandle = () => {
      try {
        localStorage.removeItem("physi_learn_handle");
      } catch {}
    };
    app.ports.clearHandle.subscribe(onClearHandle);

    return () => {
      app.ports.saveHandle.unsubscribe(onSaveHandle);
      app.ports.clearHandle.unsubscribe(onClearHandle);
    };
  }, [lesson, scriptReady]);

  return (
    <>
      <Script
        src="/elm/lessonFlow.js"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
      />
      <div ref={holderRef} />
    </>
  );
}
