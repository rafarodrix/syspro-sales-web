import { PWA_LIGHT_BACKGROUND, PWA_DARK_BACKGROUND } from "@/lib/brand-appearance";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { carregarAparencia } from "@/lib/appearance-server";
import { SessionQueryProvider } from "@/components/session-query-provider";
import { PwaRegistration } from "@/components/pwa-registration";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-app",
});

export const metadata: Metadata = {
  title: "Syspro Reports | Trilink",
  description: "Relatórios e inteligência de negócios com dados do Syspro ERP",
  icons: { apple: [{ url: "/pwa-icons/apple.png", sizes: "180x180", type: "image/png" }] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: PWA_LIGHT_BACKGROUND }, { media: "(prefers-color-scheme: dark)", color: PWA_DARK_BACKGROUND }],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { usuarioId, escopoConsultas, aparencia } = await carregarAparencia();
  return (
    <html lang="pt-BR" data-palette={aparencia.paleta} data-base={aparencia.base} data-mode={aparencia.modo} className={aparencia.modo==="dark"?"dark":"light"} suppressHydrationWarning data-scroll-behavior="smooth">
      <head><script dangerouslySetInnerHTML={{__html:"(function(){var r=document.documentElement,m=r.dataset.mode,d=m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);r.classList.toggle('dark',d);r.classList.toggle('light',!d);r.style.colorScheme=d?'dark':'light';})();"}} /></head>
      <body className={`min-h-dvh bg-background font-sans antialiased ${inter.variable}`}>
        <ThemeProvider key={usuarioId ?? "guest"} usuarioId={usuarioId} inicial={aparencia}>
          <PwaRegistration />
          <SessionQueryProvider escopoInicial={escopoConsultas}>{children}</SessionQueryProvider>
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
