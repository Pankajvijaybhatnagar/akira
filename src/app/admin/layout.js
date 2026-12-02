import AuthProvider from "@/components/admin/AuthProvider";
import { ToastProvider } from "@/components/admin/ui";

export const metadata = {
  title: { default: "Admin", template: "%s · Admin | Akira Consulting" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }) {
  return (
    <AuthProvider>
      <ToastProvider>{children}</ToastProvider>
    </AuthProvider>
  );
}
