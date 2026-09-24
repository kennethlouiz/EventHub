"use client"

import {
    format,
    isAfter,
    isBefore,
    isSameDay,
    isValid,
    parse,
    setHours,
    setMinutes,
    startOfDay,
} from "date-fns"
import { CalendarIcon, Check, ChevronDown, ChevronUp, Clock } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

const PERIODS = ["AM", "PM"] as const
type Period = (typeof PERIODS)[number]

function to24Hour(hour12: number, period: Period): number {
    if (period === "AM") {
        return hour12 === 12 ? 0 : hour12
    }
    return hour12 === 12 ? 12 : hour12 + 12
}

function getHour12(hour24: number): number {
    return hour24 % 12 === 0 ? 12 : hour24 % 12
}

function getPeriod(hour24: number): Period {
    return hour24 >= 12 ? "PM" : "AM"
}

function parseDateTimeLocal(value?: string | null): Date | undefined {
    if (!value) {
        return undefined
    }

    let parsed = parse(value, "yyyy-MM-dd'T'HH:mm", new Date())
    if (isValid(parsed)) {
        return parsed
    }

    parsed = parse(value, "yyyy-MM-dd'T'HH:mm:ss", new Date())
    if (isValid(parsed)) {
        return parsed
    }

    parsed = parse(value, "yyyy-MM-dd HH:mm:ss", new Date())
    if (isValid(parsed)) {
        return parsed
    }

    const fallback = new Date(value)
    return isValid(fallback) ? fallback : undefined
}

export function resolveDateTime(value?: Date | string | null): Date | undefined {
    if (!value) {
        return undefined
    }
    if (value instanceof Date) {
        return isValid(value) ? value : undefined
    }
    return parseDateTimeLocal(value)
}

function toDateTimeLocal(date: Date): string {
    return format(date, "yyyy-MM-dd'T'HH:mm")
}

export interface DateTimePickerProps {
    id?: string
    value: string
    onChange: (value: string) => void
    placeholder?: string
    disabled?: boolean
    className?: string
    minDateTime?: Date | string
    maxDateTime?: Date | string
}

