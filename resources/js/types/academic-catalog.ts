export interface College {
    id: number;
    code: string;
    name: string;
    aliases: string[];
    is_active: boolean;
}

export interface AcademicProgram extends College {
    year_levels: string[];
    sections: string[];
    colleges: { id: number; is_active: boolean }[];
}

export interface AcademicCatalog {
    colleges: College[];
    programs: AcademicProgram[];
}
