import CandidateAuth from "@/components/candidate/CandidateAuth";
import { getDictionary } from "@/locales";
import { pageMetadata } from "@/i18n/metadata";

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { meta } = getDictionary(lang).ui.candidate;
  return { ...pageMetadata(lang, "/login", { title: meta.loginTitle, description: meta.loginDescription }), robots: { index: false, follow: true } };
}

// One sign-in for everyone: candidates go to their dashboard, admins choose admin panel or candidate area.
export default function LoginPage() {
  return <CandidateAuth initialMode="login" />;
}
