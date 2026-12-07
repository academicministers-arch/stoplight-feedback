import type { QuestionType } from "@/lib/db/schema";

export type QConfig = {
  options?: { value: string; label: string }[];
  min?: number; max?: number; minLabel?: string; maxLabel?: string;
  /** Five labels for a star rating, lowest to highest. */
  scaleLabels?: string[];
  /** Start a new page of the form at this question. */
  newPage?: boolean;
  /** Heading shown at the top of the page that starts at this question. */
  section?: string;
};
export type QDef = {
  key: string; type: QuestionType; label: string; description?: string | null;
  required: boolean; category?: string | null; isOverall: boolean; config: QConfig;
};
export type AnswerValue = string | number | string[];

export const QUESTION_TYPES: { value: QuestionType; label: string }[] = [
  { value: "star_rating", label: "Five-star rating" },
  { value: "numeric_rating", label: "Numeric rating" },
  { value: "single_choice", label: "Single choice" },
  { value: "multiple_choice", label: "Multiple choice" },
  { value: "yes_no", label: "Yes / No" },
  { value: "short_text", label: "Short text" },
  { value: "long_text", label: "Long text" },
  { value: "date", label: "Date" },
];
export const isRating = (t: QuestionType) => t === "star_rating" || t === "numeric_rating";
export const DEFAULT_STAR_LABELS = ["Very poor", "Poor", "Fair", "Good", "Excellent"];

/** Topics used to group feedback in analytics. */
export const TOPICS = ["Training & workshops", "Resources & materials", "Content & clarity", "Facilitators & staff", "Communication", "Venue & logistics", "Website & online", "Impact & results", "Cost & value", "Other"] as const;
