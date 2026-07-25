import { InterviewPageClient } from "@/components/interview-page-client";

interface PageProps {
  params: Promise<{ accessToken: string }>;
}

export default async function InterviewPage({ params }: PageProps) {
  const { accessToken } = await params;

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <InterviewPageClient accessToken={accessToken} />
    </main>
  );
}
