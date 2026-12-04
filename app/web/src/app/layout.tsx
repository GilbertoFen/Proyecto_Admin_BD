import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "meliodas.mov | Plataforma de Cine y Recomendaciones",
  description:
    "Descubre películas recomendadas, joyas ocultas y favoritas según tus gustos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
