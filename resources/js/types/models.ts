import type { PlacementPoints } from '@/lib/placement-points';
import type { ReceiptTemplate } from '@/lib/receipt-template';
import type { SwissSettings } from '@/lib/swiss';
export type EventStatus =
    | 'draft'
    | 'published'
    | 'ongoing'
    | 'completed'
    | 'cancelled';

export type EventCategory = 'academic' | 'seminar' | 'workshop' | 'competition';

export type CompetitionKind =
    | 'sports'
    | 'cultural'
    | 'sports_and_cultural'
    | 'custom';

export type CompetitionRuleset = 'cspc_intramurals_2025';

export type OverallScoringMode = 'placement' | 'medals';

export type RegistrationStatus = 'registered' | 'waitlisted' | 'cancelled';

export type SportEventFormat = 'individual' | 'team';

export type BracketFormat =
    | 'none'
    | 'single_elimination'
    | 'double_elimination'
    | 'round_robin';

export type PlayoffFormat =
    | 'none'
    | 'single_elimination'
    | 'double_elimination';

export type SportMatchPhase =
    | 'main'
    | 'round_robin'
    | 'winners_bracket'
    | 'losers_bracket'
    | 'grand_final'
    | 'grand_final_reset';

export type SportMatchResultType = 'normal' | 'forfeit' | 'bye';

export type SportMatchStatus =
    | 'scheduled'
    | 'in_progress'
    | 'completed'
    | 'cancelled';

export interface LastActor {
    name: string | null;
    acted_at: string | null;
}

export interface CompetitionTeam {
    id: number;
    event_id?: number;
    name: string;
    code?: string | null;
    color?: string | null;
    department?: string | null;
    logo_path?: string | null;
}

export interface SportTeamResource {
    id: number;
    competition_team_id?: number | null;
    competition_team?: {
        id: number;
        name: string;
        code?: string | null;
        color?: string | null;
        department?: string | null;
        logo_url?: string | null;
    } | null;
    name: string;
    logo_url?: string | null;
    own_logo_url?: string | null;
    department: string | null;
    seed: number | null;
    qualification_status: QualificationStatus;
    members_count?: number | null;
    member_ids?: number[];
    member_names?: string[];
    custom_member_names?: string[];
    players?: Array<{
        membership_id?: number;
        id: number | null;
        name: string;
        avatar?: string | null;
        student_number?: string | null;
        is_account: boolean;
        is_tbd?: boolean;
        lineup_role?: string | null;
    }>;
    is_my_team?: boolean;
    last_actor?: LastActor;
}

export interface DirectScoreRules {
    unit: string;
    target: number | null;
    allow_draw: boolean;
    series: boolean;
}

export interface SportMatchResource {
    id: number;
    round: number;
    phase: SportMatchPhase | string;
    scheduled_at: string | null;
    venue: string | null;
    status: SportMatchStatus | string;
    display_status?: string;
    home_score: number | null;
    away_score: number | null;
    score_details?: Record<string, any> | null;
    score_display?: string | null;
    scoring_profile?: string | null;
    direct_score_rules?: DirectScoreRules | null;
    result_revision?: string;
    sport_type?: string | null;
    division?: string | null;
    result_type: SportMatchResultType | string;
    awarded_winner_team_id: number | null;
    bracket_key: string | null;
    winner_to_match_id: number | null;
    winner_to_slot: 'home' | 'away' | null;
    loser_to_match_id: number | null;
    loser_to_slot: 'home' | 'away' | null;
    loser_slot_vacated?: boolean;
    home_team_id: number | null;
    away_team_id: number | null;
    home_team?: SportTeamResource | null;
    away_team?: SportTeamResource | null;
    winner_team_id?: number | null;
    last_actor?: LastActor;
}

export interface SportStandingRow {
    rank: number;
    team_id: number;
    team_name: string;
    department: string | null;
    played: number;
    wins: number;
    losses: number;
    draws: number;
    points_for: number;
    points_against: number;
    point_diff: number;
    points: number;
    board_wins?: number;
    board_draws?: number;
    board_losses?: number;
    logo_url?: string | null;
    qualification_status?: QualificationStatus;
    seed?: number | null;
    tie_group?: string | null;
    is_tied?: boolean;
    provisional_status?: 'qualified' | 'eliminated' | 'tied';
}