export function DateTimePicker({
    id,
    value,
    onChange,
    placeholder = "MM/DD/YYYY hh:mm aa",
    disabled = false,
    className,
    minDateTime,
    maxDateTime,
}: DateTimePickerProps) {
    const [open, setOpen] = useState(false)

    const committedDate = useMemo(() => resolveDateTime(value), [value])
    const minDateObj = useMemo(() => resolveDateTime(minDateTime), [minDateTime])
    const maxDateObj = useMemo(() => resolveDateTime(maxDateTime), [maxDateTime])

    // Draft / staged state while popover is open
    const [stagedDate, setStagedDate] = useState<Date>(() => {
        return committedDate ?? (minDateObj && isAfter(minDateObj, new Date()) ? minDateObj : new Date())
    })
    const [stagedHour12, setStagedHour12] = useState<number>(12)
    const [stagedMinute, setStagedMinute] = useState<number>(0)
    const [stagedPeriod, setStagedPeriod] = useState<Period>("AM")

    const [hourText, setHourText] = useState("12")
    const [minuteText, setMinuteText] = useState("00")

    // Synchronize staged state whenever popover opens or committedDate changes
    const syncStagedFromDate = useCallback((baseDate: Date) => {
        const h24 = baseDate.getHours()
        const h12 = getHour12(h24)
        const min = baseDate.getMinutes()
        const period = getPeriod(h24)

        setStagedDate(baseDate)
        setStagedHour12(h12)
        setStagedMinute(min)
        setStagedPeriod(period)
        setHourText(h12.toString().padStart(2, "0"))
        setMinuteText(min.toString().padStart(2, "0"))
    }, [])

    const handleOpenChange = (nextOpen: boolean) => {
        if (nextOpen) {
            const initial = committedDate ?? (minDateObj && isAfter(minDateObj, new Date()) ? minDateObj : new Date())
            syncStagedFromDate(initial)
            setOpen(true)
        } else {
            setOpen(false)
        }
    }

    // Keep committed date synced if value changes externally while closed
    useEffect(() => {
        if (!open && committedDate) {
            syncStagedFromDate(committedDate)
        }
    }, [committedDate, open, syncStagedFromDate])

    // Date disabling check for the calendar
    const isDateDisabled = (date: Date) => {
        if (minDateObj && isBefore(startOfDay(date), startOfDay(minDateObj))) {
            return true
        }
        if (maxDateObj && isAfter(startOfDay(date), startOfDay(maxDateObj))) {
            return true
        }
        return false
    }

    // When clicking a day on the calendar
    const handleDateSelect = (date: Date | undefined) => {
        if (!date) return
        const h24 = to24Hour(stagedHour12, stagedPeriod)
        const updated = setMinutes(setHours(date, h24), stagedMinute)
        setStagedDate(updated)
    }

    // Updating time components
    const updateTime = useCallback((h12: number, min: number, period: Period) => {
        const clampedH12 = Math.min(12, Math.max(1, h12))
        const clampedMin = Math.min(59, Math.max(0, min))

        setStagedHour12(clampedH12)
        setStagedMinute(clampedMin)
        setStagedPeriod(period)
        setHourText(clampedH12.toString().padStart(2, "0"))
        setMinuteText(clampedMin.toString().padStart(2, "0"))

        setStagedDate((prev) => {
            const h24 = to24Hour(clampedH12, period)
            return setMinutes(setHours(prev, h24), clampedMin)
        })
    }, [])

    const stepHour = (delta: number) => {
        let next = stagedHour12 + delta
        if (next > 12) next = 1
        if (next < 1) next = 12
        updateTime(next, stagedMinute, stagedPeriod)
    }

    const stepMinute = (delta: number) => {
        let next = stagedMinute + delta
        if (next > 59) next = 0
        if (next < 0) next = 59
        updateTime(stagedHour12, next, stagedPeriod)
    }

    const handleHourChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value.replace(/\D/g, "").slice(0, 2)
        setHourText(raw)
        if (raw) {
            const num = parseInt(raw, 10)
            if (num >= 1 && num <= 12) {
                setStagedHour12(num)
                setStagedDate((prev) => {
                    const h24 = to24Hour(num, stagedPeriod)
                    return setHours(prev, h24)
                })
            }
        }
    }

    const handleHourBlur = () => {
        const num = parseInt(hourText, 10)
        const valid = !isNaN(num) && num >= 1 && num <= 12 ? num : stagedHour12
        updateTime(valid, stagedMinute, stagedPeriod)
    }

    const handleMinuteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value.replace(/\D/g, "").slice(0, 2)
        setMinuteText(raw)
        if (raw) {
            const num = parseInt(raw, 10)
            if (num >= 0 && num <= 59) {
                setStagedMinute(num)
                setStagedDate((prev) => setMinutes(prev, num))
            }
        }
    }

    const handleMinuteBlur = () => {
        const num = parseInt(minuteText, 10)
        const valid = !isNaN(num) && num >= 0 && num <= 59 ? num : stagedMinute
        updateTime(stagedHour12, valid, stagedPeriod)
    }

    const handleSetNow = () => {
        const now = new Date()
        const target = minDateObj && isBefore(now, minDateObj) ? minDateObj : now
        syncStagedFromDate(target)
    }

    // Validation
    const validationError = useMemo(() => {
        if (!stagedDate) return null
        if (minDateObj && isBefore(stagedDate, minDateObj)) {
            return `Must be on or after ${format(minDateObj, "MMM d, yyyy h:mm a")}`
        }
        if (maxDateObj && isAfter(stagedDate, maxDateObj)) {
            return `Must be on or before ${format(maxDateObj, "MMM d, yyyy h:mm a")}`
        }
        return null
    }, [stagedDate, minDateObj, maxDateObj])

    const isStagedValid = validationError === null

    // Set / Apply action
    const handleSet = () => {
        if (!isStagedValid) return
        onChange(toDateTimeLocal(stagedDate))
        setOpen(false)
    }

    const handleCancel = () => {
        setOpen(false)
    }

    const handleClear = () => {
        onChange("")
        setOpen(false)
    }

    return (
        <Popover open={open} onOpenChange={handleOpenChange}>
            <PopoverTrigger asChild>
                <Button
                    id={id}
                    type="button"
                    variant="outline"
                    disabled={disabled}
                    className={cn(
                        "w-full justify-start text-left font-normal",
                        !committedDate && "text-muted-foreground",
                        className,
                    )}
                >
                    <CalendarIcon className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                    {committedDate ? (
                        format(committedDate, "MM/dd/yyyy hh:mm a")
                    ) : (
                        <span>{placeholder}</span>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent
                className="w-[calc(100vw-1.5rem)] max-w-[340px] sm:max-w-none sm:w-auto p-0 shadow-2xl border rounded-xl overflow-hidden"
                align="center"
                collisionPadding={12}
            >
                <div className="flex flex-col sm:flex-row">
                    {/* Calendar Section */}
                    <div className="p-1 sm:p-2 flex justify-center">
                        <Calendar
                            mode="single"
                            selected={stagedDate}
                            onSelect={handleDateSelect}
                            disabled={isDateDisabled}
                            defaultMonth={stagedDate}
                            autoFocus
                        />
                    </div>

                    {/* Time Picker Section */}
                    <div className="flex flex-col justify-between border-t sm:border-t-0 sm:border-l bg-muted/15 p-3 sm:w-[220px]">
                        <div>
                            <div className="flex items-center justify-between pb-2 mb-2 border-b">
                                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                    <Clock className="size-3.5 text-primary" />
                                    <span>Select Time</span>
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleSetNow}
                                    className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                                >
                                    Now
                                </Button>
                            </div>

                            {/* Digital Clock Controls */}
                            <div className="flex items-center justify-center gap-1.5 py-1">
                                {/* Hour Stepper */}
                                <div className="flex flex-col items-center">
                                    <button
                                        type="button"
                                        onClick={() => stepHour(1)}
                                        aria-label="Increase hour"
                                        className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                        <ChevronUp className="size-4" />
                                    </button>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        pattern="[0-9]*"
                                        value={hourText}
                                        onChange={handleHourChange}
                                        onBlur={handleHourBlur}
                                        aria-label="Hour"
                                        className="w-12 h-10 text-center font-mono text-xl font-bold rounded-lg border bg-background text-foreground shadow-xs focus:ring-2 focus:ring-primary focus:outline-hidden"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => stepHour(-1)}
                                        aria-label="Decrease hour"
                                        className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                        <ChevronDown className="size-4" />
                                    </button>
                                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">Hr</span>
                                </div>

                                <span className="text-2xl font-bold font-mono text-muted-foreground pb-4">:</span>

                                {/* Minute Stepper - Any minute 00-59 */}
                                <div className="flex flex-col items-center">
                                    <button
                                        type="button"
                                        onClick={() => stepMinute(1)}
                                        aria-label="Increase minute"
                                        className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                        <ChevronUp className="size-4" />
                                    </button>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        pattern="[0-9]*"
                                        value={minuteText}
                                        onChange={handleMinuteChange}
                                        onBlur={handleMinuteBlur}
                                        aria-label="Minute"
                                        className="w-12 h-10 text-center font-mono text-xl font-bold rounded-lg border bg-background text-foreground shadow-xs focus:ring-2 focus:ring-primary focus:outline-hidden"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => stepMinute(-1)}
                                        aria-label="Decrease minute"
                                        className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                        <ChevronDown className="size-4" />
                                    </button>
                                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">Min</span>
                                </div>

                                {/* AM / PM Switcher */}
                                <div className="flex flex-col gap-1 pb-4 ml-1">
                                    {PERIODS.map((period) => (
                                        <button
                                            key={period}
                                            type="button"
                                            onClick={() => updateTime(stagedHour12, stagedMinute, period)}
                                            className={cn(
                                                "px-2.5 py-1 text-xs font-semibold rounded-md border transition-all",
                                                stagedPeriod === period
                                                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                                                    : "bg-muted/30 text-muted-foreground hover:text-foreground hover:bg-muted border-transparent"
                                            )}
                                        >
                                            {period}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Quick Minute Jumps */}
                            <div className="mt-2 pt-2 border-t">
                                <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5 text-center">
                                    Quick Minutes
                                </div>
                                <div className="grid grid-cols-4 gap-1">
                                    {[0, 15, 30, 45].map((m) => (
                                        <button
                                            key={m}
                                            type="button"
                                            onClick={() => updateTime(stagedHour12, m, stagedPeriod)}
                                            className={cn(
                                                "py-1 text-xs font-mono font-medium rounded border transition-colors text-center",
                                                stagedMinute === m
                                                    ? "border-primary bg-primary/10 text-primary font-bold"
                                                    : "border-border/60 hover:bg-muted text-muted-foreground hover:text-foreground"
                                            )}
                                        >
                                            :{m.toString().padStart(2, "0")}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Validation Warning */}
                        {validationError && (
                            <div className="mt-2 text-[11px] text-destructive bg-destructive/10 p-1.5 rounded text-center leading-snug">
                                {validationError}
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer with Preview and Set / Cancel / Clear */}
                <div className="flex flex-col sm:flex-row items-center justify-between border-t bg-muted/25 px-3 py-2.5 gap-2">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate w-full sm:w-auto">
                        <CalendarIcon className="size-3.5 text-primary shrink-0" />
                        <span className="font-medium text-foreground truncate">
                            {format(stagedDate, "MMM d, yyyy • h:mm a")}
                        </span>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 w-full sm:w-auto">
                        {value ? (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={handleClear}
                                className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive mr-auto sm:mr-0"
                            >
                                Clear
                            </Button>
                        ) : null}
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleCancel}
                            className="h-8 px-3 text-xs"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            onClick={handleSet}
                            disabled={!isStagedValid}
                            className="h-8 px-4 text-xs font-semibold shadow-xs"
                        >
                            <Check className="size-3.5 mr-1" />
                            Set
                        </Button>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    )
}
