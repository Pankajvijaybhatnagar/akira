import CandidateAuth from "@/components/candidate/CandidateAuth";

export const metadata = {
  title: "Create a candidate account",
  description: "Create your Akira Consulting candidate profile, upload your resume and get matched with roles in Japan.",
};

export default function CandidateRegisterPage() {
  return <CandidateAuth initialMode="register" />;
}
