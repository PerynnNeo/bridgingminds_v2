import type { Metadata } from "next";
import AuthForm from "@/components/AuthForm";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create your free BridgingMinds account and start improving your communication confidence today.",
  alternates: { canonical: "https://bridgingminds.app/signup" },
};

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}
