import "@fontsource-variable/inter";
import "./style.css";
export const metadata = {
  title: "Udyog Trade Center (UTC) | A B2B Directory",
  description:
    "Find Indian suppliers and request quotes. List your business and manage enquiries, orders, invoices and staff in a private workspace.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
