import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { EventFormCulturalEntry } from '@/lib/event-form-sections';

export function CulturalJudgingFields({
    category,
    prefix,
    update,
    quiz = false,
    errors,
}: {
    category: EventFormCulturalEntry;
    prefix: string;
    update: (patch: Partial<EventFormCulturalEntry>) => void;
    quiz?: boolean;
    errors: Partial<Record<string, string>>;
}) {
    return (
        <div
            className="space-y-4 rounded-lg border bg-card p-4"
            id={prefix}
            tabIndex={-1}
        >
            <div className="space-y-2">
                <Label htmlFor={prefix + '.max_slots'}>
                    Allotted student slots per entry
                </Label>
                <Input
                    id={prefix + '.max_slots'}
                    name={prefix + '.max_slots'}
                    className="max-w-48"
                    type="number"
                    min={1}
                    max={500}
                    value={category.max_slots ?? ''}
                    onChange={(e) => update({ max_slots: e.target.value })}
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor={prefix + '.rules_guidelines'}>
                    Rules and guidelines
                </Label>
                <Textarea
                    id={prefix + '.rules_guidelines'}
                    name={prefix + '.rules_guidelines'}
                    rows={4}
                    maxLength={10000}
                    value={category.rules_guidelines ?? ''}
                    onChange={(e) =>
                        update({ rules_guidelines: e.target.value })
                    }
                />
            </div>
            {quiz ? (
                <p className="text-sm text-muted-foreground">
                    This activity uses the existing quiz-round scoring workflow.
                </p>
            ) : (
                <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold">
                            Judging criteria
                        </h4>
                        <Button
                            variant="outline"
                            size="sm"
                            type="button"
                            onClick={() =>
                                update({
                                    rubrics: [
                                        ...(category.rubrics ?? []),
                                        { name: '', weight: '10' },
                                    ],
                                })
                            }
                        >
                            Add criterion
                        </Button>
                    </div>
                    {(category.rubrics ?? []).map((rubric, index) => (
                        <div className="flex flex-wrap gap-2" key={index}>
                            <Input
                                className="min-w-40 flex-1"
                                name={prefix + '.rubrics.' + index + '.name'}
                                aria-label={'Criterion ' + (index + 1)}
                                maxLength={255}
                                value={rubric.name}
                                onChange={(e) =>
                                    update({
                                        rubrics: category.rubrics?.map(
                                            (v, i) =>
                                                i === index
                                                    ? {
                                                          ...v,
                                                          name: e.target.value,
                                                      }
                                                    : v,
                                        ),
                                    })
                                }
                            />
                            <Input
                                className="w-24"
                                name={prefix + '.rubrics.' + index + '.weight'}
                                aria-label={
                                    'Criterion ' + (index + 1) + ' weight'
                                }
                                type="number"
                                min={1}
                                max={100}
                                value={rubric.weight}
                                onChange={(e) =>
                                    update({
                                        rubrics: category.rubrics?.map(
                                            (v, i) =>
                                                i === index
                                                    ? {
                                                          ...v,
                                                          weight: e.target
                                                              .value,
                                                      }
                                                    : v,
                                        ),
                                    })
                                }
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={(category.rubrics?.length ?? 0) < 2}
                                onClick={() =>
                                    update({
                                        rubrics: category.rubrics?.filter(
                                            (_, i) => i !== index,
                                        ),
                                    })
                                }
                            >
                                Remove
                            </Button>
                        </div>
                    ))}
                </div>
            )}
            {Object.entries(errors)
                .filter(([key]) => key.startsWith(prefix + '.'))
                .map(([key, text]) => (
                    <p
                        role="alert"
                        key={key}
                        className="text-sm text-destructive"
                    >
                        {text}
                    </p>
                ))}
        </div>
    );
}
