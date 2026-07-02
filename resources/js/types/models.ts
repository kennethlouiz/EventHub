export type EventStatus = 'draft' | 'published' | 'ongoing' | 'completed' | 'cancelled';

export type EventCategory = 'academic' | 'seminar' | 'workshop' | 'competition';

export type CompetitionKind = 'sports' | 'cultural' | 'sports_and_cultural';

export type RegistrationStatus = 'registered' | 'waitlisted' | 'cancelled';

export type SportEventFormat = 'individual' | 'team';

export interface SportEventResource {
    sport_type: string;
    format: SportEventFormat;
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
    is_sport_event?: boolean;
    sport_event?: SportEventResource | null;
    organization?: OrganizationSummary | null;
    organization_name?: string | null;
    registrations_count?: number;
    attendances_count?: number;
    is_registered?: boolean;
    registration_status?: RegistrationStatus | null;
    has_attended?: boolean;
    is_evaluated?: boolean;
    my_status?: 'upcoming' | 'attended' | 'missed';
    can_register?: boolean;
    created_at?: string;
    updated_at?: string;
}

export interface OrganizationSummary {
    id: number;
    name: string;
    organization_name: string | null;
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
