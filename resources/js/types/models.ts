export type EventStatus = 'draft' | 'published' | 'ongoing' | 'completed' | 'cancelled';

export type EventCategory = 'academic' | 'seminar' | 'workshop' | 'competition';

export type CompetitionKind = 'sports' | 'cultural' | 'sports_and_cultural';

export type RegistrationStatus = 'registered' | 'waitlisted' | 'cancelled';

export type SportEventFormat = 'individual' | 'team';

export type BracketFormat = 'none' | 'single_elimination' | 'round_robin';

export type SportMatchStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface SportTeamResource {
    id: number;
    name: string;
    department: string | null;
    seed: number | null;
    members_count?: number | null;
    member_ids?: number[];
}

export interface SportMatchResource {
    id: number;
    round: number;
    scheduled_at: string | null;
    venue: string | null;
    status: SportMatchStatus | string;
    home_score: number | null;
    away_score: number | null;
    home_team_id: number | null;
    away_team_id: number | null;
    home_team?: SportTeamResource | null;
    away_team?: SportTeamResource | null;
    winner_team_id?: number | null;
}

export interface SportStandingRow {
    team_id: number;
    team_name: string;
    played: number;
    wins: number;
    losses: number;
    draws: number;
    points_for: number;
    points_against: number;
    point_diff: number;
    points: number;
}

export type RegistrationQuestionType = 'text' | 'multiple_choice';

export interface RegistrationQuestionResource {
    id: number;
    question_text: string;
    type: RegistrationQuestionType;
    options: string[];
    is_required: boolean;
    order: number;
}

export interface RegistrationAnswerResource {
    question_id: number;
    question_text: string;
    type: RegistrationQuestionType;
    answer_text: string;
}

export interface SportEventResource {
    id?: number;
    event_id?: number;
    sport_type: string;
    format: SportEventFormat;
    sport_venue?: string | null;
    schedule?: string | null;
    officials?: string | null;
    bracket_format?: BracketFormat | string | null;
    teams_count?: number;
    matches_count?: number;
}

export interface CulturalEventResource {
    id?: number;
    event_id?: number;
    cultural_type: string;
    venue?: string | null;
    schedule?: string | null;
}

export type OrganizationStatus = 'pending' | 'approved' | 'rejected';

export interface EventResource {
    id: number;
    title: string;
    description: string | null;
    banner_image: string | null;
    category: EventCategory | string;
    competition_kind?: CompetitionKind | null;
    category_label?: string;
    venue: string | null;
    location_url: string | null;
    start_datetime: string;
    end_datetime: string;
    registration_deadline: string | null;
    registration_closed?: boolean;
    max_participants: number | null;
    status: EventStatus;
    is_featured: boolean;
    attendance_required?: boolean;
    fee?: number | null;
    allowed_departments?: string[];
    allowed_department_labels?: string[];
    is_open_to_all_departments?: boolean;
    can_register?: boolean;
    registration_blocked_reason?: string | null;
    is_sport_event?: boolean;
    sport_event?: SportEventResource | null;
    sport_events?: SportEventResource[];
    cultural_event?: CulturalEventResource | null;
    cultural_events?: CulturalEventResource[];
    registration_questions?: RegistrationQuestionResource[];
    has_registration_questions?: boolean;
    organization?: OrganizationSummary | null;
    registrations_count?: number;
    attendances_count?: number;
    is_registered?: boolean;
    registration_status?: RegistrationStatus | null;
    has_attended?: boolean;
    is_evaluated?: boolean;
    my_status?: 'upcoming' | 'attended' | 'missed';
    attendance_sessions?: AttendanceSessionResource[];
    open_attendance_session?: AttendanceSessionResource | null;
    teams_count?: number;
    matches_count?: number;
    completed_matches_count?: number;
    created_at?: string;
    updated_at?: string;
}

export type AttendanceSessionStatus = 'scheduled' | 'open' | 'closed';

export interface AttendanceSessionResource {
    id: number;
    event_id: number;
    name: string;
    status: AttendanceSessionStatus;
    opened_at: string | null;
    closed_at: string | null;
    sort_order: number;
    attendances_count?: number;
    has_checked_in?: boolean;
    created_at?: string;
    updated_at?: string;
}

export interface OrganizationSummary {
    id: number;
    name: string;
    acronym: string | null;
    department: string | null;
    logo: string | null;
}

export interface OrganizationResource extends OrganizationSummary {
    email: string;
    description: string | null;
    status: OrganizationStatus;
    events_count?: number;
    created_at?: string;
}

export interface StudentSummary {
    id: number;
    name: string;
    email: string;
    avatar: string | null;
    department: string | null;
    student_number: string | null;
    course?: string | null;
    year_level?: string | null;
    section?: string | null;
}

export interface ParticipantResource {
    id: number;
    status: RegistrationStatus;
    registered_at: string | null;
    fee_paid_at: string | null;
    is_fee_paid: boolean;
    has_attended: boolean;
    student: StudentSummary;
    answers?: RegistrationAnswerResource[];
}

export interface ReceiptResource {
    id: number;
    receipt_number: string;
    fee: number | null;
    paid_at: string | null;
    registered_at: string | null;
    event: EventResource;
}

export interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export interface PaginationMeta {
    current_page: number;
    from: number | null;
    last_page: number;
    per_page: number;
    to: number | null;
    total: number;
    links: PaginationLink[];
}

export interface PaginatedResponse<T> {
    data: T[];
    links: {
        first: string | null;
        last: string | null;
        prev: string | null;
        next: string | null;
    };
    meta: PaginationMeta;
}

export interface ResourceObject<T> {
    data: T;
}
