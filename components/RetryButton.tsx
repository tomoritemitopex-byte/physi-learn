"use client";

import { useRouter } from "next/navigation";

export default function RetryButton({ label = "Try again" }: { label?: string }) {
  const router = useRouter();
  return (
    <button type="button" className="primary focus slim retryButton" onClick={() => router.refresh()}>
      {label}
    </button>
  );
}
