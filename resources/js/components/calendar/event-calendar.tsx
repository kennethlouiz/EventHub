import { Link } from '@inertiajs/react';
import {
    addMonths,
    eachDayOfInterval,
    endOfMonth,
    endOfWeek,
    format,
    isSameDay,
    isSameMonth,
    isToday,
    parseISO,
    startOfMonth,
    startOfWeek,
    subMonths,
} from 'date-fns';
import {
    Calendar as CalendarIcon,
    CalendarDays,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    Eye,
    List,
    MapPin,
    RotateCcw,
    Search,
    Sparkles,
    Users,
    X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatEventDateRange, formatEventTimeRange } from '@/lib/event-datetime';
import type { EventResource } from '@/types';

interface EventCalendarProps {
    events: EventResource[];
    role: 'student' | 'organization' | 'admin';
    currentOrganizationId?: number;
    currentOrganizationName?: string;
}

interface CategoryStyle {
    label: string;
    bg: string;
    text: string;
    border: string;
    dot: string;
}

/**
 * Resolve rich category styles based on category, competition_kind, and labels.
 */
function getEventCategoryStyle(event: EventResource): CategoryStyle {
    const rawCat = (event.category || '').toLowerCase();
    const compKind = (event.competition_kind || '').toLowerCase();
    const title = (event.title || '').toLowerCase();

    // Sports detection
    if (compKind === 'sports' || rawCat === 'sports' || title.includes('sports') || title.includes('athletic')) {
        return {
            label: event.category_label || 'Sports',
            bg: 'bg-emerald-500/15 dark:bg-emerald-950/60',
            text: 'text-emerald-700 dark:text-emerald-300',
            border: 'border-emerald-300/80 dark:border-emerald-700/60',
            dot: 'bg-emerald-500',
        };
    }

    // Cultural detection
    if (compKind === 'cultural' || rawCat === 'cultural' || title.includes('cultural') || title.includes('arts')) {
        return {
            label: event.category_label || 'Cultural',
            bg: 'bg-purple-500/15 dark:bg-purple-950/60',
            text: 'text-purple-700 dark:text-purple-300',
            border: 'border-purple-300/80 dark:border-purple-700/60',
            dot: 'bg-purple-500',
        };
    }

    // Sports and Cultural combination
    if (compKind === 'sports_and_cultural') {
        return {
            label: event.category_label || 'Sports & Cultural',
            bg: 'bg-teal-500/15 dark:bg-teal-950/60',
            text: 'text-teal-700 dark:text-teal-300',
            border: 'border-teal-300/80 dark:border-teal-700/60',
            dot: 'bg-teal-500',
        };
    }

    // Academic detection
    if (rawCat === 'academic') {
        return {
            label: event.category_label || 'Academic',
            bg: 'bg-blue-500/15 dark:bg-blue-950/60',
            text: 'text-blue-700 dark:text-blue-300',
            border: 'border-blue-300/80 dark:border-blue-700/60',
            dot: 'bg-blue-500',
        };
    }

    // Seminar detection
    if (rawCat === 'seminar') {
        return {
            label: event.category_label || 'Seminar',
            bg: 'bg-indigo-500/15 dark:bg-indigo-950/60',
            text: 'text-indigo-700 dark:text-indigo-300',
            border: 'border-indigo-300/80 dark:border-indigo-700/60',
            dot: 'bg-indigo-500',
        };
    }

    // Workshop detection
    if (rawCat === 'workshop') {
        return {
            label: event.category_label || 'Workshop',
            bg: 'bg-amber-500/15 dark:bg-amber-950/60',
            text: 'text-amber-800 dark:text-amber-300',
            border: 'border-amber-300/80 dark:border-amber-700/60',
            dot: 'bg-amber-500',
        };
    }

    // Generic competition
    if (rawCat === 'competition') {
        return {
            label: event.category_label || 'Competition',
            bg: 'bg-orange-500/15 dark:bg-orange-950/60',
            text: 'text-orange-800 dark:text-orange-300',
            border: 'border-orange-300/80 dark:border-orange-700/60',
            dot: 'bg-orange-500',
        };
    }

    // Default CSPC primary style
    return {
        label: event.category_label || event.category || 'Event',
        bg: 'bg-blue-500/15 dark:bg-blue-950/60',
        text: 'text-blue-700 dark:text-blue-300',
        border: 'border-blue-300/80 dark:border-blue-700/60',
        dot: 'bg-blue-500',
    };
}

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
    draft: { label: 'Draft', className: 'bg-muted text-muted-foreground' },
    published: { label: 'Upcoming', className: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800' },
    ongoing: { label: 'Ongoing Now', className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 animate-pulse' },
    completed: { label: 'Completed', className: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700' },
    cancelled: { label: 'Cancelled', className: 'bg-destructive/15 text-destructive border-destructive/30' },
};

export default function EventCalendar({
    events,
    role,
    currentOrganizationId,
    currentOrganizationName,
}: EventCalendarProps) {
    const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
    const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
    const [selectedEvent, setSelectedEvent] = useState<EventResource | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [selectedStatus, setSelectedStatus] = useState<string>('all');
    const [onlySpecialFilter, setOnlySpecialFilter] = useState<boolean>(false);
    const [viewMode, setViewMode] = useState<'month' | 'agenda'>('month');

    // Extract all unique categories and category labels for filter dropdown
    const categories = useMemo(() => {
        const set = new Set<string>();
        events.forEach((ev) => {
            const style = getEventCategoryStyle(ev);
            if (style.label) set.add(style.label);
        });
        return Array.from(set).sort();
    }, [events]);

    // Filter events according to search, category, status, and role filter
    const filteredEvents = useMemo(() => {
        return events.filter((event) => {
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matchTitle = event.title?.toLowerCase().includes(q);
                const matchOrg = event.organization?.name?.toLowerCase().includes(q);
                const matchVenue = event.venue?.toLowerCase().includes(q);
                if (!matchTitle && !matchOrg && !matchVenue) return false;
            }

            if (selectedCategory !== 'all') {
                const style = getEventCategoryStyle(event);
                const catLower = selectedCategory.toLowerCase();
                const matchCat = (event.category || '').toLowerCase() === catLower;
                const matchKind = (event.competition_kind || '').toLowerCase() === catLower;
                const matchLabel = style.label.toLowerCase() === catLower;
                if (!matchCat && !matchKind && !matchLabel) {
                    return false;
                }
            }

            if (selectedStatus !== 'all' && event.status !== selectedStatus) {
                return false;
            }

            if (onlySpecialFilter) {
                if (role === 'student' && !event.is_registered) {
                    return false;
                }
                if (role === 'organization' && !event.is_organizer_event) {
                    return false;
                }
            }

            return true;
        });
    }, [events, searchQuery, selectedCategory, selectedStatus, onlySpecialFilter, role]);

    // Calendar grid calculations
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const calendarStart = startOfWeek(monthStart);
    const calendarEnd = endOfWeek(monthEnd);

    const days = useMemo(() => {
        return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
    }, [calendarStart, calendarEnd]);

    // Helper to get events occurring on a specific day
    const getEventsForDay = (day: Date) => {
        return filteredEvents.filter((event) => {
            if (!event.start_datetime) return false;
            try {
                const start = parseISO(event.start_datetime);
                const end = event.end_datetime ? parseISO(event.end_datetime) : start;
                return isSameDay(day, start) || (day >= start && day <= end);
            } catch {
                return false;
            }
        });
    };

    const handlePrevMonth = () => {
        const next = subMonths(currentMonth, 1);
        setCurrentMonth(next);
        // Find if this month has any events; if so, select the first one for immediate feedback
        const monthEvs = filteredEvents.filter(
            (e) => e.start_datetime && isSameMonth(parseISO(e.start_datetime), next)
        );
        if (monthEvs.length > 0 && monthEvs[0].start_datetime) {
            setSelectedDate(parseISO(monthEvs[0].start_datetime));
        } else {
            setSelectedDate(startOfMonth(next));
        }
    };

    const handleNextMonth = () => {
        const next = addMonths(currentMonth, 1);
        setCurrentMonth(next);
        const monthEvs = filteredEvents.filter(
            (e) => e.start_datetime && isSameMonth(parseISO(e.start_datetime), next)
        );
        if (monthEvs.length > 0 && monthEvs[0].start_datetime) {
            setSelectedDate(parseISO(monthEvs[0].start_datetime));
        } else {
            setSelectedDate(startOfMonth(next));
        }
    };

    const handleToday = () => {
        const today = new Date();
        setCurrentMonth(today);
        setSelectedDate(today);
    };

    const hasActiveFilters = Boolean(
        searchQuery.trim() || selectedCategory !== 'all' || selectedStatus !== 'all' || onlySpecialFilter
    );

    const handleResetFilters = () => {
        setSearchQuery('');
        setSelectedCategory('all');
        setSelectedStatus('all');
        setOnlySpecialFilter(false);
    };

    // Role-specific action button link
    const getEventActionLink = (event: EventResource) => {
        if (role === 'organization' && (event.is_organizer_event || event.organization_id === currentOrganizationId)) {
            return `/organization/events/${event.id}`;
        }
        if (role === 'admin') {
            return `/student/events/${event.id}`;
        }
        return `/student/events/${event.id}`;
    };

    const getEventActionLabel = (event: EventResource) => {
        if (role === 'organization' && (event.is_organizer_event || event.organization_id === currentOrganizationId)) {
            return 'Manage Event';
        }
        if (role === 'student' && event.is_registered) {
            return 'View My Registration';
        }
        return 'View Event Details';
    };

    const selectedDayEvents = selectedDate ? getEventsForDay(selectedDate) : [];

    return (
        <div className="space-y-3 sm:space-y-4">
            {/* Header & Controls Toolbar */}
            <Card className="border-border/60 shadow-xs bg-card">
                <CardContent className="p-2.5 sm:p-3.5 md:p-4 space-y-2.5">
                    {/* Row 1: Month Nav, Month Title, Grid/Agenda Toggle */}
                    <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
                        {/* Month Navigator Group */}
                        <div className="flex items-center gap-1.5 sm:gap-2">
                            <div className="flex items-center rounded-lg border border-border bg-background p-0.5 shadow-2xs">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={handlePrevMonth}
                                    className="h-7 w-7 sm:h-8 sm:w-8 text-muted-foreground hover:text-foreground touch-manipulation"
                                    aria-label="Previous month"
                                >
                                    <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleToday}
                                    className="h-7 sm:h-8 px-2 text-xs font-semibold hover:bg-muted touch-manipulation"
                                >
                                    Today
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={handleNextMonth}
                                    className="h-7 w-7 sm:h-8 sm:w-8 text-muted-foreground hover:text-foreground touch-manipulation"
                                    aria-label="Next month"
                                >
                                    <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                </Button>
                            </div>

                            <div className="flex items-center gap-1.5 min-w-0">
                                <h2 className="text-sm sm:text-base md:text-lg font-bold tracking-tight text-foreground truncate">
                                    {format(currentMonth, 'MMMM yyyy')}
                                </h2>
                                <Badge variant="outline" className="text-[10px] sm:text-xs font-medium text-muted-foreground px-1.5 py-0 shrink-0">
                                    {filteredEvents.length}
                                </Badge>
                            </div>
                        </div>

                        {/* View Switcher: Month Grid vs Agenda List */}
                        <div className="flex items-center rounded-lg border border-border bg-background p-0.5 shadow-2xs shrink-0 ml-auto sm:ml-0">
                            <Button
                                variant={viewMode === 'month' ? 'secondary' : 'ghost'}
                                size="sm"
                                onClick={() => setViewMode('month')}
                                className="h-7 sm:h-8 px-2.5 sm:px-3 text-xs gap-1 font-medium touch-manipulation"
                                title="Month Grid View"
                            >
                                <CalendarDays className="h-3.5 w-3.5" />
                                <span>Grid</span>
                            </Button>
                            <Button
                                variant={viewMode === 'agenda' ? 'secondary' : 'ghost'}
                                size="sm"
                                onClick={() => setViewMode('agenda')}
                                className="h-7 sm:h-8 px-2.5 sm:px-3 text-xs gap-1 font-medium touch-manipulation"
                                title="Agenda List View"
                            >
                                <List className="h-3.5 w-3.5" />
                                <span>Agenda</span>
                            </Button>
                        </div>
                    </div>

                    {/* Row 2: Search Input & Filter Badges (Full width on mobile, inline on desktop) */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1.5 border-t border-border/40">
                        {/* Search Bar */}
                        <div className="relative flex-1 min-w-0">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                            <Input
                                placeholder="Search events, venues, organizers..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="h-8 sm:h-9 pl-8 pr-7 text-xs bg-background w-full"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
                                    aria-label="Clear search"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>

                        {/* Filters Group */}
                        <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                            {/* Category Filter */}
                            <select
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                className="h-8 sm:h-9 rounded-md border border-input bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring flex-1 sm:flex-initial min-w-[120px] touch-manipulation"
                            >
                                <option value="all">All Categories</option>
                                {categories.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                            </select>

                            {/* Role Filter Toggle */}
                            {role === 'student' && (
                                <Button
                                    type="button"
                                    variant={onlySpecialFilter ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setOnlySpecialFilter(!onlySpecialFilter)}
                                    className="h-8 sm:h-9 text-xs gap-1 shrink-0 px-2.5 touch-manipulation"
                                >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>{onlySpecialFilter ? 'Registered' : 'My Registered'}</span>
                                </Button>
                            )}

                            {role === 'organization' && (
                                <Button
                                    type="button"
                                    variant={onlySpecialFilter ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setOnlySpecialFilter(!onlySpecialFilter)}
                                    className="h-8 sm:h-9 text-xs gap-1 shrink-0 px-2.5 touch-manipulation"
                                >
                                    <Users className="h-3.5 w-3.5" />
                                    <span>{onlySpecialFilter ? 'Our Events' : 'Our Events'}</span>
                                </Button>
                            )}

                            {/* Reset Filters */}
                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleResetFilters}
                                    className="h-8 sm:h-9 px-2 text-xs text-muted-foreground hover:text-foreground gap-1 touch-manipulation"
                                    title="Reset all filters"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                </Button>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* View Mode: Month Grid */}
            {viewMode === 'month' ? (
                <div className="space-y-3 sm:space-y-4">
                    {/* Month Calendar Grid Card */}
                    <div className="rounded-xl border border-border/70 bg-card overflow-hidden shadow-xs">
                        {/* Weekday Headers */}
                        <div className="grid grid-cols-7 border-b border-border/70 bg-muted/40 text-center text-[10px] sm:text-xs font-semibold text-muted-foreground py-1.5 sm:py-2 select-none">
                            <div className="text-destructive/80">
                                <span className="sm:hidden">S</span>
                                <span className="hidden sm:inline">Sun</span>
                            </div>
                            <div>
                                <span className="sm:hidden">M</span>
                                <span className="hidden sm:inline">Mon</span>
                            </div>
                            <div>
                                <span className="sm:hidden">T</span>
                                <span className="hidden sm:inline">Tue</span>
                            </div>
                            <div>
                                <span className="sm:hidden">W</span>
                                <span className="hidden sm:inline">Wed</span>
                            </div>
                            <div>
                                <span className="sm:hidden">T</span>
                                <span className="hidden sm:inline">Thu</span>
                            </div>
                            <div>
                                <span className="sm:hidden">F</span>
                                <span className="hidden sm:inline">Fri</span>
                            </div>
                            <div className="text-primary">
                                <span className="sm:hidden">S</span>
                                <span className="hidden sm:inline">Sat</span>
                            </div>
                        </div>

                        {/* Day Cells Grid: Compact on mobile (< md), spacious with pills on desktop (>= md) */}
                        <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-border/60">
                            {days.map((day) => {
                                const isCurrentMonth = isSameMonth(day, currentMonth);
                                const dayEvents = getEventsForDay(day);
                                const isTodayDate = isToday(day);
                                const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
                                const hasRegistered = role === 'student' && dayEvents.some((e) => e.is_registered);

                                return (
                                    <div
                                        key={day.toISOString()}
                                        onClick={() => setSelectedDate(day)}
                                        className={`h-12 xs:h-14 sm:h-16 md:min-h-[140px] lg:min-h-[160px] p-1 sm:p-1.5 md:p-2.5 lg:p-3 transition-all flex flex-col group cursor-pointer touch-manipulation select-none ${
                                            !isCurrentMonth
                                                ? 'bg-muted/10 text-muted-foreground/35'
                                                : 'bg-card text-foreground hover:bg-muted/30'
                                        } ${
                                            isSelected
                                                ? 'ring-2 ring-primary ring-inset bg-primary/10 dark:bg-primary/15'
                                                : ''
                                        }`}
                                    >
                                        {/* Day Number Header */}
                                        <div className="flex items-center justify-center md:justify-between w-full">
                                            <span
                                                className={`h-6 w-6 sm:h-7 sm:w-7 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-semibold transition-all ${
                                                    isTodayDate
                                                        ? 'bg-primary text-primary-foreground shadow-xs font-bold'
                                                        : isSelected
                                                          ? 'bg-primary/20 text-primary font-bold ring-1.5 ring-primary'
                                                          : isCurrentMonth
                                                            ? 'text-foreground group-hover:text-primary'
                                                            : 'text-muted-foreground/40'
                                                }`}
                                            >
                                                {format(day, 'd')}
                                            </span>

                                            {/* Desktop event count */}
                                            {dayEvents.length > 0 && (
                                                <span className="hidden md:inline-flex text-[10px] font-medium text-muted-foreground px-1 py-0.2 rounded bg-muted/60">
                                                    {dayEvents.length}
                                                </span>
                                            )}
                                        </div>

                                        {/* MOBILE VIEW (< md): Clean colored indicator dots */}
                                        <div className="md:hidden flex flex-col items-center justify-center flex-1 pt-0.5">
                                            {dayEvents.length > 0 && (
                                                <div className="flex items-center justify-center gap-1 flex-wrap max-w-full">
                                                    {dayEvents.slice(0, 3).map((event, idx) => {
                                                        const style = getEventCategoryStyle(event);
                                                        return (
                                                            <span
                                                                key={event.id || idx}
                                                                className={`h-1.5 w-1.5 rounded-full shrink-0 ${style.dot}`}
                                                                title={`${event.title} (${style.label})`}
                                                            />
                                                        );
                                                    })}
                                                    {dayEvents.length > 3 && (
                                                        <span className="text-[9px] font-bold text-muted-foreground leading-none">
                                                            +{dayEvents.length - 3}
                                                        </span>
                                                    )}
                                                    {hasRegistered && (
                                                        <span
                                                            className="h-1.5 w-1.5 rounded-full ring-1 ring-emerald-500 bg-emerald-400 shrink-0"
                                                            title="Registered"
                                                        />
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* DESKTOP VIEW (>= md): Full Event Pills with Category Colors */}
                                        <div className="hidden md:flex flex-col flex-1 gap-1.5 overflow-hidden mt-2">
                                            {dayEvents.slice(0, 3).map((event) => {
                                                const style = getEventCategoryStyle(event);
                                                const isRegistered = role === 'student' && event.is_registered;

                                                return (
                                                    <button
                                                        key={event.id}
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedEvent(event);
                                                        }}
                                                        className={`w-full text-left rounded-md px-2 py-1 text-[11px] lg:text-xs font-medium truncate flex items-center gap-1.5 border transition-all hover:scale-[1.02] shadow-2xs ${style.bg} ${style.text} ${style.border}`}
                                                        title={`${event.title} (${style.label})`}
                                                    >
                                                        <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${style.dot}`} />
                                                        <span className="truncate flex-1 font-medium">{event.title}</span>
                                                        {isRegistered && (
                                                            <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                                        )}
                                                    </button>
                                                );
                                            })}

                                            {dayEvents.length > 3 && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setSelectedDate(day);
                                                    }}
                                                    className="w-full text-center text-[10px] font-semibold text-primary hover:underline pt-0.5 block"
                                                >
                                                    +{dayEvents.length - 3} more
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Selected Day Agenda Section (Positioned directly below the grid for instant visibility) */}
                    {selectedDate && (
                        <Card className="border-border/80 shadow-xs bg-card overflow-hidden transition-all animate-in fade-in-50 duration-200">
                            <CardContent className="p-3 sm:p-4 md:p-5">
                                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-border/60">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <CalendarIcon className="h-4 w-4 text-primary shrink-0" />
                                        <h3 className="text-xs sm:text-sm md:text-base font-bold text-foreground truncate">
                                            {format(selectedDate, 'EEEE, MMMM d, yyyy')}
                                        </h3>
                                        {selectedDayEvents.length > 0 && (
                                            <Badge variant="secondary" className="text-[10px] sm:text-xs shrink-0">
                                                {selectedDayEvents.length} {selectedDayEvents.length === 1 ? 'event' : 'events'}
                                            </Badge>
                                        )}
                                        {isToday(selectedDate) && (
                                            <Badge className="text-[10px] bg-primary/20 text-primary border-primary/30 shrink-0">
                                                Today
                                            </Badge>
                                        )}
                                    </div>

                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setSelectedDate(null)}
                                        className="h-7 text-xs text-muted-foreground hover:text-foreground touch-manipulation"
                                    >
                                        Clear
                                    </Button>
                                </div>

                                {selectedDayEvents.length === 0 ? (
                                    <div className="py-5 text-center text-xs text-muted-foreground space-y-1">
                                        <p className="font-medium text-foreground">No events scheduled for this date</p>
                                        <p className="text-[11px] text-muted-foreground/70">
                                            Tap any date with colored dots above to inspect its scheduled activities.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-0.5">
                                        {selectedDayEvents.map((event) => {
                                            const style = getEventCategoryStyle(event);
                                            const statusBadge = STATUS_BADGES[event.status] || STATUS_BADGES.published;
                                            const isRegistered = role === 'student' && event.is_registered;

                                            return (
                                                <div
                                                    key={event.id}
                                                    onClick={() => setSelectedEvent(event)}
                                                    className="p-3 sm:p-3.5 rounded-xl border border-border/80 bg-muted/20 hover:bg-muted/40 hover:border-primary/50 transition-all cursor-pointer shadow-2xs space-y-2.5 group flex flex-col justify-between touch-manipulation"
                                                >
                                                    <div className="space-y-1.5">
                                                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                                            <Badge variant="outline" className={`text-[10px] ${style.bg} ${style.text} ${style.border}`}>
                                                                {style.label}
                                                            </Badge>
                                                            <Badge variant="outline" className={`text-[10px] ${statusBadge.className}`}>
                                                                {statusBadge.label}
                                                            </Badge>
                                                            {isRegistered && (
                                                                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5 ml-auto">
                                                                    <CheckCircle2 className="h-3 w-3" /> Registered
                                                                </span>
                                                            )}
                                                        </div>

                                                        <h4 className="text-xs sm:text-sm font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2">
                                                            {event.title}
                                                        </h4>

                                                        <div className="text-[11px] text-muted-foreground space-y-1 pt-0.5">
                                                            <div className="flex items-center gap-1.5">
                                                                <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                                                <span className="truncate">{formatEventTimeRange(event.start_datetime, event.end_datetime)}</span>
                                                            </div>
                                                            {event.venue && (
                                                                <div className="flex items-center gap-1.5">
                                                                    <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                                                    <span className="truncate">{event.venue}</span>
                                                                </div>
                                                            )}
                                                            {event.organization?.name && (
                                                                <div className="flex items-center gap-1.5">
                                                                    <Users className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                                                    <span className="truncate">{event.organization.name}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2 pt-2 border-t border-border/50">
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedEvent(event);
                                                            }}
                                                            className="flex-1 text-xs h-7 touch-manipulation"
                                                        >
                                                            <Eye className="h-3 w-3 mr-1" /> Preview
                                                        </Button>
                                                        <Button asChild size="sm" className="flex-1 text-xs h-7 touch-manipulation">
                                                            <Link href={getEventActionLink(event)}>
                                                                {getEventActionLabel(event)}
                                                            </Link>
                                                        </Button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}
                </div>
            ) : (
                /* View Mode: Agenda Timeline View */
                <Card className="border-border/60 shadow-xs bg-card">
                    <CardContent className="p-3 sm:p-5 md:p-6 divide-y divide-border/60">
                        {filteredEvents.length === 0 ? (
                            <div className="py-12 text-center">
                                <CalendarDays className="h-10 w-10 text-muted-foreground mx-auto mb-2 opacity-50" />
                                <p className="text-sm font-medium text-foreground">No events match your criteria</p>
                                <p className="text-xs text-muted-foreground mt-1">Try clearing your search query or filters.</p>
                            </div>
                        ) : (
                            filteredEvents.map((event) => {
                                const style = getEventCategoryStyle(event);
                                const statusBadge = STATUS_BADGES[event.status] || STATUS_BADGES.published;
                                const isRegistered = role === 'student' && event.is_registered;

                                return (
                                    <div
                                        key={event.id}
                                        onClick={() => setSelectedEvent(event)}
                                        className="py-3 sm:py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-muted/30 p-2.5 rounded-lg transition-colors touch-manipulation"
                                    >
                                        <div className="flex items-start gap-3 min-w-0 flex-1">
                                            {/* Date Box */}
                                            <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-lg bg-muted/60 border border-border flex flex-col items-center justify-center shrink-0">
                                                <span className="text-[10px] uppercase font-bold text-primary">
                                                    {event.start_datetime ? format(parseISO(event.start_datetime), 'MMM') : ''}
                                                </span>
                                                <span className="text-base sm:text-lg font-extrabold text-foreground leading-none">
                                                    {event.start_datetime ? format(parseISO(event.start_datetime), 'd') : ''}
                                                </span>
                                            </div>

                                            {/* Event Details */}
                                            <div className="space-y-1 min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${style.bg} ${style.text} ${style.border}`}>
                                                        {style.label}
                                                    </Badge>
                                                    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${statusBadge.className}`}>
                                                        {statusBadge.label}
                                                    </Badge>
                                                    {isRegistered && (
                                                        <Badge className="text-[10px] bg-emerald-600 text-white gap-1 px-1.5 py-0">
                                                            <CheckCircle2 className="h-3 w-3" /> Registered
                                                        </Badge>
                                                    )}
                                                </div>

                                                <h3 className="text-sm font-semibold text-foreground hover:text-primary transition-colors truncate">
                                                    {event.title}
                                                </h3>

                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                                    <span className="flex items-center gap-1">
                                                        <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                                                        <span>{formatEventTimeRange(event.start_datetime, event.end_datetime)}</span>
                                                    </span>
                                                    {event.venue && (
                                                        <span className="flex items-center gap-1">
                                                            <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                                                            <span className="truncate max-w-[180px] sm:max-w-none">{event.venue}</span>
                                                        </span>
                                                    )}
                                                    {event.organization?.name && (
                                                        <span className="flex items-center gap-1">
                                                            <Users className="h-3 w-3 text-muted-foreground shrink-0" />
                                                            <span className="truncate max-w-[180px] sm:max-w-none">{event.organization.name}</span>
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedEvent(event);
                                                }}
                                                className="flex-1 sm:flex-initial text-xs h-8 touch-manipulation"
                                            >
                                                <Eye className="h-3.5 w-3.5 mr-1" /> Preview
                                            </Button>
                                            <Button asChild size="sm" className="flex-1 sm:flex-initial text-xs h-8 touch-manipulation">
                                                <Link href={getEventActionLink(event)}>
                                                    {getEventActionLabel(event)}
                                                </Link>
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Event Detail Modal (Touch-friendly & responsive) */}
            {selectedEvent && (
                <Dialog open={Boolean(selectedEvent)} onOpenChange={(open) => !open && setSelectedEvent(null)}>
                    <DialogContent className="w-[95vw] max-w-lg p-0 overflow-hidden rounded-2xl max-h-[88vh] flex flex-col">
                        <div className="overflow-y-auto flex-1">
                            {/* Event Banner */}
                            {selectedEvent.cover_image || selectedEvent.banner_image ? (
                                <div className="h-36 sm:h-44 w-full overflow-hidden bg-muted relative">
                                    <img
                                        src={(selectedEvent.cover_image || selectedEvent.banner_image) ?? undefined}
                                        alt={selectedEvent.title}
                                        className="h-full w-full object-cover"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent" />
                                </div>
                            ) : (
                                <div className="h-24 sm:h-28 w-full bg-gradient-to-r from-blue-900 via-indigo-900 to-purple-900 p-4 flex items-end">
                                    <span className="text-white/90 text-xs font-semibold uppercase tracking-wider">
                                        {getEventCategoryStyle(selectedEvent).label} Event
                                    </span>
                                </div>
                            )}

                            <div className="p-4 sm:p-5 space-y-4">
                                <DialogHeader>
                                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                        <Badge variant="outline" className={`text-xs ${getEventCategoryStyle(selectedEvent).bg} ${getEventCategoryStyle(selectedEvent).text} ${getEventCategoryStyle(selectedEvent).border}`}>
                                            {getEventCategoryStyle(selectedEvent).label}
                                        </Badge>
                                        <Badge variant="outline" className={`text-xs ${STATUS_BADGES[selectedEvent.status]?.className}`}>
                                            {STATUS_BADGES[selectedEvent.status]?.label ?? selectedEvent.status}
                                        </Badge>
                                        {role === 'student' && selectedEvent.is_registered && (
                                            <Badge className="text-xs bg-emerald-600 text-white gap-1">
                                                <CheckCircle2 className="h-3.5 w-3.5" /> Registered
                                            </Badge>
                                        )}
                                    </div>
                                    <DialogTitle className="text-base sm:text-lg font-bold text-foreground leading-snug">
                                        {selectedEvent.title}
                                    </DialogTitle>
                                    <DialogDescription className="text-xs text-muted-foreground flex items-center gap-1.5 pt-1">
                                        <Users className="h-3.5 w-3.5 text-primary shrink-0" />
                                        <span>Organized by <strong className="text-foreground">{selectedEvent.organization?.name || 'CSPC EventHub'}</strong></span>
                                    </DialogDescription>
                                </DialogHeader>

                                {/* Schedule & Venue Card */}
                                <div className="rounded-xl border border-border/70 bg-muted/40 p-3 sm:p-3.5 space-y-2 text-xs">
                                    <div className="flex items-start gap-2 text-foreground">
                                        <CalendarDays className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                                        <div>
                                            <div className="font-semibold">{formatEventDateRange(selectedEvent.start_datetime, selectedEvent.end_datetime)}</div>
                                            <div className="text-muted-foreground">{formatEventTimeRange(selectedEvent.start_datetime, selectedEvent.end_datetime)}</div>
                                        </div>
                                    </div>

                                    {selectedEvent.venue && (
                                        <div className="flex items-center gap-2 text-foreground pt-1 border-t border-border/50">
                                            <MapPin className="h-4 w-4 text-primary shrink-0" />
                                            <span className="font-medium">{selectedEvent.venue}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Description snippet */}
                                {selectedEvent.description && (
                                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-4">
                                        {selectedEvent.description}
                                    </p>
                                )}
                            </div>
                        </div>

                        <DialogFooter className="p-3 sm:p-4 bg-muted/20 border-t border-border/60 flex flex-row items-center justify-end gap-2 shrink-0">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedEvent(null)}
                                className="text-xs h-8"
                            >
                                Close
                            </Button>
                            <Button asChild size="sm" className="text-xs h-8">
                                <Link href={getEventActionLink(selectedEvent)}>
                                    {getEventActionLabel(selectedEvent)}
                                </Link>
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
        </div>
    );
}
