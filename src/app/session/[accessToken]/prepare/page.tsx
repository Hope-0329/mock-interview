import { PreparePageClient } from "@/components/prepare-page-client";

interface PageProps {
  params: Promise<{ accessToken: string }>;
}

export default async function PreparePage({ params }: PageProps) {
  const { accessToken } = await params;

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <PreparePageClient accessToken={accessToken} />
    </main>
  );
}
