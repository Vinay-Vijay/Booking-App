import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RailBook — Train Ticket Booking",
  description: "Book train tickets instantly. Search trains, choose your class, and travel across India with ease.",
  keywords: "train booking, IRCTC, train tickets, rail booking India",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
