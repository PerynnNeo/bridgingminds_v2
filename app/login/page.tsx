import type { Metadata } from "next";
import AuthForm from "@/components/AuthForm";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to BridgingMinds to access your AI communication assistant and speech practice tools.",
  alternates: { canonical: "https://bridgingminds.app/login" },
};

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
