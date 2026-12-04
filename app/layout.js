import "./globals.css";
import Nav from "@/components/Nav";
import AuthButton from "@/components/AuthButton";

export const metadata = {
  title: "Simple Billing — Products & POS",
  description: "A simple billing system: manage products and make bills.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar no-print">
          <div className="topbar-inner">
            <div className="brand">
              Simple Billing
              <small>Products &amp; POS</small>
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
