import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { appConfig } from "@/config/app";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export const metadata: Metadata = {
  title: { default: appConfig.name, template: `%s | ${appConfig.name}` },
  description: appConfig.description,
};

export const viewport: Viewport = { themeColor: "#0c1020", colorScheme: "dark" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          mobileOffset={{ bottom: 80 }}
          toastOptions={{
            style: { background: "#1c223a", border: "1px solid #2a3152", color: "#eef0fc", fontFamily: "inherit" },
          }}
        />
      </body>
    </html>
  );
}
