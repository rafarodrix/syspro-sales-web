import { PWA_BRAND_COLOR, PWA_LIGHT_BACKGROUND } from "@/lib/brand-appearance";
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Syspro Reports | Trilink",
    short_name: "Syspro Reports",
    description: "Visão 360° e inteligência empresarial com dados do Syspro ERP",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: PWA_LIGHT_BACKGROUND,
    theme_color: PWA_BRAND_COLOR,
    icons: [
      { src: "/pwa-icons/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icons/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icons/512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
