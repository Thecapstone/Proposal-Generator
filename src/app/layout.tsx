import type { Metadata } from "next";
import DelayBanner from "@/components/delay-banner";
import Sidebar from "@/components/sidebar";
import NewProposalPopup from "@/components/new-popup";
import "./globals.css";

export const metadata: Metadata = {
  title: "Proposals | Admin",
  description: "Capture the details needed to generate a client proposal.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><div className="min-h-screen md:flex"><Sidebar /><div className="min-w-0 flex-1"><DelayBanner />{children}</div></div><NewProposalPopup /></body></html>;
}
