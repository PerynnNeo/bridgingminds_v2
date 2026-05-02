import type { Metadata } from "next";
import TherapistPage from "@/components/TherapistPage";

export const metadata: Metadata = {
  title: "Assign Practice",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <TherapistPage view="assign" />;
}
