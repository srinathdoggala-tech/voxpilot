import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VoxPilot — Real-Time Voice AI Observatory",
  description: "Enterprise-grade real-time Voice AI Agent platform with live pipeline observability",
};

export default function RootLayout({ children }: React.PropsWithChildren) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-full bg-void text-text font-ui">{children}</body>
    </html>
  );
}