import { redirect } from "next/navigation";

// Old address: sign-in now lives at /login (shared with the admin panel).
export default async function CandidateLoginRedirect({ params }) {
  const { lang } = await params;
  redirect(`/${lang}/login`);
}
