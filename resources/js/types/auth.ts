/** Actual signed-in guard identity; selecting an officer workspace does not change this role. */
export type UserRole = 'admin' | 'organization' | 'student';

export type User = {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    avatar_type?: string | null;
    google_id?: string | null;
    role: UserRole;
    department: string | null;
    email_verified_at: string | null;
    two_factor_enabled?: boolean;
    // Student-specific fields
    student_number?: string | null;
    year_level?: string | null;
    section?: string | null;
    course?: string | null;
    // Organization-specific fields
    acronym?: string | null;
    affiliation_type?: 'college' | 'institutional' | null;
    description?: string | null;
    office_location?: string | null;
    logo?: string | null;
    status?: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown;
};

export type OfficerOrganization = {
    id: number;
    name: string;
    acronym: string | null;
    position: string;
    duties?: string[];
    logo?: string | null;
};

/** Managed organization context for a student officer, separate from auth.user. */
export type OfficerWorkspace = {
    id: number;
    name: string;
    acronym: string | null;
    department: string | null;
    affiliation_type?: 'college' | 'institutional' | null;
    position: string;
    duties: string[];
};

export type Auth = {
    user: User;
    officer_organizations?: OfficerOrganization[];
    workspace?: OfficerWorkspace | null;
    duty_options?: DutyOption[];
    collaborator_duty_options?: DutyOption[];
    tab_duties?: Record<string, string>;
};

export type DutyOption = {
    id: string;
    label: string;
    description: string;
};

export type TwoFactorSetupData = {
    svg: string;
    url: string;
};

export type TwoFactorSecretKey = {
    secretKey: string;
};
