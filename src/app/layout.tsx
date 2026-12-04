import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { carregarAparencia } from "@/lib/appearance-server";
import { PwaRegistration } from "@/components/pwa-registration";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-app",
});

export const metadata: Metadata = {
  title: "Syspro ERP | Trilink",
  description: "Relatórios e inteligência de negócios com dados do Syspro ERP",
  icons: { apple: [{ url: "/pwa-icons/apple.png", sizes: "180x180", type: "image/png" }] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fafafa" }, { media: "(prefers-color-scheme: dark)", color: "#080d15" }],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { usuarioId, aparencia } = await carregarAparencia();
  return (
    <html lang="pt-BR" data-palette={aparencia.paleta} data-base={aparencia.base} suppressHydrationWarning data-scroll-behavior="smooth">
      <body className={`min-h-dvh bg-background font-sans antialiased ${inter.variable}`}>
        <ThemeProvider key={usuarioId ?? "guest"} usuarioId={usuarioId} inicial={aparencia} attribute="class" defaultTheme="system" enableSystem>
          <PwaRegistration />
          {children}
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
