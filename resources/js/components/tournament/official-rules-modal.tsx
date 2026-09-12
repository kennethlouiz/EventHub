import React, { useState } from 'react';
import { BookOpen, ShieldAlert, Clock, Trophy, AlertTriangle, Scale, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { getSportRules } from '@/lib/cspc-intramurals-rules';

interface OfficialRulesModalProps {
    sportType: string;
}

export function OfficialRulesModal({ sportType }: OfficialRulesModalProps) {
    const [open, setOpen] = useState(false);
    const rules = getSportRules(sportType);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 text-xs border-primary/30 hover:border-primary">
                    <BookOpen className="size-3.5 text-primary" />
                    <span>Official House Rules</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <div className="flex items-center gap-2 mb-1">
                        <Badge variant="secondary" className="text-[10px] uppercase font-bold tracking-wider bg-primary/10 text-primary border-primary/20">
                            CSPC Intramurals 2025
                        </Badge>
                        <Badge variant="outline" className="text-[10px] uppercase">
                            {rules.formatLabel}
                        </Badge>
                    </div>
                    <DialogTitle className="text-xl font-bold">{rules.title}</DialogTitle>
                    <DialogDescription>
                        Strict official guidelines and mechanics approved by the Director of Student Affairs & Services.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 pt-2 text-sm">
                    {/* Format & General Tier */}
                    <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-muted/40 border">
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase">Tournament Format</p>
                            <p className="font-medium mt-0.5">{rules.formatLabel}</p>
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase">General Points Tier</p>
                            <p className="font-medium mt-0.5">
                                {rules.generalTier === 'TIER_25' && 'Tier 25 (Champion: 25 pts, 1st RU: 20, 2nd RU: 15, Part: 5)'}
                                {rules.generalTier === 'TIER_20' && 'Tier 20 (Champion: 20 pts, 1st RU: 15, 2nd RU: 10, Part: 5)'}
                                {rules.generalTier === 'TIER_8' && 'Tier 8 (Champion: 8 pts, 1st RU: 6, 2nd RU: 4, Part: 2)'}
                                {rules.generalTier === 'TIER_5' && 'Tier 5 (Champion: 5 pts, 1st RU: 4, 2nd RU: 3, Part: 1)'}
                            </p>
                        </div>
                    </div>

                    {/* Duration / Sets / Scoring */}
                    {rules.duration && (
                        <div className="border rounded-lg p-3.5 space-y-1">
                            <div className="flex items-center gap-2 text-primary font-semibold text-xs uppercase tracking-wide">
                                <Clock className="size-3.5" />
                                <span>Game Duration & Timing</span>
                            </div>
                            <p className="text-foreground mt-1">{rules.duration}</p>
                        </div>
                    )}

                    {rules.scoringRules && (
                        <div className="border rounded-lg p-3.5 space-y-1">
                            <div className="flex items-center gap-2 text-primary font-semibold text-xs uppercase tracking-wide">
                                <Trophy className="size-3.5" />
                                <span>Scoring Mechanics & House Rules</span>
                            </div>
                            <p className="text-foreground mt-1 leading-relaxed">{rules.scoringRules}</p>
                        </div>
                    )}

                    {/* Order of play */}
                    {rules.orderOfPlay && (
                        <div className="border rounded-lg p-3.5 space-y-1 bg-primary/5 border-primary/20">
                            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Order of Play & Roster</p>
                            <p className="text-foreground mt-1">{rules.orderOfPlay}</p>
                        </div>
                    )}

                    {/* Overtime or Tie Rules */}
                    {rules.overtime && (
                        <div className="border rounded-lg p-3.5 space-y-1">
                            <div className="flex items-center gap-2 text-amber-500 font-semibold text-xs uppercase tracking-wide">
                                <AlertTriangle className="size-3.5" />
                                <span>Overtime & Tie-Break Procedures</span>
                            </div>
                            <p className="text-foreground mt-1 leading-relaxed">{rules.overtime}</p>
                        </div>
                    )}

                    {/* Warm-up & Defaults */}
                    {(rules.warmUp || rules.defaultingRule || rules.successionRule) && (
                        <div className="border rounded-lg p-3.5 space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Warm-Up, Succession & Defaulting</p>
                            {rules.warmUp && <p className="text-foreground text-xs">• <strong>Warm-up:</strong> {rules.warmUp}</p>}
                            {rules.defaultingRule && <p className="text-foreground text-xs">• <strong>Defaulting rule:</strong> {rules.defaultingRule}</p>}
                            {rules.successionRule && <p className="text-foreground text-xs">• <strong>Game succession:</strong> {rules.successionRule}</p>}
                        </div>
                    )}

                    {/* Sub-points for combat / athletics */}
                    {rules.subPointsRule && (
                        <div className="border border-indigo-500/30 bg-indigo-500/5 rounded-lg p-3.5 space-y-1">
                            <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs uppercase tracking-wide">
                                <Scale className="size-3.5" />
                                <span>Sub-Points System</span>
                            </div>
                            <p className="text-foreground mt-1 text-xs leading-relaxed">{rules.subPointsRule}</p>
                            {rules.weighIn && (
                                <p className="text-xs text-muted-foreground mt-1">
                                    <strong>Weigh-in / Divisions:</strong> {rules.weighIn}
                                </p>
                            )}
                        </div>
                    )}

                    {/* Official Protest Protocol */}
                    <div className="border border-destructive/30 bg-destructive/5 rounded-lg p-3.5 space-y-1.5">
                        <div className="flex items-center gap-2 text-destructive font-semibold text-xs uppercase tracking-wide">
                            <ShieldAlert className="size-3.5" />
                            <span>Official Protest Procedure (Rule 13)</span>
                        </div>
                        <p className="text-xs text-foreground leading-relaxed">
                            {rules.protestRule}
                        </p>
                        <ul className="text-xs text-muted-foreground space-y-0.5 list-disc pl-4 pt-1">
                            <li>Must be in writing contesting the result of the game.</li>
                            <li>Submitted strictly within <strong>six (6) hours</strong> after match conclusion.</li>
                            <li>Addressed to the <strong>Adjudication Committee</strong> (Atty. Maria Francia S. Abaca).</li>
                            <li>Requires mandatory payment of <strong>Php 5,000.00</strong> protest fee.</li>
                        </ul>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
