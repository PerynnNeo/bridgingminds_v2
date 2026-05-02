import type { Metadata } from "next";
import ProfilePage from "@/components/ProfilePage";

export const metadata: Metadata = {
  title: "My Progress",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ProfilePage />;
}
