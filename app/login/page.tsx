import Script from "next/script";
import ElmLogin from "@/components/ElmLogin";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <>
      <Script src="/elm/login.js" strategy="beforeInteractive" />
      <ElmLogin />
    </>
  );
}
