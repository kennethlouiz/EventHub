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
    status: string;
    venue: string;
    location_url: string;
    start_datetime: string;
    end_datetime: string;
    registration_deadline: string;
    max_participants: string;
    is_featured: boolean;
    banner_image: File | null;
}

interface EventFormFieldsProps {
    data: EventFormData;
    setData: (key: keyof EventFormData, value: EventFormData[keyof EventFormData]) => void;
    errors: Partial<Record<keyof EventFormData, string>>;
    categories: string[];
    statuses: string[];
}

function FieldError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }

    return <p className="text-sm text-destructive">{message}</p>;
}

export function EventFormFields({ data, setData, errors, categories, statuses }: EventFormFieldsProps) {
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
                    <Select value={data.category} onValueChange={(value) => setData('category', value)}>
                        <SelectTrigger id="category" className="w-full">
                            <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                            {categories.map((category) => (
                                <SelectItem key={category} value={category} className="capitalize">
                                    {category}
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
