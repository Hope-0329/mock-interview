import { SharedReportPageClient } from "@/components/shared-report-page-client";

interface PageProps {
  params: Promise<{ shareToken: string }>;
}

export default async function ShareReportPage({ params }: PageProps) {
  const { shareToken } = await params;

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-6 py-16">
      <SharedReportPageClient shareToken={shareToken} />
    </main>
  );
}
