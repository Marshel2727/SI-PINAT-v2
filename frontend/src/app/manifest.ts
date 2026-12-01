import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SI-PINAT — Peminatan Teknik Komputer UNM",
    short_name: "SI-PINAT",
    description:
      "Sistem Pendukung Keputusan Jalur Peminatan Mahasiswa Program Studi Teknik Komputer Universitas Negeri Makassar.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#011e60",
    theme_color: "#011e60",
    lang: "id",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
