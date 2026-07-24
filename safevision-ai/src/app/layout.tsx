import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/components/shared/Toast";

export const metadata: Metadata = {
  title: "SafeVision AI — Missing Person Detection System",
  description: "Real-time AI-powered surveillance dashboard for detecting and tracking missing persons across multiple camera feeds.",
  keywords: "surveillance, missing persons, AI detection, security, tracking, face recognition",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <AuthProvider>
          <ToastProvider>
            {children}
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
