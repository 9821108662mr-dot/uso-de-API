import "./globals.css";

export const metadata = {
  title: "Países del Mundo | Explorer",
  description:
    "Explora información detallada de todos los países del mundo: capital, población, idiomas, monedas, coordenadas y más.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}

