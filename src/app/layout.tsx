import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Victors Studio | Dance & Creative Space in Iligan City",
  description:
    "Book studio rehearsals, pageant trainings, workshops, and content shoots at The Victors Studio in Pala-o, Iligan City. Non-AC ₱250/hr, With AC ₱400/hr. Open daily until 11:30 PM.",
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
