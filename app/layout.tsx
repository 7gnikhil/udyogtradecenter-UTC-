import "@fontsource-variable/inter";
import "./style.css";
export const metadata = { title: "UTC | Udyog Trade Center" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
