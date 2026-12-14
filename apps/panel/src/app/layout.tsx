import { ServiceWorker } from "@/features/sync";
import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "leaflet/dist/leaflet.css";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "Abasto · Panel",
  description: "Panel de gestión de Abasto",
  robots: { index: false, follow: false },
  icons: {
    icon: "/images/brand/isotipo-fondo.png",
    apple: "/icons/panel-192.png",
  },
};

export const viewport: Viewport = { themeColor: "#002444" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} ${jakarta.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* display=block: con otra opción se vería el nombre del icono mientras carga la fuente. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0..1,0&display=block"
        />
      </head>
      <body className="bg-surface font-sans text-on-surface antialiased">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
