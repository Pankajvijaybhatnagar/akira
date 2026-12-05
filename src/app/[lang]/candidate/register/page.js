import CandidateAuth from "@/components/candidate/CandidateAuth";
import { getDictionary } from "@/locales";
import { pageMetadata } from "@/i18n/metadata";

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { meta } = getDictionary(lang).ui.candidate;
  return pageMetadata(lang, "/candidate/register", { title: meta.registerTitle, description: meta.registerDescription });
}

export default function CandidateRegisterPage() {
  return <CandidateAuth initialMode="register" />;
}
