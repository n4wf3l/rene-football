/** Private questionnaires (/q/:token), see backend QuestionnaireTemplates. */

export interface QOption {
  id: string
  label: string
}

export interface QField {
  id: string
  label: string
  placeholder?: string
}

interface QBase {
  id: string
  label: string
  help?: string
}

export type QQuestion =
  | (QBase & { type: 'multi'; options: QOption[]; max?: number })
  | (QBase & { type: 'single'; options: QOption[] })
  | (QBase & { type: 'matrix'; rows: QOption[]; columns: QOption[] })
  | (QBase & { type: 'fields'; fields: QField[] })
  | (QBase & { type: 'text'; long?: boolean; placeholder?: string })

export interface QSection {
  id: string
  title: string
  questions: QQuestion[]
}

/** string[] (multi), string (single, text), {row: col[]} (matrix), {field: text} (fields). */
export type QAnswer = string | string[] | Record<string, string[]> | Record<string, string>
export type QAnswers = Record<string, QAnswer>

export interface QuestionnaireMeta {
  title: string
  recipient: string
}

export interface QuestionnaireOpen extends QuestionnaireMeta {
  intro: string
  sections: QSection[]
  answers: QAnswers
  submitted_at: string | null
}

export interface AdminQuestionnaire {
  id: number
  template: string
  title: string
  recipient: string
  url: string
  answered: number
  opened_at: string | null
  submitted_at: string | null
  updated_at: string | null
  created_at: string | null
  brief: string | null
  /** Only right after creating it or asking for a new code. */
  code?: string
}

export interface QuestionnaireTemplate {
  key: string
  title: string
  intro: string
  sections: QSection[]
}
