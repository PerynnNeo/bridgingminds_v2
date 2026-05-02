import type { Metadata } from "next";
import StudentDetailPage from "@/components/StudentDetailPage";

export const metadata: Metadata = {
  title: "Student Detail",
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StudentDetailPage studentId={id} />;
}
