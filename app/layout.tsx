import type { Metadata } from "next";
import "./globals.css";
import { AppStateProvider } from "@/components/shared/AppStateProvider";
import { AppChrome } from "@/components/shared/AppChrome";

export const metadata: Metadata = {
  title: "Boundary Battle Predictor",
  description: "Ball-by-ball cricket prediction app with admin scoring and live leaderboards."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppStateProvider>
          <AppChrome />
          <main className="safe-shell mx-auto flex w-full max-w-6xl flex-col pb-8 pt-4 sm:pt-6">
            {children}
          </main>
        </AppStateProvider>
      </body>
    </html>
  );
}
