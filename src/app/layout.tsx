import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, IBM_Plex_Mono, Newsreader } from "next/font/google";
import { site } from "@/content/site";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { FluidBackground } from "@/components/fluid/FluidBackground";
import { LinkMarks } from "@/components/ui/LinkMarks";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import "./globals.css";

const display = Newsreader({ variable: "--font-display", subsets: ["latin"], style: ["normal", "italic"], weight: ["400", "500"] });
const body = Hanken_Grotesk({ variable: "--font-body", subsets: ["latin"] });
const mono = IBM_Plex_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: `${site.name} · ${site.tagline}`,
  description: site.description,
};

export const viewport: Viewport = {
  themeColor: "#9fe4d8",
};

/**
 * Runs before paint:
 * - data-js lets CSS hide sections until the cursors build them (no flash of finished text)
 * - the logo takes one highlighter colour per visit
 * - if the builder has not started after 5 s (script blocked or failed), everything is shown
 */
const PRE_PAINT = `(function(){var d=document.documentElement;d.dataset.js="";
var c=["--mark-coral","--mark-blue","--mark-butter"];d.style.setProperty("--logo-hl","var("+c[Math.floor(Math.random()*3)]+")");
if(matchMedia("(prefers-reduced-motion: reduce)").matches)d.dataset.buildOff="";
setTimeout(function(){if(!("buildStarted" in d.dataset))d.dataset.buildOff=""},5000)})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <FluidBackground />
        <SmoothScroll>
          <Header />
          {children}
          <Footer />
        </SmoothScroll>
        <LinkMarks />
      </body>
    </html>
  );
}
