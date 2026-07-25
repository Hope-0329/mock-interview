import { ReportView } from "@/components/report-view";

interface PageProps {
  params: Promise<{ accessToken: string }>;
  searchParams: Promise<{ generate?: string }>;
}

export default async function SessionReportPage({
  params,
  searchParams,
}: PageProps) {
  const { accessToken } = await params;
  const { generate } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-6 py-16">
      <ReportView
        accessToken={accessToken}
        autoGenerate={generate === "1"}
      />
    </main>
  );
}
