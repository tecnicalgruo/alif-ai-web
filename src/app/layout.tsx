import type { Metadata } from "next";
import WorkspaceShell from "@/components/workspace-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "ALIF AI — Personal AI Agent",
  description: "A multi-model autonomous AI web agent",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <WorkspaceShell>{children}</WorkspaceShell>
      </body>
    </html>
  );
}
