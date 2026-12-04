import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useDepartmentCatalog } from '@/hooks/use-academic-catalog';


export type OrganizationAffiliationType = 'college' | 'institutional';

interface OrganizationAffiliationFieldsProps {
    affiliationType: OrganizationAffiliationType;
    department: string;
    errors?: {
        affiliation_type?: string;
        department?: string;
    };
    departmentCodes?: string[];
    onAffiliationTypeChange: (value: OrganizationAffiliationType) => void;
    onDepartmentChange: (value: string) => void;
}

export function OrganizationAffiliationFields({
    affiliationType,
    department,
    errors,
    departmentCodes,
    onAffiliationTypeChange,
    onDepartmentChange,
}: OrganizationAffiliationFieldsProps) {
    const { getAllDepartments, getDepartmentLabel, getDepartmentCode } = useDepartmentCatalog();
    const departments = departmentCodes !== undefined
        ? departmentCodes.map((code) => ({
              code,
              label: getDepartmentLabel(code),
          }))
        : getAllDepartments(false, department);

    return (
        <div className="grid gap-5">
            <div className="grid gap-2">
                <Label>Affiliation</Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                        type="button"
                        onClick={() => onAffiliationTypeChange('college')}
                        className={`rounded-xl border-2 p-3 text-left text-sm transition-colors ${
                            affiliationType === 'college'
                                ? 'border-primary bg-primary/10'
                                : 'border-border/70 hover:bg-muted/30'
                        }`}
                    >
                        <span className="block font-semibold">College-based</span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                            Affiliated with a CSPC college or campus.
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => onAffiliationTypeChange('institutional')}
                        className={`rounded-xl border-2 p-3 text-left text-sm transition-colors ${
                            affiliationType === 'institutional'
                                ? 'border-primary bg-primary/10'
                                : 'border-border/70 hover:bg-muted/30'
                        }`}
                    >
                        <span className="block font-semibold">Institutional organization</span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                            Campus-wide, not under a college.
                        </span>
                    </button>
                </div>
                <InputError message={errors?.affiliation_type} />
            </div>

            {affiliationType === 'college' && (
                <div className="grid gap-2">
                    <Label htmlFor="department">College / campus</Label>
                    <Select value={getDepartmentCode(department)} onValueChange={onDepartmentChange}>
                        <SelectTrigger id="department" className="w-full">
                            <SelectValue placeholder="Select college or campus" />
                        </SelectTrigger>
                        <SelectContent>
                            {departments.map((dept) => (
                                <SelectItem key={dept.code} value={dept.code}>
                                    {dept.code} — {dept.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <InputError message={errors?.department} />
                </div>
            )}
        </div>
    );
}
