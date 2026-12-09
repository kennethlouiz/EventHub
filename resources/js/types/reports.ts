/** Normalized report filters from ReportFilterRequest; null means no restriction for that field. */
export interface ReportFilters {
    event_id: number | null;
    category: string | null;
    status: string | null;
    date_from: string | null;
    date_to: string | null;
    registration_status: string | null;
    department: string | null;
    search: string | null;
    sort: string;
    direction: 'asc' | 'desc';
    page: number;
}

export interface ReportBreakdown {
    label: string;
    total: number;
}

/**
 * Dashboard metrics from OrganizationReportService.
 *
 * Some totals sum per-event counts rather than deduplicating across all events.
 * Rates use eligible populations; average_rating is null when no ratings exist.
 * See docs/business-rules.md for denominator, weighting and rounding semantics.
 */
export interface ReportSummary {
    managed_events: number;
    total_registrations: number;
    confirmed_registrations: number;
    eligible_registrations: number;
    distinct_attendees: number;
    attendance_rate: number;
    evaluation_responses: number;
    evaluation_response_rate: number;
    average_rating: number | null;
}

export interface RegistrationReport {
    total: number;
    confirmed: number;
    waitlisted: number;
    cancelled: number;
    fee_paid: number;
    attended: number;
    status_distribution: (ReportBreakdown & { status: string })[];
    departments: ReportBreakdown[];
}

export interface AttendanceReport {
    distinct_attendees: number;
    no_shows: number;
    by_event: {
        event_id: number;
        event: string;
        eligible: number;
        attended: number;
        no_shows: number;
        attendance_rate: number;
    }[];
    trend: { date: string; attended: number }[];
}

export interface EvaluationQuestionReport {
    question_id: number;
    event_id: number;
    event: string;
    question: string;
    average: number;
    responses: number;
    distribution: Record<string, number>;
}

export interface EvaluationReport {
    eligible: number;
    responses: number;
    response_rate: number;
    average_rating: number | null;
    rating_questions: EvaluationQuestionReport[];
    highest_rated: EvaluationQuestionReport | null;
    lowest_rated: EvaluationQuestionReport | null;
    comments: {
        event_id: number;
        event: string;
        question: string;
        comment: string;
        submitted_at: string | null;
    }[];
}

export interface EventPerformanceRow {
    id: number;
    title: string;
    category: string;
    competition_kind: string | null;
    start_datetime: string | null;
    end_datetime: string | null;
    schedule_mode?: 'continuous' | 'specific_days';
    schedule_days?: { date: string; start_time: string; end_time: string }[];
    status: string;
    registrations: number;
    confirmed: number;
    eligible: number;
    attended: number;
    attendance_rate: number;
    evaluation_responses: number;
    evaluation_response_rate: number;
    average_rating: number | null;
}

export interface EventPerformancePage {
    data: EventPerformanceRow[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
}

export interface DashboardReportProps {
    eventOptions: { id: number; title: string }[];
    filterOptions: {
        categories: { value: string; label: string }[];
        statuses: string[];
        registration_statuses: string[];
        departments: string[];
        sorts: string[];
    };
    filters: ReportFilters;
    summary: ReportSummary;
    registration: RegistrationReport;
    attendance: AttendanceReport;
    evaluation: EvaluationReport;
    eventPerformance: EventPerformancePage;
}

export interface EventReportEvent {
    id: number;
    title: string;
    description: string | null;
    category: string;
    competition_kind: string | null;
    status: string;
    venue: string | null;
    organization: string | null;
    start_datetime: string | null;
    end_datetime: string | null;
    schedule_mode?: 'continuous' | 'specific_days';
    schedule_days?: { date: string; start_time: string; end_time: string }[];
}

export interface SportReport {
    id: number;
    sport_type: string;
    format: string;
    bracket_format: string | null;
    teams_count: number;
    participants_count: number;
    matches_count: number;
    completed_matches_count: number;
    remaining_matches_count: number;
    champion: { id: number; name: string; department: string | null } | null;
    teams: {
        id: number;
        name: string;
        department: string | null;
        seed: number | null;
        qualification_status: string | null;
        roster: {
            id: number;
            name: string;
            department: string | null;
            course: string | null;
            year_level: string | null;
        }[];
    }[];
    standings: {
        rank: number;
        team_id: number;
        team_name: string;
        played: number;
        wins: number;
        draws: number;
        losses: number;
        points: number;
    }[];
    matches: {
        id: number;
        round: string | number | null;
        phase: string | null;
        scheduled_at: string | null;
        venue: string | null;
        status: string;
        home_team: { id: number; name: string } | null;
        away_team: { id: number; name: string } | null;
        home_score: number | null;
        away_score: number | null;
        score_details?: Record<string, unknown> | null;
        result_type: string | null;
        winner_team_id: number | null;
    }[];
}

export interface EventReportSummary {
    confirmed: number;
    eligible: number;
    attended: number;
    attendance_rate: number;
    evaluation_responses: number;
    evaluation_response_rate: number;
    average_rating: number | null;
}

export interface EventReportProps {
    event: EventReportEvent;
    summary: EventReportSummary;
    registration: RegistrationReport;
    attendance: AttendanceReport;
    demographics: {
        departments: ReportBreakdown[];
        courses: ReportBreakdown[];
        year_levels: ReportBreakdown[];
    };
    evaluation: EvaluationReport;
    sports: SportReport[];
    overall_department_standings?: import('./models').OverallDepartmentStandings | null;
    cultural: CulturalReport;
}

export interface CulturalEntryReport {
    id: number;
    department: string;
    department_label: string;
    contestant_name: string;
    entry_number: number | null;
    materials_submitted: boolean;
    deductions: number;
    deduction_details?: Record<string, unknown> | null;
    final_score: number | null;
    rank: number | null;
    notes: string | null;
    participation_status: 'pending' | 'participated' | 'did_not_participate';
    result_label: string;
    points: number;
    students: {
        id: number;
        name: string;
        student_number: string;
        department: string;
    }[];
    scores: {
        id: number;
        judge_name: string;
        criteria_scores: Record<string, number>;
        subtotal: number;
        deductions: number;
        total_score: number;
        remarks: string | null;
    }[];
}

export interface CulturalDisciplineReport {
    id: number;
    cultural_type: string;
    cultural_type_label: string;
    venue: string | null;
    schedule: string | null;
    entries_count: number;
    has_scored_results: boolean;
    is_finalized: boolean;
    entries: CulturalEntryReport[];
}

export interface CulturalReport {
    scored_results_available: boolean;
    message: string;
    disciplines: CulturalDisciplineReport[];
}

