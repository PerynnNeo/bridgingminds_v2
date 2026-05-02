import type { Metadata } from "next";
import TherapistPage from "@/components/TherapistPage";

export const metadata: Metadata = {
  title: "Students",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <TherapistPage view="students" />;
}
