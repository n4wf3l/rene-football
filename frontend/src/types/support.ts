/** Paid support ("accompagnement") for young players and their families. */

export type SupportPeriod = 'month' | 'season' | 'year' | 'once'

/** A formula as shown on /accompagnement (active plans only). */
export interface PublicSupportPlan {
  slug: string
  name: string
  tagline: string | null
  description: string | null
  price_amount: number | null
  price_period: SupportPeriod
  price_on_request: boolean
  features: string[]
  is_highlighted: boolean
}

/** A formula in the admin editor. */
export interface AdminSupportPlan extends PublicSupportPlan {
  id: number
  is_active: boolean
  /** Requests received for this formula. */
  applications: number
}

export type SupportSubmitter = 'self' | 'guardian'
export type GuardianRelation = 'parent' | 'tutor' | 'other'
export type SupportApplicationStatus = 'new' | 'reviewing' | 'accepted' | 'declined'

/** The public sign-up form. */
export interface SupportForm {
  plan: string
  submitter_type: SupportSubmitter
  guardian_relation: GuardianRelation | ''
  player_first_name: string
  player_last_name: string
  date_of_birth: string
  nationality: string
  club: string
  position: string
  video_url: string
  message: string
  contact_name: string
  email: string
  phone: string
  consent: boolean
  guardian_consent: boolean
  terms: boolean
}

/** A request in the admin inbox. */
export interface SupportApplication {
  id: number
  plan_slug: string | null
  plan_name: string | null
  submitter_type: SupportSubmitter
  guardian_relation: GuardianRelation | null
  player_first_name: string
  player_last_name: string
  date_of_birth: string | null
  age: number | null
  nationality: string | null
  club: string | null
  position: string | null
  video_url: string | null
  message: string | null
  contact_name: string
  email: string
  phone: string | null
  locale: string | null
  status: SupportApplicationStatus
  admin_note: string | null
  consent_at: string | null
  terms_accepted_at: string | null
  created_at: string | null
}
