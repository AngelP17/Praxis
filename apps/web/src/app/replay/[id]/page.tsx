import { ReplayLoader } from "@/components/praxis/workbench/replay-loader";

export default async function ReplayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReplayLoader id={id} />;
}
