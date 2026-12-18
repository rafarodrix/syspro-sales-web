import { Visao360Page, type Visao360SearchParams } from "@/components/visao-360-page";

export default function DashboardPage({ searchParams }: { searchParams: Visao360SearchParams }) {
  return <Visao360Page searchParams={searchParams} />;
}