export interface DepartmentSportBreakdown {
    sport_event_id: number;
    sport_type: string;
    team_name: string;
    rank: number | null;
    played: number;
    wins: number;
    points: number;
}

export interface DepartmentStandingRow {
    rank: number;
    department_code: string;
    team_name: string;
    logo_url?: string | null;
    played: number;
    wins: number;
    losses: number;
    draws: number;
    points_for: number;
    points_against: number;
    point_diff: number;
    match_points: number;
    placement_points: number;
    total_points: number;
    recent_points_change: number;
    gold_medals: number;
    silver_medals: number;
    bronze_medals: number;
    trend: 'up' | 'down' | 'same';
    gradient?: string;
    border_color?: string;
    bg_color?: string;
    text_color?: string;
    accent_color?: string;
    sports_breakdown?: DepartmentSportBreakdown[];
}

export interface OverallDepartmentStandings {
    event_id?: number | null;
    event_title?: string | null;
    is_intramurals?: boolean;
    overall_scoring_mode?: OverallScoringMode | null;
    is_partial?: boolean;
    last_updated: string;
    total_sports: number;
    departments: DepartmentStandingRow[];
}

export interface TournamentQualificationPreview {
    standings: SportStandingRow[];
    provisional_qualified_ids: number[];
    unresolved_tie_groups: Array<{
        tie_group: string;
        team_ids: number[];
    }>;
    blockers: string[];
    can_finalize: boolean;
}

export type RegistrationQuestionType =
    | 'text'
    | 'multiple_choice'
    | 'dropdown'
    | 'checkbox';

export interface FormSectionResource {
    id: number;
    title: string;
    description: string | null;
    order: number;
}

export interface RegistrationQuestionResource {
    id: number;
    section_id?: number | null;
    question_text: string;
    type: RegistrationQuestionType;
    options: string[];
    allows_other?: boolean;
    is_required: boolean;
    order: number;
}

export interface RegistrationAnswerResource {
    question_id: number;
    question_text: string;
    type: RegistrationQuestionType;
    answer_text: string;
}

export type EvaluationQuestionType = 'rating' | 'text' | 'multiple_choice';

export interface EvaluationQuestionResource {
    id: number;
    section_id?: number | null;
    question_text: string;
    type: EvaluationQuestionType;
    options: string[];
    is_required: boolean;
    order: number;
}

export interface EvaluationFormResource {
    id: number;
    event_id: number;
    title: string;
    description: string | null;
    is_active: boolean;
    allows_evaluation_without_attendance: boolean;
    questions?: EvaluationQuestionResource[];
    sections?: FormSectionResource[];
    responses_count?: number;
    last_actor?: LastActor;
}

export interface SportEventResource {
    placement_points?: PlacementPoints | null;
    default_placement_points?: PlacementPoints;
    effective_placement_points?: PlacementPoints;
    is_swiss?: boolean;
    rules_guidelines?: string | null;
    swiss?: SwissSettings | null;
    workspace_url?: string | null;
    id?: number;
    event_id?: number;
    sport_type: string;
    format: SportEventFormat;
    sport_venue?: string | null;
    schedule?: string | null;
    officials?: string | null;
    bracket_format?: BracketFormat | string | null;
    has_third_place_match?: boolean;
    allow_draws: boolean;
    win_points: number;
    draw_points: number;
    loss_points: number;
    tie_breakers: TournamentTieBreaker[];
    playoff_format: PlayoffFormat;
    playoff_qualifiers: number | null;
    schedule_start_time: string | null;
    schedule_end_time: string | null;
    match_duration_minutes: number;
    minimum_rest_minutes: number;
    schedule_venues: string[];
    qualification_finalized_at: string | null;
    champion_team_id: number | null;
    champion?: SportTeamResource | null;
    teams_count?: number;
    matches_count?: number;
}

