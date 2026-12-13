import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { geistMono, geistSans } from "./fonts";
import "./globals.css";
import AppleMeta from "../components/AppleMeta";
import DevModeGate from "../components/DevModeGate";
import JsonLd from "../components/JsonLd";
import LegalGate from "../components/LegalGate";
import PaymentReturnHandler from "../components/PaymentReturnHandler";
import ServiceWorkerRegistrar from "../components/ServiceWorkerRegistrar";
import StaleChunkBanner from "../components/StaleChunkBanner";
import StoredAudioRepair from "../components/StoredAudioRepair";
import UiClickSound from "../components/UiClickSound";
import {
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_OG_IMAGE,
  SITE_TITLE,
  SITE_URL,
} from "../lib/site";

// Pages deploy sets NEXT_PUBLIC_BASE_PATH=/amoji-app; bare "/icon.svg" 404s there
// (live HTML emitted href="/icon.svg" → github.io root). Prefix like assetUrl.
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Card greet / voice-card audition / poke voice all speak through the free
  // Google Translate MP3 tier (lib/gtts.ts). That endpoint now answers 404 to
  // any request carrying a Referer, and the default policy sends this origin
  // on cross-origin media requests. The media element then fails with
  // NotSupportedError and the card is silent (Edge is dead, OS synth is
  // deliberately refused for greets). `same-origin` keeps document.referrer
  // for in-app back navigation while sending no Referer cross-origin.
  referrer: "same-origin",
  title: {
    default: SITE_TITLE,
    template: "%s · Amoji",
  },
  description: SITE_DESCRIPTION,
  applicationName: "Amoji",
  keywords: [...SITE_KEYWORDS],
  authors: [{ name: "MonMonMars", url: "https://github.com/MonMonMars/amoji-app" }],
  creator: "MonMonMars",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Amoji",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: SITE_OG_IMAGE,
        width: 512,
        height: 512,
        alt: "Amoji companion",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [SITE_OG_IMAGE],
  },
  icons: {
    icon: `${BASE_PATH}/icon.svg`,
    apple: SITE_OG_IMAGE,
  },
};

// r2026-10-04.71 — installed-app shell: viewportFit cover lets the emotion
// engine paint edge-to-edge (notch + home-indicator areas included), and the
// dark theme colors the browser/standalone chrome.
export const viewport: Viewport = {
  themeColor: "#171717",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/*
        r2026-12-08 — GitHub Pages cannot send `Cache-Control`, so ask the
        browser not to reuse a stored document. With the service worker gone
        (public/sw.js now self-destructs), these metas are what stop an old
        HTML shell from referencing hashed chunks that no longer exist.
        React 19 hoists these <meta> elements into <head>.
      */}
      <meta httpEquiv="cache-control" content="no-cache, no-store, must-revalidate" />
      <meta httpEquiv="pragma" content="no-cache" />
      <meta httpEquiv="expires" content="0" />
      <body className="min-h-full flex flex-col">
        {/*
          r126 — speed tier: the browser warms DNS+TLS to the free LLM lane
          at page load (preconnect) so the first chat turn skips the ~1s
          handshake stall. Pollinations is warmed because it is the always-
          present fallback lane even when a keyed brain is configured.
          r142 — the free lane races hosts, so the OVHcloud endpoint gets the
          same head start; otherwise it would pay the full handshake on the
          very first turn and always lose to Pollinations.
          r143 — OVH is where most of the free capacity now comes from (its
          quota is per model, so it rotates several), which makes this warm
          connection worth even more than before. Note Pollinations' one
          anonymous model is itself "GPT-OSS 20B (OVH)", so these two
          preconnects are not two vendors — they are two quotas on one
          upstream plus Puter, which loads its SDK on demand.
        */}
        <link rel="preconnect" href="https://text.pollinations.ai" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://text.pollinations.ai" />
        <link rel="preconnect" href="https://oai.endpoints.kepler.ai.cloud.ovh.net" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://oai.endpoints.kepler.ai.cloud.ovh.net" />
        {/*
          J-089 — the widened free race: llm7.io is a keyless independent host,
          and our own Worker (the VRM CDN) also proxies the free lane with a
          different egress IP. Preconnect both so the first turn does not pay
          the handshake and lose to Pollinations; the same hosts are also
          warmed by warmLane() at chat-room mount.
        */}
        <link rel="preconnect" href="https://api.llm7.io" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://api.llm7.io" />
        <link rel="preconnect" href="https://amoji-cast-cdn.monmonmars.workers.dev" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://amoji-cast-cdn.monmonmars.workers.dev" />
        <link rel="preconnect" href="https://speech.platform.bing.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://speech.platform.bing.com" />
        {/*
          J-103 — the Google Translate TTS host (lib/gtts.ts) was never warmed,
          so the FIRST clause of a reply paid DNS+TLS before a single byte of
          audio could arrive: the owner's 「the voice come after the caption for
          one or two seconds」. `prepareTtsOrigin()` in lib/gtts.ts also warms it
          from the room, because a reply can land before this link is honoured.
        */}
        <link rel="preconnect" href="https://translate.google.com" />
        <link rel="dns-prefetch" href="https://translate.google.com" />
        <JsonLd />
        <AppleMeta />
        <ServiceWorkerRegistrar />
        <StaleChunkBanner />
        <StoredAudioRepair />
        <UiClickSound />
        <DevModeGate />
        <LegalGate />
        <PaymentReturnHandler />
        {children}
      </body>
    </html>
  );
}
