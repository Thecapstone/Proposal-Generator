import type { Metadata } from "next";
import ProposalForm from "@/components/proposal-form";

export const metadata: Metadata = { title: "New proposal | Admin" };

export default function Page() {
  return <ProposalForm />;
}