export type TournamentTieBreaker =
    | 'head_to_head'
    | 'point_diff'
    | 'points_for'
    | 'wins'
    | 'organizer_decision';

export type QualificationStatus =
    | 'pending'
    | 'qualified'
    | 'eliminated'
    | 'disqualified';

export interface CulturalCriterion {
    name: string;
    weight: number;
}

export interface CulturalScore {
    id: number;
    judge_name: string;
    criteria_scores: Record<string, number>;
    subtotal: number;
    deductions: number;
    total_score: number;
    remarks?: string | null;
}

export interface CulturalEntry {
    id: number;
    participation_status: 'pending' | 'participated' | 'did_not_participate';
    result_label?: string;
    competition_team_id?: number | null;
    competition_team_name?: string | null;
    competition_team_code?: string | null;
    competition_team_color?: string | null;
    department: string;
    department_label?: string;
    contestant_name: string;
    entry_number?: number | null;
    materials_submitted: boolean;
    deductions: number;
    deduction_details?: Record<string, unknown> | null;
    quiz_scores?: {
        rounds: Record<string, number>;
        points: Record<string, number>;
        tiebreak_points: number;
        total: number;
    } | null;
    final_score?: number | null;
    rank?: number | null;
    points?: number | null;
    notes?: string | null;
    student_ids?: number[];
    students?: Array<{
        id: number;
        name: string;
        department?: string | null;
        student_number?: string | null;
    }>;
    scores?: CulturalScore[];
}

export interface CulturalEventResource {
    placement_points?: PlacementPoints | null;
    default_placement_points?: PlacementPoints;
    effective_placement_points?: PlacementPoints;
    competition_format?: 'judged' | 'swiss';
    swiss?: SwissSettings | null;
    workspace_url?: string;
    id?: number;
    event_id?: number;
    cultural_type: string;
    venue?: string | null;
    schedule?: string | null;
    max_slots?: number | null;
    rules_guidelines?: string | null;
    rubrics?: CulturalCriterion[] | null;
    category?: string | null;
    participants?: {
        student?: number;
        student_coach?: number;
        faculty_coach?: number;
    } | null;
    info?: CulturalContestInfoItem[];
    points_table?: CulturalPointsRow[];
    is_finalized?: boolean;
    entries?: CulturalEntry[];
}

export interface CulturalContestInfoItem {
    label: string;
    value: string;
}

export interface CulturalPointsRow {
    label: string;
    points: number;
}

export interface CulturalDepartmentStanding {
    department_code: string;
    team_name: string;
    accent_color: string | null;
    points: number;
    gold_medals: number;
    silver_medals: number;
    bronze_medals: number;
    contests_entered: number;
    rank: number;
}

export interface CulturalStandings {
    event_id: number;
    overall_scoring_mode?: OverallScoringMode | null;
    contests_total: number;
    contests_finalized: number;
    is_partial: boolean;
    departments: CulturalDepartmentStanding[];
}

export type OrganizationStatus = 'pending' | 'approved' | 'rejected';

export interface EventEligibilityDepartment {
    code: string;
    label: string;
    programs: { code: string; name: string }[];
}

