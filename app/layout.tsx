import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { NestMateProvider } from "@/lib/store";
import AuthGate from "@/components/AuthGate";
import SafetyModal from "@/components/ui/SafetyModal";
import ToastBanner from "@/components/ui/ToastBanner";
import UserTour from "@/components/ui/UserTour";

export const metadata = {
  title: "NestMate — Find a flatmate who actually fits",
  description:
    "Find a flatmate who fits your lifestyle. Match on sleep, cleanliness, guests and money before you sign an 11-month lease.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('nestmate_theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}catch(e){}`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;700&family=Instrument+Sans:wght@400;500;600&family=JetBrains+Mono:wght@500&family=Noto+Sans+Devanagari:wght@400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <NestMateProvider>
          <Nav />
          <AuthGate>{children}</AuthGate>
          <Footer />
          <SafetyModal />
          <UserTour />
          <ToastBanner />
        </NestMateProvider>
      </body>
    </html>
  );
}
