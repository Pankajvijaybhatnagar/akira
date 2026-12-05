import { ToastProvider } from "@/components/admin/ui";

// Candidate area (sign up, profile, resume). Uses the public site's navbar/footer from (site)/layout.js.
export default function CandidateLayout({ children }) {
  return <ToastProvider>{children}</ToastProvider>;
}
