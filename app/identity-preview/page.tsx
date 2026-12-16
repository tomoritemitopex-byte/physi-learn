import Script from "next/script";
import ElmIdentityGallery from "@/components/ElmIdentityGallery";

export const metadata = { title: "Identity collection concept | PHYSI Learn" };

// Fictional, local-only interactive design. Never pass personal or server data here.
export default function IdentityPreviewPage() {
  return (
    <>
      <Script src="/elm/identityGallery.js" strategy="beforeInteractive" />
      <ElmIdentityGallery />
    </>
  );
}
