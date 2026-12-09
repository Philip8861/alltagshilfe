import type { Metadata } from "next";
import { InfoAppointmentForm } from "@/components/orientierungskurs/InfoAppointmentForm";
import { CoursePage } from "@/components/orientierungskurs/ui";
import { earliestInfoAppointmentDate } from "@/lib/orientierungskurs/info-slots";
import { COURSE_TITLE } from "@/lib/orientierungskurs/title";

export const metadata: Metadata = { title: "Kostenloses Infogespräch · " + COURSE_TITLE };
export const dynamic = "force-dynamic";

export default function CourseInfoAppointmentPage() {
  return (
    <CoursePage title="Kostenloses Infogespräch buchen"
      description={`In einem zehnminütigen Rückruf beantworten wir Ihre Fragen zum Kurs „${COURSE_TITLE}“.`}>
      <InfoAppointmentForm earliestDate={earliestInfoAppointmentDate()} />
    </CoursePage>
  );
}
