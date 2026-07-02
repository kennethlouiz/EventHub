import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

export interface EventFormData {
    title: string;
    description: string;
    category: string;
    competition_kind: string;
    status: string;
    venue: string;
    location_url: string;
    start_datetime: string;
    end_datetime: string;
    registration_deadline: string;
    max_participants: string;
    is_featured: boolean;
    attendance_required: boolean;
    has_fee: boolean;
    fee: string;
    is_sport_event: boolean;
    sport_type: string;
    sport_format: 'individual' | 'team';
    banner_image: File | null;
}

interface EventFormFieldsProps {
    data: EventFormData;
    setData: (key: keyof EventFormData, value: EventFormData[keyof EventFormData]) => void;
    errors: Partial<Record<keyof EventFormData, string>>;
    categories: string[];
    statuses: string[];
    sportTypes: string[];
    competitionKinds: string[];
    competitionKindLabels: Record<string, string>;
}

function FieldError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }

    return <p className="text-sm text-destructive">{message}</p>;
}

export function EventFormFields({ data, setData, errors, categories, statuses, sportTypes, competitionKinds, competitionKindLabels }: EventFormFieldsProps) {
    return (
        <div className="grid gap-6">
            <div className="grid gap-2">
                <Label htmlFor="title">Event Title</Label>
                <Input
                    id="title"
                    value={data.title}
                    onChange={(e) => setData('title', e.target.value)}
                    placeholder="e.g. Tech Innovation Summit 2026"
                />
                <FieldError message={errors.title} />
            </div>

            <div className="grid gap-2 md:grid-cols-2 md:gap-4">
                <div className="grid gap-2">
                    <Label htmlFor="category">Category</Label>
                    <Select
                        value={data.category}
                        onValueChange={(value) => {
                            setData('category', value);
                            if (value !== 'competition') {
                                setData('competition_kind', '');
                            } else if (!data.competition_kind && competitionKinds.length > 0) {
                                setData('competition_kind', competitionKinds[0]);
                            }
                        }}
                    >
                        <SelectTrigger id="category" className="w-full">
                            <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                            {categories.map((category) => (
                                <SelectItem key={category} value={category} className="capitalize">
                                    {category === 'competition' ? 'Competition' : category}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <FieldError message={errors.category} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="status">Status</Label>
                    <Select value={data.status} onValueChange={(value) => setData('status', value)}>
                        <SelectTrigger id="status" className="w-full">
                            <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                            {statuses.map((status) => (
                                <SelectItem key={status} value={status} className="capitalize">
                                    {status}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <FieldError message={errors.status} />
                </div>
            </div>

            {data.category === 'competition' && (
                <div className="grid gap-2">
                    <Label htmlFor="competition_kind">Competition Type</Label>
                    <Select
                        value={data.competition_kind}
                        onValueChange={(value) => setData('competition_kind', value)}
                    >
                        <SelectTrigger id="competition_kind" className="w-full md:max-w-md">
                            <SelectValue placeholder="Select competition type" />
                        </SelectTrigger>
                        <SelectContent>
                            {competitionKinds.map((kind) => (
                                <SelectItem key={kind} value={kind}>
                                    {competitionKindLabels[kind] ?? kind}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <FieldError message={errors.competition_kind} />
                </div>
            )}

            <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                    id="description"
                    value={data.description}
                    onChange={(e) => setData('description', e.target.value)}
                    placeholder="Describe what this event is about..."
                    rows={5}
                />
                <FieldError message={errors.description} />
            </div>

            <div className="grid gap-2 md:grid-cols-2 md:gap-4">
                <div className="grid gap-2">
                    <Label htmlFor="venue">Venue</Label>
                    <Input
                        id="venue"
                        value={data.venue}
                        onChange={(e) => setData('venue', e.target.value)}
                        placeholder="e.g. CSPC Gymnasium"
                    />
                    <FieldError message={errors.venue} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="location_url">Location URL (optional)</Label>
                    <Input
                        id="location_url"
                        value={data.location_url}
                        onChange={(e) => setData('location_url', e.target.value)}
                        placeholder="https://maps.google.com/..."
                    />
                    <FieldError message={errors.location_url} />
                </div>
            </div>

            <div className="grid gap-2 md:grid-cols-3 md:gap-4">
                <div className="grid gap-2">
                    <Label htmlFor="start_datetime">Starts</Label>
                    <Input
                        id="start_datetime"
                        type="datetime-local"
                        value={data.start_datetime}
                        onChange={(e) => setData('start_datetime', e.target.value)}
                    />
                    <FieldError message={errors.start_datetime} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="end_datetime">Ends</Label>
                    <Input
                        id="end_datetime"
                        type="datetime-local"
                        value={data.end_datetime}
                        onChange={(e) => setData('end_datetime', e.target.value)}
                    />
                    <FieldError message={errors.end_datetime} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="registration_deadline">Registration Deadline</Label>
                    <Input
                        id="registration_deadline"
                        type="datetime-local"
                        value={data.registration_deadline}
                        onChange={(e) => setData('registration_deadline', e.target.value)}
                    />
                    <FieldError message={errors.registration_deadline} />
                </div>
            </div>

            <div className="grid gap-2 md:grid-cols-2 md:gap-4">
                <div className="grid gap-2">
                    <Label htmlFor="max_participants">Max Participants (optional)</Label>
                    <Input
                        id="max_participants"
                        type="number"
                        min={1}
                        value={data.max_participants}
                        onChange={(e) => setData('max_participants', e.target.value)}
                        placeholder="Leave blank for unlimited"
                    />
                    <FieldError message={errors.max_participants} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="banner_image">Banner Image (optional)</Label>
                    <Input
                        id="banner_image"
                        type="file"
                        accept="image/*"
                        onChange={(e) => setData('banner_image', e.target.files?.[0] ?? null)}
                    />
                    <FieldError message={errors.banner_image} />
                </div>
            </div>

            <label className="flex items-start gap-3 rounded-lg border border-sidebar-border p-4">
                <Checkbox
                    checked={data.attendance_required}
                    onCheckedChange={(checked) => setData('attendance_required', checked === true)}
                    className="mt-0.5"
                />
                <div className="space-y-1">
                    <span className="text-sm font-medium">Attendance is required</span>
                    <p className="text-xs text-muted-foreground">Enable QR attendance tracking for this event.</p>
                </div>
            </label>

            <div className="space-y-4 rounded-lg border border-sidebar-border p-4">
                <label className="flex items-start gap-3">
                    <Checkbox
                        checked={data.has_fee}
                        onCheckedChange={(checked) => {
                            const enabled = checked === true;
                            setData('has_fee', enabled);
                            if (!enabled) {
                                setData('fee', '');
                            }
                        }}
                        className="mt-0.5"
                    />
                    <div className="space-y-1">
                        <span className="text-sm font-medium">This event has a fee</span>
                        <p className="text-xs text-muted-foreground">Leave off for free events.</p>
                    </div>
                </label>

                {data.has_fee && (
                    <div className="grid gap-2 pl-7">
                        <Label htmlFor="fee">Event Fee</Label>
                        <div className="relative max-w-xs">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₱</span>
                            <Input
                                id="fee"
                                type="number"
                                min={0}
                                step="0.01"
                                value={data.fee}
                                onChange={(e) => setData('fee', e.target.value)}
                                placeholder="0.00"
                                className="pl-8"
                            />
                        </div>
                        <FieldError message={errors.fee} />
                    </div>
                )}
            </div>

            <div className="space-y-4 rounded-lg border border-sidebar-border p-4">
                <label className="flex items-start gap-3">
                    <Checkbox
                        checked={data.is_sport_event}
                        onCheckedChange={(checked) => {
                            const enabled = checked === true;
                            setData('is_sport_event', enabled);
                            if (!enabled) {
                                setData('sport_type', '');
                            } else if (!data.sport_type && sportTypes.length > 0) {
                                setData('sport_type', sportTypes[0]);
                            }
                        }}
                        className="mt-0.5"
                    />
                    <div className="space-y-1">
                        <span className="text-sm font-medium">Sports / competition event</span>
                        <p className="text-xs text-muted-foreground">Shows in Sports &amp; Tournaments for students.</p>
                    </div>
                </label>

                {data.is_sport_event && (
                    <div className="grid gap-4 pl-7 md:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="sport_type">Sport Type</Label>
                            <Select value={data.sport_type} onValueChange={(value) => setData('sport_type', value)}>
                                <SelectTrigger id="sport_type" className="w-full">
                                    <SelectValue placeholder="Select sport type" />
                                </SelectTrigger>
                                <SelectContent>
                                    {sportTypes.map((sportType) => (
                                        <SelectItem key={sportType} value={sportType}>
                                            {sportType}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <FieldError message={errors.sport_type} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="sport_format">Format</Label>
                            <Select
                                value={data.sport_format}
                                onValueChange={(value) => setData('sport_format', value as EventFormData['sport_format'])}
                            >
                                <SelectTrigger id="sport_format" className="w-full">
                                    <SelectValue placeholder="Select format" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="team">Team</SelectItem>
                                    <SelectItem value="individual">Individual</SelectItem>
                                </SelectContent>
                            </Select>
                            <FieldError message={errors.sport_format} />
                        </div>
                    </div>
                )}
            </div>

            <label className="flex items-center gap-3 rounded-lg border border-sidebar-border p-4">
                <Checkbox
                    checked={data.is_featured}
                    onCheckedChange={(checked) => setData('is_featured', checked === true)}
                />
                <span className="text-sm font-medium">Feature this event on the dashboard</span>
            </label>
        </div>
    );
}
