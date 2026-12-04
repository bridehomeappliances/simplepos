import "./globals.css";
import Nav from "@/components/Nav";
import AuthButton from "@/components/AuthButton";

export const metadata = {
  title: "Bride Home Appliances — Products & POS",
  description: "Bride Home Appliances billing system: manage products and make bills.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar no-print">
          <div className="topbar-inner">
            <div className="brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="Bride Home Appliances" className="brand-logo" />
              <span className="brand-text">
                Bride Home Appliances
                <small>Products &amp; POS</small>
              </span>
            </div>
            <Nav />
            <AuthButton />
          </div>
        </header>
        <main className="page">{children}</main>
      </body>
    </html>
  );
}
