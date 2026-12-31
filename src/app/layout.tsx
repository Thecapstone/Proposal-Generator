import type { Metadata } from "next";
import DelayBanner from "@/components/delay-banner";
import NewProposalPopup from "@/components/new-popup";
import "./globals.css";

export const metadata: Metadata = {
  title: "New proposal | Koya",
  description: "Capture the details needed to generate a client proposal.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><DelayBanner />{children}<NewProposalPopup /></body></html>;
}
