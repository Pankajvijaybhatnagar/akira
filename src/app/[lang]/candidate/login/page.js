import CandidateAuth from "@/components/candidate/CandidateAuth";

export const metadata = {
  title: "Candidate sign in",
  description: "Sign in to your Akira Consulting candidate profile to update your details and resume.",
};

export default function CandidateLoginPage() {
  return <CandidateAuth initialMode="login" />;
}
