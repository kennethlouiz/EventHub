export type UserRole = 'admin' | 'organization' | 'student';

export type User = {
    id: number;
    name: string;
    email: string;
    avatar?: string;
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
    organization_name?: string | null;
    acronym?: string | null;
    description?: string | null;
    officers?: { name: string; role: string }[] | null;
    logo?: string | null;
    status?: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown;
};

export type Auth = {
    user: User;
};

export type TwoFactorSetupData = {
    svg: string;
    url: string;
};

export type TwoFactorSecretKey = {
    secretKey: string;
};
