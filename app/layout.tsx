import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/feedback";

export const metadata: Metadata = {
  title: "Content Forge — Plan. Create. Grow.",
  description:
    "A private content strategy & marketing command center — plan, generate, organize, schedule, analyze, and improve content across platforms.",
};

export const viewport: Viewport = {
  themeColor: "#08080e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
