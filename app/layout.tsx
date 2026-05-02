import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  applicationName: "BridgingMinds",
  manifest: "/manifest.webmanifest",
  title: {
    default: "BridgingMinds - AI Communication Assistant",
    template: "%s - BridgingMinds",
  },
  description:
    "BridgingMinds helps people with speech difficulties express themselves clearly with AI-powered speech support and practice tools.",
  robots: { index: true, follow: true },
  openGraph: {
    siteName: "BridgingMinds",
    type: "website",
    locale: "en_GB",
    title: "BridgingMinds - AI Communication Assistant",
    description:
      "Speak freely. BridgingMinds helps people with speech difficulties express themselves clearly.",
  },
  twitter: { card: "summary_large_image" },
  appleWebApp: {
    capable: true,
    title: "BridgingMinds",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.svg", sizes: "192x192", type: "image/svg+xml" },
      { url: "/icons/icon-512.svg", sizes: "512x512", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.svg", sizes: "180x180", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#A8D5B5",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
