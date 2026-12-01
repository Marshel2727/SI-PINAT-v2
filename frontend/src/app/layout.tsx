import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Poppins } from "next/font/google";
import "./globals.css";
import "./print.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#011e60",
};

export const metadata: Metadata = {
  applicationName: "SI-PINAT",
  title: "SI-PINAT — Sistem Rekomendasi Peminatan TEKOM UNM",
  description:
    "Sistem Pendukung Keputusan Jalur Peminatan Mahasiswa Program Studi Teknik Komputer Universitas Negeri Makassar.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SI-PINAT",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${poppins.variable} ${jetbrainsMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
