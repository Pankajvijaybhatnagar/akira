import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ScrollProgress from "@/components/motion/ScrollProgress";
import BackToTop from "@/components/motion/BackToTop";
import Preloader from "@/components/motion/Preloader";

// Public website chrome (not used by the admin panel).
export default function SiteLayout({ children }) {
  return (
    <>
      <Preloader />
      <ScrollProgress />
      <Navbar />
      <main>{children}</main>
      <Footer />
      <BackToTop />
    </>
  );
}
