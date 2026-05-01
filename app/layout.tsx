import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Form Filler - Automation Dashboard",
  description: "Google Form automation tool with LLM-powered rule generation",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 antialiased">
        {children}
      </body>
    </html>
  );
}
