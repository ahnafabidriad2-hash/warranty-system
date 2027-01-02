import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const onest = localFont({
  src: "../../node_modules/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-onest",
});

export const metadata: Metadata = {
  title: { default: "WarrantyKeepers", template: "%s | WarrantyKeepers" },
  description: "Every warranty, claim and repair in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${onest.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}