import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shift handover | Lumen",
  description: "Morning handover for the front desk team.",
  icons: { icon: "/lumen.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body>{children}</body></html>;
}