export interface EventResource {
    id: number;
    share_url: string;
    public_results_url?: string;
    organization_id?: number | null;
    is_organizer_event?: boolean;
    title: string;
    description: string | null;
    banner_image: string | null;
    cover_image?: string | null;
    category: EventCategory | string;
    competition_kind?: CompetitionKind | null;
    competition_ruleset?: CompetitionRuleset | null;
    overall_scoring_mode?: OverallScoringMode | null;
    category_label?: string;
    venue: string | null;
    location_url: string | null;
    start_datetime: string;
    end_datetime: string;
    games_start_date?: string | null;
    effective_games_start_date?: string | null;
    schedule_mode?: 'continuous' | 'specific_days';
    schedule_days?: Array<{
        date: string;
        start_time: string;
        end_time: string;
    }>;
    is_schedule_active?: boolean;
    next_schedule_start?: string | null;
    registration_deadline: string | null;
    registration_closed?: boolean;
    accepts_registrations?: boolean;
    max_participants: number | null;
    status: EventStatus;
    verification_status?: 'not_submitted' | 'pending' | 'for_revision' | 'verified' | 'rejected';
    has_proposal?: boolean;
    verification_remarks?: string | null;
    is_featured: boolean;
    attendance_required?: boolean;
    archived_at?: string | null;
    is_archived?: boolean;
    fee?: number | null;
    fee_exempted_departments?: string[];
    fee_exempted_department_labels?: string[];
    fee_exempted_programs?: string[];
    fee_exempted_program_labels?: string[];
    is_fee_exempt?: boolean;
    effective_fee?: number | null;
    allowed_departments?: string[];
    allowed_department_labels?: string[];
    eligibility_departments?: EventEligibilityDepartment[];
    allowed_programs?: string[];
    allowed_program_labels?: string[];
    is_open_to_all_departments?: boolean;
    can_register?: boolean;
    registration_blocked_reason?: string | null;
    is_sport_event?: boolean;
    sport_event?: SportEventResource | null;
    sport_events?: SportEventResource[];
    cultural_event?: CulturalEventResource | null;
    cultural_events?: CulturalEventResource[];
    registration_questions?: RegistrationQuestionResource[];
    registration_sections?: FormSectionResource[];
    has_registration_questions?: boolean;
    organization?: OrganizationSummary | null;
    collaborators?: OrganizationSummary[];
    collaborator_duties?: Record<number, string[]>;
    event_access?: {
        duties: string[];
        effective_duties: string[];
        is_owner: boolean;
        can_manage_collaborators: boolean;
    };
    registrations_count?: number;
    attendances_count?: number;
    is_registered?: boolean;
    registration_status?: RegistrationStatus | null;
    browse_group?: 'department' | 'institutional' | 'other';
    has_attended?: boolean;
    is_evaluated?: boolean;
    has_certificate?: boolean;
    has_pending_evaluation?: boolean;
    my_status?: 'upcoming' | 'attended' | 'missed';
    attendance_sessions?: AttendanceSessionResource[];
    open_attendance_session?: AttendanceSessionResource | null;
    announcements?: AnnouncementResource[];
    certificate_template?: string | null;
    certificate_name_offset_y?: number;
    certificate_name_offset_x?: number;
    certificate_name_font_size?: number;
    certificate_name_font_family?: string;
    certificate_body_font_family?: string;
    certificate_size?: string | null;
    teams_count?: number;
    matches_count?: number;
    completed_matches_count?: number;
    created_at?: string;
    updated_at?: string;
    last_actor?: LastActor;
}

export type AttendanceSessionStatus = 'scheduled' | 'open' | 'closed';

export interface AttendanceSessionResource {
    id: number;
    event_id: number;
    name: string;
    status: AttendanceSessionStatus;
    session_date?: string | null;
    display_name?: string;
    schedule_label?: string | null;
    start_time?: string | null;
    end_time?: string | null;
    timeframe_label?: string | null;
    scheduled_start_at?: string | null;
    has_started?: boolean;
    is_available?: boolean;
    opening_blocked_reason?: string | null;
    opened_at: string | null;
    closed_at: string | null;
    sort_order: number;
    is_system?: boolean;
    attendances_count?: number;
    has_checked_in?: boolean;
    attendance_status?: 'checked_in' | 'late' | null;
    created_at?: string;
    updated_at?: string;
    last_actor?: LastActor;
}

export interface AnnouncementResource {
    id: number;
    event_id: number;
    title: string;
    body: string;
    created_at?: string;
    updated_at?: string;
}

export interface StudentNotification {
    id: string;
    read_at: string | null;
    type:
        | 'event_announcement'
        | 'attendance_opened'
        | 'attendance_closed'
        | 'event_started'
        | 'event_rescheduled'
        | 'registration_status'
        | 'evaluation_opened'
        | 'certificate_issued'
        | 'officer_assigned'
        | 'officer_updated'
        | 'payment_updated'
        | 'event_cancelled';
    registration_status?: 'registered' | 'waitlisted' | 'cancelled';
    event_id?: number;
    event_title: string;
    organization_name?: string | null;
    title: string;
    body: string;
    event_url: string;
    created_at: string;
}

