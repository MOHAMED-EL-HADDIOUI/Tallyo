import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tallyo — AI quote-to-cash for trade contractors",
  description:
    "Turn a voice note, photos and measurements from the job site into an itemized, correctly priced proposal in minutes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
