import type { Metadata } from "next";
import PracticePage from "@/components/PracticePage";

export const metadata: Metadata = {
  title: "Word Practice",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <PracticePage />;
}