export interface StudentNotifications {
    unread_count: number;
    data: StudentNotification[];
}

export interface OrganizationSummary {
    id: number;
    name: string;
    acronym: string | null;
    department: string | null;
    affiliation_type?: 'college' | 'institutional' | null;
    affiliation_label?: string | null;
    office_location?: string | null;
    logo: string | null;
}

export interface OrganizationOfficerStudent {
    id: number;
    name: string;
    email: string;
    avatar?: string | null;
    student_number?: string | null;
    department?: string | null;
}

export interface OrganizationOfficerResource {
    id: number;
    position: string;
    duties?: string[];
    student: OrganizationOfficerStudent;
}

export interface OrganizationResource extends OrganizationSummary {
    email: string;
    description: string | null;
    status: OrganizationStatus;
    events_count?: number;
    created_at?: string;
    is_suspended?: boolean;
    suspended_at?: string | null;
    officers?: OrganizationOfficerResource[];
}

export interface OrganizationPendingUpdateRequest {
    id: number;
    organization_id: number;
    organization: {
        id: number;
        name: string;
        acronym: string | null;
        email: string;
        logo: string | null;
        affiliation_type?: string | null;
        department?: string | null;
        affiliation_label?: string | null;
    };
    requested_name: string;
    requested_acronym: string | null;
    requested_affiliation_type: 'college' | 'institutional';
    requested_department: string | null;
    requested_affiliation_label: string;
    old_name: string | null;
    old_acronym: string | null;
    old_affiliation_type: string | null;
    old_department: string | null;
    old_affiliation_label: string;
    status: 'pending' | 'approved' | 'rejected' | 'cancelled';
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
    course_code?: string | null;
    course_name?: string | null;
    course_search?: string | null;
    year_level?: string | null;
    section?: string | null;
}

export interface ParticipantResource {
    id: number;
    status: RegistrationStatus;
    registered_at: string | null;
    fee_paid_at: string | null;
    payment_status?: 'paid' | 'waived' | 'unpaid' | string;
    payment_remarks?: string | null;
    is_fee_paid: boolean;
    is_fee_waived?: boolean;
    has_receipt?: boolean;
    last_actor?: LastActor;
    has_attended: boolean;
    last_activity_at?: string | null;
    attendance?: {
        checked_in_at: string | null;
        status?: 'checked_in' | 'late' | string;
        status_label?: string | null;
        method: string | null;
        session_name: string | null;
    } | null;
    student: StudentSummary;
    answers?: RegistrationAnswerResource[];
}

export type ReceiptLayout = 'default' | 'custom' | 'goods';
export type ReceiptMode = 'default' | 'custom';

export interface ReceiptResource {
    id: number;
    receipt_number: string;
    layout: ReceiptLayout;
    layout_version?: number | null;
    fee: number | null;
    paid_at: string | null;
    registered_at: string | null;
    payer?: {
        name: string;
        student_number: string | null;
        department: string | null;
    } | null;
    template?: ReceiptTemplate | null;
    event: EventResource;
}

export interface CertificateResource {
    id: number;
    certificate_code: string;
    issued_at: string | null;
    event_id: number;
    event_title: string | null;
    organization: string | null;
    category: string | null;
    category_label: string | null;
    student_name: string | null;
    template_url: string | null;
    name_offset_y: number;
    name_offset_x: number;
    name_font_size: number;
    certificate_name_font_family: string;
    certificate_body_font_family: string;
    certificate_size?: string | null;
}

export interface EventEvaluationAnswerResource {
    question_id: number;
    question_text: string | null;
    type: string | null;
    answer_text: string | null;
    answer_rating: number | null;
}

export interface EventEvaluationSummary {
    id: number;
    event_id: number | null;
    title: string | null;
    submitted_at: string | null;
    average_rating: number | null;
    answers: EventEvaluationAnswerResource[];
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
