import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Serif } from "next/font/google";
import type { ReactNode } from "react";
import { C } from "@/lib/tokens";

const plexSerif = IBM_Plex_Serif({
  weight: ["400", "600"],
  subsets: ["latin"],
  variable: "--font-display",
});
const bricolage = Bricolage_Grotesque({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-body",
});
const plexMono = IBM_Plex_Mono({
  weight: ["400", "500"],
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Today on Faraday",
  description: "Internal daily ops summary — Daily Challenge metrics and pipeline health.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${plexSerif.variable} ${bricolage.variable} ${plexMono.variable}`}>
      <body
        style={{
          margin: 0,
          background: C.warmWhite,
          color: C.nearBlack,
          fontFamily: "var(--font-body), sans-serif",
        }}
      >
        {children}
      </body>
    </html>
  );
}
