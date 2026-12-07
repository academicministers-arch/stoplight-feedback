import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.AUTH_URL || "https://feedback.thestoplightapproach.org"),
  title: { default: "Feedback | The Stoplight Approach", template: "%s | The Stoplight Approach" },
  description: "Share your feedback with The Stoplight Approach. Your voice helps us build connected people, caring communities and a kinder world.",
  openGraph: { title: "Feedback | The Stoplight Approach", description: "Share your feedback with The Stoplight Approach.", type: "website" },
};
export const viewport: Viewport = { themeColor: "#00854f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-soft">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
