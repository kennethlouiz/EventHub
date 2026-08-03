import { format, isValid, parse, setHours, setMinutes } from "date-fns"
import { CalendarIcon, Clock } from "lucide-react"
import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"))
const MINUTES = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, "0"))

function parseDateTimeLocal(value: string): Date | undefined {
    if (!value) {
        return undefined
    }

    const parsed = parse(value, "yyyy-MM-dd'T'HH:mm", new Date())

    return isValid(parsed) ? parsed : undefined
}

function toDateTimeLocal(date: Date): string {
    return format(date, "yyyy-MM-dd'T'HH:mm")
}

interface DateTimePickerProps {
    id?: string
    value: string
    onChange: (value: string) => void
    placeholder?: string
    disabled?: boolean
    className?: string
}

export function DateTimePicker({
    id,
    value,
    onChange,
    placeholder = "Pick date and time",
    disabled = false,
    className,
}: DateTimePickerProps) {
    const [open, setOpen] = useState(false)
    const selected = useMemo(() => parseDateTimeLocal(value), [value])

    const hour = selected ? format(selected, "HH") : "09"
    const minute = selected ? format(selected, "mm") : "00"

    const commit = (nextDate: Date) => {
        onChange(toDateTimeLocal(nextDate))
    }

    const handleDateSelect = (date: Date | undefined) => {
        if (!date) {
            onChange("")
            return
        }

        const withTime = setMinutes(setHours(date, Number(hour)), Number(minute))
        commit(withTime)
    }

    const handleHourChange = (nextHour: string) => {
        const base = selected ?? new Date()
        commit(setMinutes(setHours(base, Number(nextHour)), Number(minute)))
    }

    const handleMinuteChange = (nextMinute: string) => {
        const base = selected ?? new Date()
        commit(setMinutes(setHours(base, Number(hour)), Number(nextMinute)))
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    id={id}
                    type="button"
                    variant="outline"
                    disabled={disabled}
                    data-empty={!selected}
                    className={cn(
                        "w-full justify-start text-left font-normal data-[empty=true]:text-muted-foreground",
                        className,
                    )}
                >
                    <CalendarIcon className="size-4 opacity-70" />
                    {selected ? format(selected, "MMM d, yyyy h:mm a") : placeholder}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                    mode="single"
                    selected={selected}
                    onSelect={handleDateSelect}
                    autoFocus
                />
                <div className="flex items-center gap-2 border-t border-border p-3">
                    <Clock className="size-4 text-muted-foreground" />
                    <Select value={hour} onValueChange={handleHourChange}>
                        <SelectTrigger className="w-[4.5rem]" aria-label="Hour">
                            <SelectValue placeholder="HH" />
                        </SelectTrigger>
                        <SelectContent>
                            {HOURS.map((option) => (
                                <SelectItem key={option} value={option}>
                                    {option}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <span className="text-muted-foreground">:</span>
                    <Select value={minute} onValueChange={handleMinuteChange}>
                        <SelectTrigger className="w-[4.5rem]" aria-label="Minute">
                            <SelectValue placeholder="MM" />
                        </SelectTrigger>
                        <SelectContent>
                            {MINUTES.map((option) => (
                                <SelectItem key={option} value={option}>
                                    {option}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </PopoverContent>
        </Popover>
    )
}
