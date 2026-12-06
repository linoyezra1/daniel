import type { Metadata, Viewport } from "next";
import { Assistant } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const assistant = Assistant({
  subsets: ["hebrew", "latin"],
  variable: "--font-assistant",
});

export const metadata: Metadata = {
  title: "מסגרייה | ניהול פרויקטים",
  description: "ניהול פרויקטים, הוצאות ועובדים לענף המתכת",
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="he" dir="rtl" className="light bg-background">
      <body className={`${assistant.variable} font-sans antialiased`}>
        <StoreProvider>
          <AppShell>{children}</AppShell>
        </StoreProvider>
      </body>
    </html>
  );
}
