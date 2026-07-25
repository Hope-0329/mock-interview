import { PreparePageClient } from "@/components/prepare-page-client";

interface PageProps {
  params: Promise<{ accessToken: string }>;
}

export default async function PreparePage({ params }: PageProps) {
  const { accessToken } = await params;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 py-16">
      <PreparePageClient accessToken={accessToken} />
    </main>
  );
}
