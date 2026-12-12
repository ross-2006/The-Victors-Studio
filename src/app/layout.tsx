import type { Metadata } from "next";
import "./globals.css";

const SITE_URL = "https://the-victors-studio.iligan.workers.dev";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "The Victors Studio | Dance & Creative Space in Iligan City",
  description:
    "Book studio rehearsals, pageant trainings, workshops, and content shoots at The Victors Studio in Pala-o, Iligan City. Non-AC ₱250/hr, With AC ₱400/hr. Open daily until 11:30 PM.",
  icons: {
    icon: "/images/logo.png",
    shortcut: "/images/logo.png",
    apple: "/images/logo.png",
  },
  openGraph: {
    title: "The Victors Studio — Book a Dance & Creative Space in Iligan City",
    description:
      "A safe & creative space for Dance, Training, and Movement. Non-AC ₱250/hr · With AC ₱400/hr · Open daily until 11:30 PM at 2F Alco Building, Pala-o, Iligan City.",
    url: SITE_URL,
    siteName: "The Victors Studio",
    locale: "en_PH",
    type: "website",
    images: [
      {
        url: "/images/studio/studio-hero.jpg",
        width: 1200,
        height: 800,
        alt: "The Victors Studio — Bright Dance & Creative Space in Iligan City",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "The Victors Studio | Dance & Creative Space in Iligan City",
    description:
      "Book rehearsals, pageant trainings, workshops & shoots online. Non-AC ₱250/hr · With AC ₱400/hr · Open daily until 11:30 PM.",
    images: ["/images/studio/studio-hero.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans bg-canvas text-ink min-h-screen antialiased selection:bg-bronze/20 selection:text-ink">
        {children}
      </body>
    </html>
  );
}
