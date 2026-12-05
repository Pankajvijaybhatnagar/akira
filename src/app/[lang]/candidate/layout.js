import { ToastProvider } from "@/components/admin/ui";
import { getDictionary } from "@/locales";
import { pageMetadata } from "@/i18n/metadata";

// Title of the profile page (/candidate); sign in / sign up set their own.
export async function generateMetadata({ params }) {
  const { lang } = await params;
  const dict = getDictionary(lang);
  const { meta } = dict.ui.candidate;
  return {
    ...pageMetadata(lang, "/candidate", { description: meta.dashboardDescription }),
    // keep the site's "… | Akira Consulting" template for the sign in / sign up pages below
    title: { default: meta.dashboardTitle, template: dict.meta.titleTemplate },
  };
}

// Candidate area (sign up, profile, resume). Uses the public site's navbar/footer from [lang]/layout.js.
export default function CandidateLayout({ children }) {
  return <ToastProvider>{children}</ToastProvider>;
}
