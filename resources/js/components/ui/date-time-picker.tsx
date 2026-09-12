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
import { CalendarIcon } from "lucide-react"
import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

const HOURS_12 = Array.from({ length: 12 }, (_, i) => i + 1).reverse()
const MINUTES_5 = Array.from({ length: 12 }, (_, i) => i * 5)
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

function parseDateTimeLocal(value: string): Date | undefined {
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
    const selected = useMemo(() => parseDateTimeLocal(value), [value])
    const minDateObj = useMemo(() => resolveDateTime(minDateTime), [minDateTime])
    const maxDateObj = useMemo(() => resolveDateTime(maxDateTime), [maxDateTime])

    const { currentHour12, currentMinute, currentPeriod } = useMemo(() => {
        if (!selected) {
            return {
                currentHour12: 12,
                currentMinute: 0,
                currentPeriod: "AM" as Period,
            }
        }
        const h24 = selected.getHours()
        const m = Math.round(selected.getMinutes() / 5) * 5 % 60
        return {
            currentHour12: getHour12(h24),
            currentMinute: m,
            currentPeriod: getPeriod(h24),
        }
    }, [selected])

    const commit = (nextDate: Date) => {
        onChange(toDateTimeLocal(nextDate))
    }

    const isDateDisabled = (date: Date) => {
        if (minDateObj && isBefore(startOfDay(date), startOfDay(minDateObj))) {
            return true
        }
        if (maxDateObj && isAfter(startOfDay(date), startOfDay(maxDateObj))) {
            return true
        }
        return false
    }

    const handleDateSelect = (date: Date | undefined) => {
        if (!date) {
            onChange("")
            return
        }

        let targetH24 = selected ? selected.getHours() : 12
        let targetMinute = selected
            ? (Math.round(selected.getMinutes() / 5) * 5) % 60
            : 0

        if (minDateObj && isSameDay(date, minDateObj)) {
            const minH = minDateObj.getHours()
            const minM = minDateObj.getMinutes()
            if (targetH24 < minH) {
                targetH24 = minH
                targetMinute = Math.max(targetMinute, (Math.ceil(minM / 5) * 5) % 60)
            } else if (targetH24 === minH && targetMinute < minM) {
                targetMinute = (Math.ceil(minM / 5) * 5) % 60
            }
        }

        if (maxDateObj && isSameDay(date, maxDateObj)) {
            const maxH = maxDateObj.getHours()
            const maxM = maxDateObj.getMinutes()
            if (targetH24 > maxH) {
                targetH24 = maxH
                targetMinute = Math.min(targetMinute, Math.floor(maxM / 5) * 5)
            } else if (targetH24 === maxH && targetMinute > maxM) {
                targetMinute = Math.floor(maxM / 5) * 5
            }
        }

        const withTime = setMinutes(setHours(date, targetH24), targetMinute)
        commit(withTime)
    }

    const isPeriodDisabled = (p: Period) => {
        if (!selected) return true

        if (minDateObj && isSameDay(selected, minDateObj)) {
            if (p === "AM" && minDateObj.getHours() >= 12) {
                return true
            }
        }

        if (maxDateObj && isSameDay(selected, maxDateObj)) {
            if (p === "PM" && maxDateObj.getHours() < 12) {
                return true
            }
        }

        return false
    }

    const isHourDisabled = (h12: number) => {
        if (!selected) return true
        const h24 = to24Hour(h12, currentPeriod)

        if (minDateObj && isSameDay(selected, minDateObj)) {
            if (h24 < minDateObj.getHours()) {
                return true
            }
        }

        if (maxDateObj && isSameDay(selected, maxDateObj)) {
            if (h24 > maxDateObj.getHours()) {
                return true
            }
        }

        return false
    }

    const isMinuteDisabled = (m: number) => {
        if (!selected) return true
        const currentH24 = to24Hour(currentHour12, currentPeriod)

        if (minDateObj && isSameDay(selected, minDateObj)) {
            if (currentH24 < minDateObj.getHours()) {
                return true
            }
            if (currentH24 === minDateObj.getHours() && m < minDateObj.getMinutes()) {
                return true
            }
        }

        if (maxDateObj && isSameDay(selected, maxDateObj)) {
            if (currentH24 > maxDateObj.getHours()) {
                return true
            }
            if (currentH24 === maxDateObj.getHours() && m > maxDateObj.getMinutes()) {
                return true
            }
        }

        return false
    }

    const handleTimeChange = (type: "hour" | "minute" | "ampm", val: string) => {
        if (!selected) return
        const newDate = new Date(selected)

        if (type === "hour") {
            const h12 = parseInt(val, 10)
            const isPM = newDate.getHours() >= 12
            newDate.setHours((h12 % 12) + (isPM ? 12 : 0))
        } else if (type === "minute") {
            newDate.setMinutes(parseInt(val, 10))
        } else if (type === "ampm") {
            const currentHours = newDate.getHours()
            if (val === "PM" && currentHours < 12) {
                newDate.setHours(currentHours + 12)
            } else if (val === "AM" && currentHours >= 12) {
                newDate.setHours(currentHours - 12)
            }
        }

        commit(newDate)
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    id={id}
                    type="button"
                    variant="outline"
                    disabled={disabled}
                    className={cn(
                        "w-full justify-start text-left font-normal",
                        !selected && "text-muted-foreground",
                        className,
                    )}
                >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {selected ? (
                        format(selected, "MM/dd/yyyy hh:mm a")
                    ) : (
                        <span>{placeholder}</span>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
                <div className="sm:flex">
                    <Calendar
                        mode="single"
                        selected={selected}
                        onSelect={handleDateSelect}
                        disabled={isDateDisabled}
                        defaultMonth={selected ?? minDateObj ?? new Date()}
                        autoFocus
                    />
                    <div className="flex flex-col sm:flex-row sm:h-[300px] divide-y sm:divide-y-0 sm:divide-x border-t sm:border-t-0 sm:border-l">
                        {/* Hours column */}
                        <div className="w-full sm:w-auto p-2 overflow-y-auto max-h-[200px] sm:max-h-none sm:h-full [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                            <div className="flex sm:flex-col gap-1">
                                {HOURS_12.map((hour) => (
                                    <Button
                                        key={hour}
                                        type="button"
                                        size="icon"
                                        variant={
                                            selected && currentHour12 === hour
                                                ? "default"
                                                : "ghost"
                                        }
                                        className="sm:w-full shrink-0 aspect-square text-xs font-normal"
                                        disabled={!selected || isHourDisabled(hour)}
                                        onClick={() =>
                                            handleTimeChange("hour", hour.toString())
                                        }
                                    >
                                        {hour}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {/* Minutes column */}
                        <div className="w-full sm:w-auto p-2 overflow-y-auto max-h-[200px] sm:max-h-none sm:h-full [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                            <div className="flex sm:flex-col gap-1">
                                {MINUTES_5.map((minute) => (
                                    <Button
                                        key={minute}
                                        type="button"
                                        size="icon"
                                        variant={
                                            selected && currentMinute === minute
                                                ? "default"
                                                : "ghost"
                                        }
                                        className="sm:w-full shrink-0 aspect-square text-xs font-normal"
                                        disabled={!selected || isMinuteDisabled(minute)}
                                        onClick={() =>
                                            handleTimeChange(
                                                "minute",
                                                minute.toString(),
                                            )
                                        }
                                    >
                                        {minute}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {/* AM / PM column */}
                        <div className="w-full sm:w-auto p-2">
                            <div className="flex sm:flex-col gap-1">
                                {PERIODS.map((ampm) => (
                                    <Button
                                        key={ampm}
                                        type="button"
                                        size="icon"
                                        variant={
                                            selected && currentPeriod === ampm
                                                ? "default"
                                                : "ghost"
                                        }
                                        className="sm:w-full shrink-0 aspect-square text-xs font-normal"
                                        disabled={!selected || isPeriodDisabled(ampm)}
                                        onClick={() =>
                                            handleTimeChange("ampm", ampm)
                                        }
                                    >
                                        {ampm}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    )
}
