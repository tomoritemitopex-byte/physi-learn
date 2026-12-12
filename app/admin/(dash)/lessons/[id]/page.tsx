import ElmLessonEditor from "@/components/ElmLessonEditor";

export const dynamic = "force-dynamic";

export default function LessonEditorPage({ params }: { params: { id: string } }) {
  return <ElmLessonEditor id={params.id} />;
}
