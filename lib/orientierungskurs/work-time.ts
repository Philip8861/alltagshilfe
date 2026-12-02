export const COURSE_WORK_TIME_OPTIONS = ["yes", "no", "unknown"] as const;
export type CourseWorkTime = (typeof COURSE_WORK_TIME_OPTIONS)[number];

export const COURSE_WORK_TIME_LABEL: Record<CourseWorkTime, string> = {
  yes: "Ja",
  no: "Nein",
  unknown: "Noch unbekannt",
};

export const COURSE_WORK_TIME_FIELD = "Teilnahme zählt als Arbeitszeit";
