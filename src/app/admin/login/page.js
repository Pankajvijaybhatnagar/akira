import { redirect } from "next/navigation";

// Admins sign in on the shared page; it sends them back to the admin panel.
export default function AdminLoginRedirect() {
  redirect("/login?next=/admin");
}
