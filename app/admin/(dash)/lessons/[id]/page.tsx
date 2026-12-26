import ElmLessonEditor from "@/components/ElmLessonEditor";

export const dynamic = "force-dynamic";

export default async function LessonEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ElmLessonEditor id={id} />;
}
