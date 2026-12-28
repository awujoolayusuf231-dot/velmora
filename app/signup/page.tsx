import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export default function SignupPage() {
  return <Suspense fallback={<main className="min-h-screen bg-[#faf8f7]"/>}><AuthForm mode="signup"/></Suspense>;
}
