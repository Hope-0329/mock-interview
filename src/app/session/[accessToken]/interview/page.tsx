import { InterviewPageClient } from "@/components/interview-page-client";

interface PageProps {
  params: Promise<{ accessToken: string }>;
}

export default async function InterviewPage({ params }: PageProps) {
  const { accessToken } = await params;

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 py-8">
      <InterviewPageClient accessToken={accessToken} />
    </main>
  );
}
