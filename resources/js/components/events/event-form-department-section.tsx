import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { EventFormData } from '@/lib/event-form-sections';

interface DepartmentOption {
    code: string;
    label: string;
}

interface EventFormDepartmentSectionProps {
    data: EventFormData;
    setData: (key: keyof EventFormData, value: EventFormData[keyof EventFormData]) => void;
    errors: Partial<Record<keyof EventFormData, string>>;
    departments: DepartmentOption[];
}

function FieldError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }

    return <p className="text-sm text-destructive">{message}</p>;
}

export function EventFormDepartmentSection({ data, setData, errors, departments }: EventFormDepartmentSectionProps) {
    const toggleDepartment = (code: string, checked: boolean) => {
        const next = checked
            ? [...data.allowed_departments, code]
            : data.allowed_departments.filter((department) => department !== code);

        setData('allowed_departments', Array.from(new Set(next)));
    };

    return (
        <div className="space-y-4 rounded-lg border border-sidebar-border p-4">
            <label className="flex items-start gap-3">
                <Checkbox
                    checked={data.restrict_departments}
                    onCheckedChange={(checked) => {
                        const enabled = checked === true;
                        setData('restrict_departments', enabled);
                        if (!enabled) {
                            setData('allowed_departments', []);
                        }
                    }}
                    className="mt-0.5"
                />
                <div className="space-y-1">
                    <span className="text-sm font-medium">Restrict registration by department</span>
                    <p className="text-xs text-muted-foreground">
                        Leave off to allow students from all departments. When enabled, only selected departments can register.
                    </p>
                </div>
            </label>

            {data.restrict_departments && (
                <div className="space-y-3 pl-7">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Allowed departments
                    </Label>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {departments.map((department) => (
                            <label key={department.code} className="flex items-start gap-3 rounded-md border border-sidebar-border/60 p-3">
                                <Checkbox
                                    checked={data.allowed_departments.includes(department.code)}
                                    onCheckedChange={(checked) => toggleDepartment(department.code, checked === true)}
                                    className="mt-0.5"
                                />
                                <div className="space-y-0.5">
                                    <span className="text-sm font-medium">{department.code}</span>
                                    <p className="text-xs text-muted-foreground">{department.label}</p>
                                </div>
                            </label>
                        ))}
                    </div>
                    <FieldError message={errors.allowed_departments} />
                </div>
            )}
        </div>
    );
}
