import type { Metadata } from "next";
import TranslatorPage from "@/components/TranslatorPage";

export const metadata: Metadata = {
  title: "Translator",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <TranslatorPage />;
}
