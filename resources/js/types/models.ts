export type EventStatus = 'draft' | 'published' | 'ongoing' | 'completed' | 'cancelled';

export type EventCategory = 'academic' | 'cultural' | 'sports' | 'seminar' | 'workshop' | 'social';

export type RegistrationStatus = 'registered' | 'waitlisted' | 'cancelled';

export type OrganizationStatus = 'pending' | 'approved' | 'rejected';

export interface EventResource {
    id: number;
    title: string;
    description: string | null;
    banner_image: string | null;
    category: string;
    venue: string | null;
    location_url: string | null;
    start_datetime: string;
    end_datetime: string;
    registration_deadline: string | null;
    max_participants: number | null;
    status: EventStatus;
    is_featured: boolean;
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
    has_attended: boolean;
    student: StudentSummary;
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
