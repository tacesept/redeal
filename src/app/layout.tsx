import { PublicAvailabilityEvents } from "@/components/public-availability";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Leaf, MapPin } from "lucide-react";
import { appName } from "@/lib/config";
import { getViewer } from "@/lib/permissions";
import { SignOut } from "@/components/sign-out";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${appName} · Yangon’s local deals`,
    template: `%s | ${appName}`,
  },
  description:
    "Find discounts from local Yangon shops and pick up your finds in person.",
};
export const runtime = "nodejs";

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const viewer = await getViewer();
  return (
    <html lang="en">
      <body>
        <PublicAvailabilityEvents />
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <header className="site-header">
          <div className="container header-inner">
            <Link prefetch={false} href="/" className="brand">
              <span className="brand-icon">
                <Leaf size={19} aria-hidden />
              </span>
              {appName}
            </Link>
            <nav aria-label="Main navigation" className="main-nav">
              <Link prefetch={false} href="/">
                Marketplace
              </Link>
              {viewer ? (
                <>
                  <Link
                    href={
                      viewer.role === "ADMIN"
                        ? "/admin"
                        : viewer.role === "SELLER"
                          ? "/seller"
                          : "/account"
                    }
                  >
                    {viewer.role === "ADMIN"
                      ? "Admin"
                      : viewer.role === "SELLER"
                        ? "Seller dashboard"
                        : "My account"}
                  </Link>
                  <SignOut />
                </>
              ) : (
                <>
                  <Link href="/register?role=seller" className="sell-nav">
                    Sell on {appName}
                  </Link>
                  <Link href="/login" className="button secondary nav-button">
                    Sign in <ArrowUpRight size={15} aria-hidden />
                  </Link>
                </>
              )}
            </nav>
          </div>
        </header>
        <main id="main-content">{children}</main>
        <footer className="site-footer">
          <div className="container footer-inner">
            <Link prefetch={false} href="/" className="brand">
              <span className="brand-icon">
                <Leaf size={17} aria-hidden />
              </span>
              {appName}
            </Link>
            <span>
              <MapPin size={16} aria-hidden /> Yangon, Myanmar
            </span>
            {viewer ? (
              <Link prefetch={false} href="/">
                Browse deals
              </Link>
            ) : (
              <Link href="/register?role=seller">
                List your shop <ArrowUpRight size={15} aria-hidden />
              </Link>
            )}
          </div>
        </footer>
      </body>
    </html>
  );
}
