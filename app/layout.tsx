import type { Metadata } from "next";
import "./globals.css";
import "./learning-template.css";

export const metadata: Metadata = {
  title: "PHYSI Learn",
  description: "Understand, explore, check and review what you are learning.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
