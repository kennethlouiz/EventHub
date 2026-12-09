<?php

namespace App\Support;

use App\Models\AthleticsResult;

/**
 * Keep the repository's 2025 CSPC proposal reference data and scoring lookup tables.
 * Templates, display guidelines, participant limits, and calculators consume this
 * shared catalog. Reference prose is not automatically enforced: requests/services
 * implement selected checks, and historical source dates are not current deadlines.
 */
class CspcIntramuralsRules
{
    /** @return list<array{id: string, label: string, kind: string, subgroups: list<string>}> */
    public static function categoryGroups(): array
    {
        return [
            ['id' => 'sports', 'label' => 'Sports Events', 'kind' => 'sport', 'subgroups' => []],
            ['id' => 'socio_cultural', 'label' => 'Socio-Cultural Events', 'kind' => 'cultural', 'subgroups' => ['Literary', 'Musical', 'Dance', 'Visual Arts']],
            ['id' => 'special_events', 'label' => 'Special Events', 'kind' => 'cultural', 'subgroups' => []],
            ['id' => 'e_games', 'label' => 'E-Games', 'kind' => 'sport', 'subgroups' => []],
        ];
    }

    /**
     * General rules 1–21, verified against PDF pages 3–5 of the approved proposal.
     * Dates are source references, not the current competition's configured deadlines.
     *
     * @return list<array{number: int, text: string}>
     */
    public static function generalGuidelines(): array
    {
        $rules = [
            'Events are open to bona fide students of the college. The source specifies second-semester enrollment in School Year 2025–2026. Teams represent their colleges with these colors: Buhi Campus — Fuchsia Pink, CAS — Red, CCS — Yellow, CHS — Purple, CEA — Gray, CTDE — Blue, CTHBM — Green.',
            'Contested events are grouped as Sports, Socio-Cultural (Literary, Musical, Dance, Visual Arts), Special Events, and E-Games. The category guide lists the individual events.',
            'Entry forms require individual medical certificates, parental consent, two copies of player lists with pictures in separate event folders, and photocopies of updated validated school IDs. The source entry deadline is October 21, 2025, submitted to the Screening Committee at SASO. Incomplete documents lead to disqualification.',
            'A student may participate in a maximum of two events: one team and one individual/dual event, or two team or individual events. Buhi Campus participants may join a maximum of three events.',
            'Entry forms must be signed by the respective coaches, noted by the faculty coordinator, and endorsed by the respective deans.',
            'Players must attend the parade and opening ceremonies in official team uniform. Failure to attend prevents participation in the first game. Attendance starts at CSPC.',
            'Students under the influence of liquor or prohibited drugs may not participate.',
            'Players and performers must wear the proper uniform or appropriate attire. Impersonation or representing a college/program in which a student is not enrolled automatically disqualifies the team.',
            'Only named faculty and student coaches may perform coaching duties.',
            'Players and performers must present their school IDs before every game or event.',
            'Students who represented the college in Regional or National SCUAA/PASUC competitions during the preceding three years may not participate in the same events under the source proposal.',
            'Sports scholars and varsity players must assist the officiating officials in their respective events throughout the college intramurals.',
            'Referee and judge decisions are final. A written protest must reach the adjudication committee within six hours after the protested game concludes, with a PHP 5,000 protest fee.',
            'Team coordinators and tournament managers are responsible for their assignments. Faculty coordinators coordinate concerns and clarifications, check forms, and sign submissions to Student Affairs and Services. Tournament managers supervise their events, implement general and specific rules, and submit and proclaim winners.',
            'The rule of game succession applies to every event.',
            'The point system determines the overall champion in each event. The scoring tables show the placement awards.',
            'The Intramurals Sports and Socio-Cultural Council makes the final decision on matters outside the stated ground rules and guidelines.',
            'Committees in charge must prepare proper liquidation and financial reports.',
            'Hiring cultural-event trainers is discouraged. Performing arts members may serve as local trainers.',
            'Violation of the general rules may result in disqualification from particular events.',
            'Declared winners represent the college in Regional and National competitions, subject to committee rescreening and deliberation.',
        ];

        return array_map(fn (string $text, int $index): array => ['number' => $index + 1, 'text' => $text], $rules, array_keys($rules));
    }

    /**
     * Build the categorized reference guide, including source-page metadata and criteria.
     * The supplied document URL is a presentation link; this method does not fetch it.
     *
     * @return array<string, mixed>
     */
    public static function rulesCatalog(string $documentUrl): array
    {
        $sports = collect(self::getOfficialSportsTemplates())->keyBy('sport_type');
        $culturals = collect(self::getOfficialCulturalTemplates())->keyBy('cultural_type');
        $categories = [];
        foreach (self::categoryOrder() as $group => $names) {
            foreach ($names as $name => $pages) {
                $isSport = $sports->has($name);
                $template = $isSport ? $sports[$name] : $culturals[$name];
                $spec = $isSport ? self::getSportMechanics($name) : self::culturalEventSpecs()[$name];
                $info = $isSport ? [] : self::culturalContestInfo($name)['info'];
                if ($isSport) {
                    foreach ($spec as $key => $value) {
                        if (! in_array($key, ['title', 'confirmation_required'], true)) {
                            $info[] = ['label' => ucfirst(str_replace('_', ' ', $key)), 'value' => self::stringifySpecValue($value)];
                        }
                    }
                }
                $participants = $isSport
                    ? "{$template['min_players']}–{$template['max_players']} players"
                    : self::stringifySpecValue($spec['participants'] ?? null);
                $points = [];
                foreach (self::generalPointsTable($name) ?? [] as $place => $value) {
                    $points[] = ['label' => ucfirst(str_replace('_', ' ', $place)), 'points' => $value];
                }
                $categories[] = [
                    'id' => ($isSport ? 'sport:' : 'cultural:').$name,
                    'name' => $name,
                    'kind' => $isSport ? 'sport' : 'cultural',
                    'group_id' => $group,
                    'subgroup' => $group === 'socio_cultural' ? $spec['category'] : null,
                    'participation' => $participants,
                    'format_label' => $isSport ? ucwords(str_replace('_', ' ', $template['bracket_format'])) : null,
                    'criteria_count' => count($spec['criteria'] ?? []),
                    'rounds_count' => is_array($spec['rounds'] ?? null) ? count($spec['rounds']) : 0,
                    'confirmation_required' => $spec['confirmation_required'] ?? null,
                    'source_pages' => $pages,
                    'info' => $info,
                    'criteria' => $spec['criteria'] ?? [],
                    'deductions' => self::stringifySpecValue($spec['deductions'] ?? null),
                    'points_table' => $points,
                ];
            }
        }

        return [
            'title' => 'SIKLAB Official Rules',
            'source_document_url' => $documentUrl,
            'source_note' => 'Reference guide from the approved proposal. Historical dates and entry deadlines belong to the source document. Consult this competition’s schedule for current event dates.',
            'general_guidelines' => self::generalGuidelines(),
            'general_source_pages' => [3, 4, 5],
            'cultural_guidelines' => [
                'Each team submits one entry for each listed socio-cultural and special event.',
                'Drawing of lots takes place during the final meeting.',
                'Participants must report to the backstage or holding area 30 minutes before the contest.',
                'Called contestants who do not appear are considered non-competing.',
                'The Board of Judges’ decision is final and irrevocable.',
                'Violating the general rules may result in disqualification.',
            ],
            'groups' => self::categoryGroups(),
            'categories' => $categories,
            'overall_points' => [
                ['label' => 'Tier 25', 'points' => self::TIER_25],
                ['label' => 'Tier 20', 'points' => self::TIER_20],
                ['label' => 'Tier 8', 'points' => self::TIER_8],
                ['label' => 'Tier 5', 'points' => self::TIER_5],
                ['label' => 'Pageant', 'points' => self::TIER_PAGEANT],
            ],
        ];
    }

    /**
     * Explicit proposal ordering. Page references use the physical PDF page number,
     * accounting for the cover and duplicate sports-guidelines page in the scan.
     *
     * @return array<string, array<string, list<int>>>
     */
    private static function categoryOrder(): array
    {
        return [
            'sports' => [
                "Basketball (Men's)" => [13], "Basketball (Women's)" => [13],
                "Volleyball (Men's)" => [14], "Volleyball (Women's)" => [14],
                "Badminton (Men's)" => [14], "Badminton (Women's)" => [14],
                "Table Tennis (Men's)" => [14], "Table Tennis (Women's)" => [14],
                "Lawn Tennis (Men's)" => [15], "Lawn Tennis (Women's)" => [15],
                "Athletics (Men's)" => [17, 18], "Athletics (Women's)" => [17, 18],
                "Chess (Men's)" => [15, 16], "Chess (Women's)" => [15, 16],
                "Taekwondo (Men's)" => [16, 17], "Taekwondo (Women's)" => [16, 17],
                "Arnis (Men's)" => [17], "Arnis (Women's)" => [17],
                "Sepak Takraw (Men's)" => [14, 15],
            ],
            'socio_cultural' => [
                'Extemporaneous Speaking' => [19], 'Dagliang Talumpati' => [19],
                'Essay Writing' => [20], 'Pagsulat ng Sanaysay' => [20],
                'Story Telling' => [20], 'Pagkwekwento' => [20], 'Radio Drama' => [20, 21],
                'Pop Solo' => [21, 22], 'Vocal Solo (Kundiman)' => [22], 'Vocal Duet' => [22],
                'Instrumental Solo (Bandurria)' => [22, 23], 'Instrumental Solo (Piano/Keyboard)' => [23],
                'Instrumental Solo (Classical Guitar)' => [23],
                'Hip Hop Dance' => [24], 'Contemporary Dance' => [24, 25], 'Philippine Folk Dance' => [23, 24],
                'Dance Sports (Latin)' => [25], 'Dance Sports (Standard)' => [25], 'Dance Sports (Third Kind)' => [25],
                'Charcoal Rendering' => [25, 26], 'Pencil Drawing' => [26], 'Painting' => [26],
                'On-the-Spot Poster Making' => [26, 27], 'Photography' => [27],
            ],
            'special_events' => [
                'Academic Contest / Quiz Bowl' => [27], 'Cheer Dance Competition' => [25], 'Mr. and Ms. Intramurals' => [19, 4],
            ],
            'e_games' => [
                'E-Games (Call of Duty: Mobile)' => [3], 'E-Games (Mobile Legends: Bang Bang)' => [27, 28],
            ],
        ];
    }

    /**
     * Official competition formats per sport (Proposal Page 11, Item 2).
     */
    public const FORMAT_SINGLE_ELIMINATION = 'single_elimination';

    public const FORMAT_DOUBLE_ELIMINATION = 'double_elimination';

    public const FORMAT_ROUND_ROBIN = 'round_robin';

    /**
     * FIDE / SCUAA collegiate 4-board team chess tie-breaker order:
     * Total Board/Game Points (points_for) -> Direct Encounter (head_to_head)
     * -> Board Point Differential (point_diff) -> Match Wins (wins) -> Organizer Decision.
     *
     * @var list<string>
     */
    public const CHESS_TIE_BREAKERS = [
        'points_for',
        'head_to_head',
        'point_diff',
        'wins',
        'organizer_decision',
    ];

    /**
     * Official athletics events. Relay names include "Relay" so championship sub-points use the relay table.
     *
     * @var array<string, 'time'|'distance'>
     */
    public const ATHLETICS_DISCIPLINES = [
        '100m' => 'time',
        '200m' => 'time',
        '400m' => 'time',
        '800m' => 'time',
        '1500m' => 'time',
        '3000m' => 'time',
        '4x100m Relay' => 'time',
        '4x400m Relay' => 'time',
        'Shot Put' => 'distance',
        'Discus' => 'distance',
        'Javelin' => 'distance',
        'Long Jump' => 'distance',
        'Triple Jump' => 'distance',
    ];

    /**
     * Disciplines that may legitimately go unplayed (Long Jump and Triple Jump are "TBA" in the
     * proposal, Javelin is not listed but was contested in SIKLAB 2025). The standing is only
     * flagged partial while one of the remaining core disciplines has no recorded results.
     *
     * @var list<string>
     */
    public const ATHLETICS_OPTIONAL_DISCIPLINES = ['Javelin', 'Long Jump', 'Triple Jump'];

    /**
     * Pseudo-discipline used to record a tie-break playoff (General Guidelines item 7).
     * Its places order tied departments but never award sub-points.
     */
    public const ATHLETICS_PLAYOFF = 'Tie-break Playoff';

    /**
     * @var list<string>
     */
    public const TAEKWONDO_WEIGHTS_MEN = ['63kg', '68kg', '73kg', '79kg', '85kg', '86kg & above'];

    /**
     * @var list<string>
     */
    public const TAEKWONDO_WEIGHTS_WOMEN = ['53kg', '57kg', '62kg', '67kg', '73kg', '74kg & above'];

    /**
     * @var list<string>
     */
    public const ARNIS_WEIGHTS_MEN = ['65kg', '72kg', '80kg', '89kg', '99kg', '100kg & above'];

    /**
     * @var list<string>
     */
    public const ARNIS_WEIGHTS_WOMEN = ['56kg', '62kg', '69kg', '77kg', '86kg', '87kg & above'];

    /**
     * Default bracket format mapped to each official sport.
     *
     * @var array<string, string>
     */
    public const SPORT_FORMATS = [
        'Basketball' => self::FORMAT_DOUBLE_ELIMINATION,
        "Basketball (Men's)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Basketball (Women's)" => self::FORMAT_DOUBLE_ELIMINATION,
        'Volleyball' => self::FORMAT_SINGLE_ELIMINATION,
        "Volleyball (Men's)" => self::FORMAT_SINGLE_ELIMINATION,
        "Volleyball (Women's)" => self::FORMAT_SINGLE_ELIMINATION,
        'Sepak Takraw' => self::FORMAT_SINGLE_ELIMINATION,
        "Sepak Takraw (Men's)" => self::FORMAT_SINGLE_ELIMINATION,
        'Arnis' => self::FORMAT_SINGLE_ELIMINATION,
        "Arnis (Men's)" => self::FORMAT_SINGLE_ELIMINATION,
        "Arnis (Women's)" => self::FORMAT_SINGLE_ELIMINATION,
        'Taekwondo' => self::FORMAT_SINGLE_ELIMINATION,
        "Taekwondo (Men's)" => self::FORMAT_SINGLE_ELIMINATION,
        "Taekwondo (Women's)" => self::FORMAT_SINGLE_ELIMINATION,
        'Athletics' => self::FORMAT_SINGLE_ELIMINATION,
        "Athletics (Men's)" => self::FORMAT_SINGLE_ELIMINATION,
        "Athletics (Women's)" => self::FORMAT_SINGLE_ELIMINATION,
        'Badminton' => self::FORMAT_DOUBLE_ELIMINATION,
        "Badminton (Men's)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Badminton (Women's)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Badminton (Men's Singles)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Badminton (Men's Singles A)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Badminton (Men's Singles B)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Badminton (Men's Doubles)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Badminton (Women's Singles)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Badminton (Women's Singles A)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Badminton (Women's Singles B)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Badminton (Women's Doubles)" => self::FORMAT_DOUBLE_ELIMINATION,
        'Badminton (Mixed Doubles)' => self::FORMAT_DOUBLE_ELIMINATION,
        'Table Tennis' => self::FORMAT_DOUBLE_ELIMINATION,
        "Table Tennis (Men's)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Table Tennis (Women's)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Table Tennis (Men's Singles)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Table Tennis (Men's Singles A)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Table Tennis (Men's Singles B)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Table Tennis (Men's Doubles)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Table Tennis (Women's Singles)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Table Tennis (Women's Singles A)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Table Tennis (Women's Singles B)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Table Tennis (Women's Doubles)" => self::FORMAT_DOUBLE_ELIMINATION,
        'Table Tennis (Mixed Doubles)' => self::FORMAT_DOUBLE_ELIMINATION,
        'Lawn Tennis' => self::FORMAT_DOUBLE_ELIMINATION,
        "Lawn Tennis (Men's)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Lawn Tennis (Women's)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Lawn Tennis (Men's Singles)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Lawn Tennis (Men's Singles A)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Lawn Tennis (Men's Singles B)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Lawn Tennis (Men's Doubles)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Lawn Tennis (Women's Singles)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Lawn Tennis (Women's Singles A)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Lawn Tennis (Women's Singles B)" => self::FORMAT_DOUBLE_ELIMINATION,
        "Lawn Tennis (Women's Doubles)" => self::FORMAT_DOUBLE_ELIMINATION,
        'Chess' => self::FORMAT_ROUND_ROBIN,
        "Chess (Men's)" => self::FORMAT_ROUND_ROBIN,
        "Chess (Women's)" => self::FORMAT_ROUND_ROBIN,
        'E-Games' => self::FORMAT_SINGLE_ELIMINATION,
        'E-Games (Mobile Legends: Bang Bang)' => self::FORMAT_SINGLE_ELIMINATION,
        'E-Games (Call of Duty: Mobile)' => self::FORMAT_SINGLE_ELIMINATION,
        'Mobile Legends: Bang Bang' => self::FORMAT_SINGLE_ELIMINATION,
        'Call of Duty: Mobile' => self::FORMAT_SINGLE_ELIMINATION,
        'Call of Duty Mobile' => self::FORMAT_SINGLE_ELIMINATION,
        'MLBB' => self::FORMAT_SINGLE_ELIMINATION,
        'CODM' => self::FORMAT_SINGLE_ELIMINATION,
    ];

    /**
     * General Points Table (Proposal Page 4, Item 16).
     */
    public const TIER_25 = [
        'champion' => 25,
        'first_runner_up' => 20,
        'second_runner_up' => 15,
        'participation' => 5,
    ];

    public const TIER_20 = [
        'champion' => 20,
        'first_runner_up' => 15,
        'second_runner_up' => 10,
        'participation' => 5,
    ];

    public const TIER_8 = [
        'champion' => 8,
        'first_runner_up' => 6,
        'second_runner_up' => 4,
        'participation' => 2,
    ];

    public const TIER_5 = [
        'champion' => 5,
        'first_runner_up' => 4,
        'second_runner_up' => 3,
        'participation' => 1,
    ];

    public const TIER_PAGEANT = [
        'champion' => 8,
        'first_runner_up' => 7,
        'second_runner_up' => 6,
        'third_runner_up' => 5,
        'fourth_runner_up' => 4,
        'participation' => 2,
    ];

    /**
     * Mapping of event names to their General Points Tier.
     *
     * @var array<string, string>
     */
    public const EVENT_TIERS = [
        // Tier 25
        'Basketball' => 'TIER_25',
        "Basketball (Men's)" => 'TIER_25',
        "Basketball (Women's)" => 'TIER_25',
        'Volleyball' => 'TIER_25',
        "Volleyball (Men's)" => 'TIER_25',
        "Volleyball (Women's)" => 'TIER_25',
        'Athletics' => 'TIER_25',
        "Athletics (Men's)" => 'TIER_25',
        "Athletics (Women's)" => 'TIER_25',
        'Arnis' => 'TIER_25',
        "Arnis (Men's)" => 'TIER_25',
        "Arnis (Women's)" => 'TIER_25',
        'Taekwondo' => 'TIER_25',
        "Taekwondo (Men's)" => 'TIER_25',
        "Taekwondo (Women's)" => 'TIER_25',

        // Tier 20
        'Badminton' => 'TIER_20',
        "Badminton (Men's)" => 'TIER_20',
        "Badminton (Women's)" => 'TIER_20',
        "Badminton (Men's Singles)" => 'TIER_20',
        "Badminton (Men's Singles A)" => 'TIER_20',
        "Badminton (Men's Singles B)" => 'TIER_20',
        "Badminton (Men's Doubles)" => 'TIER_20',
        "Badminton (Women's Singles)" => 'TIER_20',
        "Badminton (Women's Singles A)" => 'TIER_20',
        "Badminton (Women's Singles B)" => 'TIER_20',
        "Badminton (Women's Doubles)" => 'TIER_20',
        'Badminton (Mixed Doubles)' => 'TIER_20',
        'Sepak Takraw' => 'TIER_20',
        "Sepak Takraw (Men's)" => 'TIER_20',
        'Table Tennis' => 'TIER_20',
        "Table Tennis (Men's)" => 'TIER_20',
        "Table Tennis (Women's)" => 'TIER_20',
        "Table Tennis (Men's Singles)" => 'TIER_20',
        "Table Tennis (Men's Singles A)" => 'TIER_20',
        "Table Tennis (Men's Singles B)" => 'TIER_20',
        "Table Tennis (Men's Doubles)" => 'TIER_20',
        "Table Tennis (Women's Singles)" => 'TIER_20',
        "Table Tennis (Women's Singles A)" => 'TIER_20',
        "Table Tennis (Women's Singles B)" => 'TIER_20',
        "Table Tennis (Women's Doubles)" => 'TIER_20',
        'Table Tennis (Mixed Doubles)' => 'TIER_20',
        'Hip Hop Dance' => 'TIER_20',
        'Hiphop Dance' => 'TIER_20',
        'Folk Dance' => 'TIER_20',
        'Philippine Folk Dance' => 'TIER_20',
        'Contemporary Dance' => 'TIER_20',
        'E-Games' => 'TIER_20',
        'E-Games (Mobile Legends: Bang Bang)' => 'TIER_20',
        'E-Games (Call of Duty: Mobile)' => 'TIER_20',
        'Mobile Legends: Bang Bang' => 'TIER_20',
        'Mobile Legends' => 'TIER_20',
        'Call of Duty: Mobile' => 'TIER_20',
        'Call of Duty Mobile' => 'TIER_20',
        'MLBB' => 'TIER_20',
        'CODM' => 'TIER_20',
        'Radio Drama' => 'TIER_20',
        'Lawn Tennis' => 'TIER_20',
        "Lawn Tennis (Men's)" => 'TIER_20',
        "Lawn Tennis (Women's)" => 'TIER_20',
        "Lawn Tennis (Men's Singles)" => 'TIER_20',
        "Lawn Tennis (Men's Singles A)" => 'TIER_20',
        "Lawn Tennis (Men's Singles B)" => 'TIER_20',
        "Lawn Tennis (Men's Doubles)" => 'TIER_20',
        "Lawn Tennis (Women's Singles)" => 'TIER_20',
        "Lawn Tennis (Women's Singles A)" => 'TIER_20',
        "Lawn Tennis (Women's Singles B)" => 'TIER_20',
        "Lawn Tennis (Women's Doubles)" => 'TIER_20',
        'Quiz Bowl-Academic Contest' => 'TIER_20',
        'Academic Contest / Quiz Bowl' => 'TIER_20',

        // Tier 8
        'Dance Sports' => 'TIER_8',
        'Dancesports' => 'TIER_8',
        'Vocal Duet' => 'TIER_8',
        'Chess' => 'TIER_8',
        "Chess (Men's)" => 'TIER_8',
        "Chess (Women's)" => 'TIER_8',

        // Tier 5
        'Extemporaneous Speaking' => 'TIER_5',
        'Extemporaneous Speech / Dagliang Talumpati' => 'TIER_5',
        'Dagliang Talumpati' => 'TIER_5',
        'Story Telling' => 'TIER_5',
        'Story Telling / Pagkukwento' => 'TIER_5',
        'Pagkwekwento' => 'TIER_5',
        'Pagsulat ng Sanaysay' => 'TIER_5',
        'Essay Writing' => 'TIER_5',
        'Essay Writing / Pagsulat ng Sanaysay' => 'TIER_5',
        'Pop Solo' => 'TIER_5',
        'Vocal Solo' => 'TIER_5',
        'Kundiman' => 'TIER_5',
        'Vocal Solo (Kundiman)' => 'TIER_5',
        'Instrumental Solo' => 'TIER_5',
        'Instrumental Solo (Bandurria)' => 'TIER_5',
        'Instrumental Solo (Piano/Keyboard)' => 'TIER_5',
        'Instrumental Solo (Classical Guitar)' => 'TIER_5',
        'Photography' => 'TIER_5',
        'Charcoal Rendering' => 'TIER_5',
        'Pencil Drawing' => 'TIER_5',
        'On the Spot Poster Making' => 'TIER_5',
        'On-the-Spot Poster Making' => 'TIER_5',
        'Painting' => 'TIER_5',

        // Special
        'Mr. and Ms. Intrams' => 'TIER_PAGEANT',
        'Mr. and Ms. Intrams 2025' => 'TIER_PAGEANT',
        'Mr. and Ms. Intramurals' => 'TIER_PAGEANT',
    ];

    /**
     * Sub-point system tables (Proposal Page 11 Item 10 & Page 13).
     */
    public const SUBPOINTS_ATHLETICS_INDIVIDUAL = [
        'first' => 5,
        'second' => 4,
        'third' => 3,
        'participation' => 1,
    ];

    public const SUBPOINTS_ATHLETICS_RELAY = [
        'first' => 10,
        'second' => 8,
        'third' => 6,
        'participation' => 2,
    ];

    public const MAX_COMBAT_ENTRIES_PER_DEPARTMENT_PER_WEIGHT_CLASS = 1;

    public const SUBPOINTS_COMBAT_CATEGORY = [
        'first' => 5,
        'second' => 4,
        'third' => 3,
        'participation' => 1,
    ];

    /**
     * Official Weight Divisions.
     */
    public const TAEKWONDO_WEIGHTS = [
        'men' => ['63kg', '68kg', '73kg', '79kg', '85kg', '86kg & above'],
        'women' => ['53kg', '57kg', '62kg', '67kg', '73kg', '74kg & above'],
    ];

    public const ARNIS_WEIGHTS = [
        'men' => ['65kg', '72kg', '80kg', '89kg', '99kg', '100kg & above'],
        'women' => ['56kg', '62kg', '69kg', '77kg', '86kg', '87kg & above'],
    ];

    /**
     * Get the default format for a sport.
     */
    public static function defaultFormatForSport(string $sportType): string
    {
        foreach (self::SPORT_FORMATS as $key => $format) {
            if (stripos($sportType, $key) !== false) {
                return $format;
            }
        }

        return self::FORMAT_SINGLE_ELIMINATION;
    }

    /**
     * General championship points table (per placing) for an event, or null when the event has no tier.
     * The first case-insensitive name match selects the tier. Nonempty overrides
     * replace individual keys; unknown events start from a zero-valued default tier.
     *
     * @param  array<string, int>|null  $overrides
     * @return array<string, int>|null
     */
    public static function generalPointsTable(string $eventName, ?array $overrides = null): ?array
    {
        $tierName = null;
        foreach (self::EVENT_TIERS as $key => $tier) {
            if (stripos($eventName, $key) !== false) {
                $tierName = $tier;
                break;
            }
        }

        $defaults = match ($tierName) {
            'TIER_25' => self::TIER_25,
            'TIER_20' => self::TIER_20,
            'TIER_8' => self::TIER_8,
            'TIER_PAGEANT' => self::TIER_PAGEANT,
            'TIER_5' => self::TIER_5,
            default => null,
        };

        if ($overrides === null || $overrides === []) {
            return $defaults;
        }

        return array_replace($defaults ?? array_fill_keys(array_keys(self::TIER_5), 0), $overrides);
    }

    /**
     * Get general championship points awarded for a given placement.
     * Ranks beyond named podium places receive participation points. Callers decide
     * whether a participant actually competed or whether a result is final enough to count.
     *
     * @param  array<string, int>|null  $overrides
     */
    public static function getGeneralPoints(string $eventName, int $rank, ?array $overrides = null): int
    {
        $table = self::generalPointsTable($eventName, $overrides);

        if ($table === null) {
            return 0;
        }

        return match ($rank) {
            1 => $table['champion'],
            2 => $table['first_runner_up'],
            3 => $table['second_runner_up'],
            4 => $table['third_runner_up'] ?? $table['participation'],
            5 => $table['fourth_runner_up'] ?? $table['participation'],
            default => $table['participation'],
        };
    }

    /**
     * @param  array<string, int>|null  $overrides
     * @return array{placement_points: array<string, int>|null, default_placement_points: array<string, int>, effective_placement_points: array<string, int>}
     */
    public static function placementPointsData(string $eventName, ?array $overrides): array
    {
        $defaults = self::generalPointsTable($eventName) ?? array_fill_keys(array_keys(self::TIER_5), 0);

        return [
            'placement_points' => $overrides,
            'default_placement_points' => $defaults,
            'effective_placement_points' => self::generalPointsTable($eventName, $overrides) ?? $defaults,
        ];
    }

    /**
     * @param  array<string, int>|null  $points
     * @return list<array{label: string, points: int}>
     */
    public static function placementPointsRows(?array $points): array
    {
        $labels = [
            'champion' => 'Champion',
            'first_runner_up' => '1st Runner-Up',
            'second_runner_up' => '2nd Runner-Up',
            'third_runner_up' => '3rd Runner-Up',
            'fourth_runner_up' => '4th Runner-Up',
            'participation' => 'Participation',
        ];

        return collect($labels)
            ->filter(fn (string $label, string $key): bool => array_key_exists($key, $points ?? []))
            ->map(fn (string $label, string $key): array => ['label' => $label, 'points' => $points[$key]])
            ->values()->all();
    }

    /**
     * Student-safe description of a cultural contest: category, participants, rule highlights and points table.
     * Judging criteria, weights and deductions are intentionally excluded.
     *
     * @return array{
     *     category: string|null,
     *     participants: array<string, int>|null,
     *     info: list<array{label: string, value: string}>,
     *     points_table: list<array{label: string, points: int}>
     * }
     */
    public static function culturalContestInfo(string $culturalType): array
    {
        $spec = self::culturalEventSpecs()[$culturalType] ?? null;

        $labels = [
            'duration' => 'Duration',
            'prep_time' => 'Preparation time',
            'delivery_time' => 'Delivery time',
            'word_limit' => 'Word limit',
            'attire' => 'Attire',
            'theme' => 'Theme',
            'subject' => 'Subject',
            'topics' => 'Topics',
            'format' => 'Format',
            'style' => 'Style',
            'rounds' => 'Rounds',
            'disciplines' => 'Disciplines',
            'repertoire' => 'Repertoire',
            'accompaniment' => 'Accompaniment',
            'instruments' => 'Instruments',
            'music' => 'Music',
            'materials' => 'Materials',
            'props' => 'Props',
            'staging' => 'Staging',
            'venue_rule' => 'Venue rules',
            'copies' => 'Copies',
            'mandatory' => 'Mandatory',
            'stunt_limits' => 'Stunt limits',
            'prohibited' => 'Restrictions',
        ];

        $info = [];
        foreach ($labels as $key => $label) {
            $value = self::stringifySpecValue($spec[$key] ?? null);

            if ($value !== null) {
                $info[] = ['label' => $label, 'value' => $value];
            }
        }

        $pointLabels = [
            'champion' => 'Champion',
            'first_runner_up' => '1st Runner-up',
            'second_runner_up' => '2nd Runner-up',
            'third_runner_up' => '3rd Runner-up',
            'fourth_runner_up' => '4th Runner-up',
            'participation' => 'Participation',
        ];

        $pointsTable = [];
        foreach (self::generalPointsTable($culturalType) ?? [] as $key => $points) {
            $pointsTable[] = ['label' => $pointLabels[$key] ?? $key, 'points' => $points];
        }

        return [
            'category' => $spec['category'] ?? null,
            'participants' => $spec['participants'] ?? null,
            'info' => $info,
            'points_table' => $pointsTable,
        ];
    }

    private static function stringifySpecValue(mixed $value): ?string
    {
        if (is_bool($value) || $value === null || $value === '' || $value === []) {
            return null;
        }

        if (is_scalar($value)) {
            return (string) $value;
        }

        if (! is_array($value)) {
            return null;
        }

        $parts = [];
        foreach ($value as $key => $item) {
            $text = self::stringifySpecValue($item);

            if ($text === null) {
                continue;
            }

            $parts[] = is_string($key) ? str_replace('_', ' ', $key).': '.$text : $text;
        }

        return $parts === [] ? null : implode(is_string(array_key_first($value)) ? '; ' : ', ', $parts);
    }

    /**
     * Official Sports Templates based on the 2025 CSPC Intramurals Proposal.
     *
     * @return list<array{sport_type: string, format: string, bracket_format: string, has_third_place_match: bool, allow_draws: bool, match_duration_minutes: int, min_players: int, max_players: int, student_coaches: int, faculty_coaches: int, default_venue: string}>
     */
    public static function getOfficialSportsTemplates(): array
    {
        return [
            // Basketball
            [
                'sport_type' => "Basketball (Men's)",
                'format' => 'team',
                'bracket_format' => 'double_elimination',
                'has_third_place_match' => false,
                'allow_draws' => false,
                'match_duration_minutes' => 40,
                'min_players' => 5,
                'max_players' => 15,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'CSPC Gymnasium',
            ],
            [
                'sport_type' => "Basketball (Women's)",
                'format' => 'team',
                'bracket_format' => 'double_elimination',
                'has_third_place_match' => false,
                'allow_draws' => false,
                'match_duration_minutes' => 40,
                'min_players' => 5,
                'max_players' => 15,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'CSPC Gymnasium',
            ],
            // Volleyball
            [
                'sport_type' => "Volleyball (Men's)",
                'format' => 'team',
                'bracket_format' => 'single_elimination',
                'has_third_place_match' => true,
                'allow_draws' => false,
                'match_duration_minutes' => 60,
                'min_players' => 6,
                'max_players' => 15,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'CSPC Gymnasium',
            ],
            [
                'sport_type' => "Volleyball (Women's)",
                'format' => 'team',
                'bracket_format' => 'single_elimination',
                'has_third_place_match' => true,
                'allow_draws' => false,
                'match_duration_minutes' => 60,
                'min_players' => 6,
                'max_players' => 15,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'CSPC Gymnasium',
            ],
            // Sepak Takraw
            [
                'sport_type' => "Sepak Takraw (Men's)",
                'format' => 'team',
                'bracket_format' => 'single_elimination',
                'has_third_place_match' => true,
                'allow_draws' => false,
                'match_duration_minutes' => 45,
                'min_players' => 3,
                'max_players' => 4,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'CSPC Takraw Court',
            ],
            // Badminton: one team tie per gender (Singles, Doubles, Singles)
            [
                'sport_type' => "Badminton (Men's)",
                'format' => 'team',
                'bracket_format' => 'double_elimination',
                'has_third_place_match' => false,
                'allow_draws' => false,
                'match_duration_minutes' => 45,
                'min_players' => 4,
                'max_players' => 4,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'CSPC Gymnasium',
            ],
            [
                'sport_type' => "Badminton (Women's)",
                'format' => 'team',
                'bracket_format' => 'double_elimination',
                'has_third_place_match' => false,
                'allow_draws' => false,
                'match_duration_minutes' => 45,
                'min_players' => 4,
                'max_players' => 4,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'CSPC Gymnasium',
            ],
            // Table Tennis: one team tie per gender
            [
                'sport_type' => "Table Tennis (Men's)",
                'format' => 'team',
                'bracket_format' => 'double_elimination',
                'has_third_place_match' => false,
                'allow_draws' => false,
                'match_duration_minutes' => 30,
                'min_players' => 4,
                'max_players' => 4,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'CSPC Duran Hall',
            ],
            [
                'sport_type' => "Table Tennis (Women's)",
                'format' => 'team',
                'bracket_format' => 'double_elimination',
                'has_third_place_match' => false,
                'allow_draws' => false,
                'match_duration_minutes' => 30,
                'min_players' => 4,
                'max_players' => 4,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'CSPC Duran Hall',
            ],
            // Lawn Tennis: one team tie per gender
            [
                'sport_type' => "Lawn Tennis (Men's)",
                'format' => 'team',
                'bracket_format' => 'double_elimination',
                'has_third_place_match' => false,
                'allow_draws' => false,
                'match_duration_minutes' => 60,
                'min_players' => 4,
                'max_players' => 4,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'NCPS',
            ],
            [
                'sport_type' => "Lawn Tennis (Women's)",
                'format' => 'team',
                'bracket_format' => 'double_elimination',
                'has_third_place_match' => false,
                'allow_draws' => false,
                'match_duration_minutes' => 60,
                'min_players' => 4,
                'max_players' => 4,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'NCPS',
            ],
            // Chess
            [
                'sport_type' => "Chess (Men's)",
                'format' => 'team',
                'bracket_format' => 'round_robin',
                'has_third_place_match' => false,
                'allow_draws' => true,
                'win_points' => 2,
                'draw_points' => 1,
                'loss_points' => 0,
                'tie_breakers' => self::CHESS_TIE_BREAKERS,
                'match_duration_minutes' => 60,
                'min_players' => 4,
                'max_players' => 4,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'CSPC Library',
            ],
            [
                'sport_type' => "Chess (Women's)",
                'format' => 'team',
                'bracket_format' => 'round_robin',
                'has_third_place_match' => false,
                'allow_draws' => true,
                'win_points' => 2,
                'draw_points' => 1,
                'loss_points' => 0,
                'tie_breakers' => self::CHESS_TIE_BREAKERS,
                'match_duration_minutes' => 60,
                'min_players' => 4,
                'max_players' => 4,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'CSPC Library',
            ],
            // Taekwondo
            [
                'sport_type' => "Taekwondo (Men's)",
                'format' => 'individual',
                'bracket_format' => 'single_elimination',
                'has_third_place_match' => true,
                'allow_draws' => false,
                'match_duration_minutes' => 30,
                'min_players' => 1,
                'max_players' => 8,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'Acad. Building III Ground Floor',
            ],
            [
                'sport_type' => "Taekwondo (Women's)",
                'format' => 'individual',
                'bracket_format' => 'single_elimination',
                'has_third_place_match' => true,
                'allow_draws' => false,
                'match_duration_minutes' => 30,
                'min_players' => 1,
                'max_players' => 8,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'Acad. Building III Ground Floor',
            ],
            // Arnis
            [
                'sport_type' => "Arnis (Men's)",
                'format' => 'individual',
                'bracket_format' => 'single_elimination',
                'has_third_place_match' => true,
                'allow_draws' => false,
                'match_duration_minutes' => 20,
                'min_players' => 1,
                'max_players' => 6,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'Acad. Building III Ground Floor',
            ],
            [
                'sport_type' => "Arnis (Women's)",
                'format' => 'individual',
                'bracket_format' => 'single_elimination',
                'has_third_place_match' => true,
                'allow_draws' => false,
                'match_duration_minutes' => 20,
                'min_players' => 1,
                'max_players' => 6,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'Acad. Building III Ground Floor',
            ],
            // Athletics
            [
                'sport_type' => "Athletics (Men's)",
                'format' => 'individual',
                'bracket_format' => 'single_elimination',
                'has_third_place_match' => true,
                'allow_draws' => false,
                'match_duration_minutes' => 30,
                'min_players' => 1,
                'max_players' => 10,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'NCPS Oval',
            ],
            [
                'sport_type' => "Athletics (Women's)",
                'format' => 'individual',
                'bracket_format' => 'single_elimination',
                'has_third_place_match' => true,
                'allow_draws' => false,
                'match_duration_minutes' => 30,
                'min_players' => 1,
                'max_players' => 10,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
                'default_venue' => 'NCPS Oval',
            ],
            // E-Games
            [
                'sport_type' => 'E-Games (Mobile Legends: Bang Bang)',
                'format' => 'team',
                'bracket_format' => 'single_elimination',
                'has_third_place_match' => true,
                'allow_draws' => false,
                'match_duration_minutes' => 45,
                'min_players' => 5,
                'max_players' => 6,
                'student_coaches' => 1,
                'faculty_coaches' => 1,
                'default_venue' => 'CSPC Pearl Function Hall',
            ],
            [
                'sport_type' => 'E-Games (Call of Duty: Mobile)',
                'format' => 'team',
                'bracket_format' => 'single_elimination',
                'has_third_place_match' => true,
                'allow_draws' => false,
                'match_duration_minutes' => 45,
                'min_players' => 5,
                'max_players' => 6,
                'student_coaches' => 1,
                'faculty_coaches' => 1,
                'default_venue' => 'CSPC Pearl Function Hall',
            ],
        ];
    }

    /**
     * Get official participant limits for a sport type.
     *
     * @return array{min_players: int, max_players: int, student_coaches: int, faculty_coaches: int}
     */
    public static function getSportParticipantLimits(string $sportType): array
    {
        // 1. Exact match against official templates
        foreach (self::getOfficialSportsTemplates() as $template) {
            if (strcasecmp($sportType, $template['sport_type']) === 0) {
                return [
                    'min_players' => $template['min_players'],
                    'max_players' => $template['max_players'],
                    'student_coaches' => $template['student_coaches'],
                    'faculty_coaches' => $template['faculty_coaches'],
                ];
            }
        }

        $lower = strtolower($sportType);

        // 2. SDS sport checks for Singles vs Doubles
        $isSdsSport = str_contains($lower, 'badminton') || str_contains($lower, 'table tennis') || str_contains($lower, 'lawn tennis');
        if ($isSdsSport) {
            if (str_contains($lower, 'singles')) {
                return [
                    'min_players' => 1,
                    'max_players' => 2,
                    'student_coaches' => 1,
                    'faculty_coaches' => 2,
                ];
            }
            if (str_contains($lower, 'doubles')) {
                return [
                    'min_players' => 2,
                    'max_players' => 3,
                    'student_coaches' => 1,
                    'faculty_coaches' => 2,
                ];
            }

            // Legacy combined SDS team event
            return [
                'min_players' => 4,
                'max_players' => 4,
                'student_coaches' => 1,
                'faculty_coaches' => 2,
            ];
        }

        // 3. Normalized / base matching for other sports (Basketball, Volleyball, etc.)
        $normalized = trim((string) preg_replace('/\s*\((Men\'?s?|Women\'?s?|Mixed.*?)\)/i', '', $sportType));

        foreach (self::getOfficialSportsTemplates() as $template) {
            $templateBase = trim((string) preg_replace('/\s*\((Men\'?s?|Women\'?s?|Mixed.*?)\)/i', '', $template['sport_type']));

            if (strcasecmp($normalized, $templateBase) === 0 || stripos($sportType, $templateBase) !== false) {
                return [
                    'min_players' => $template['min_players'],
                    'max_players' => $template['max_players'],
                    'student_coaches' => $template['student_coaches'],
                    'faculty_coaches' => $template['faculty_coaches'],
                ];
            }
        }

        return [
            'min_players' => 1,
            'max_players' => 20,
            'student_coaches' => 1,
            'faculty_coaches' => 2,
        ];
    }

    /**
     * Official Cultural Event Templates based on the 2025 CSPC Intramurals Proposal.
     *
     * @return list<array{cultural_type: string, default_venue: string}>
     */
    public static function getOfficialCulturalTemplates(): array
    {
        return [
            ['cultural_type' => 'Extemporaneous Speaking', 'default_venue' => 'CSPC Auditorium'],
            ['cultural_type' => 'Dagliang Talumpati', 'default_venue' => 'CSPC Auditorium'],
            ['cultural_type' => 'Story Telling', 'default_venue' => 'CSPC Auditorium'],
            ['cultural_type' => 'Pagkwekwento', 'default_venue' => 'CSPC Auditorium'],
            ['cultural_type' => 'Essay Writing', 'default_venue' => 'CSPC Computer Laboratory'],
            ['cultural_type' => 'Pagsulat ng Sanaysay', 'default_venue' => 'CSPC Computer Laboratory'],
            ['cultural_type' => 'Radio Drama', 'default_venue' => 'CSPC Auditorium'],
            ['cultural_type' => 'Pop Solo', 'default_venue' => 'CSPC Auditorium'],
            ['cultural_type' => 'Vocal Solo (Kundiman)', 'default_venue' => 'CSPC Auditorium'],
            ['cultural_type' => 'Vocal Duet', 'default_venue' => 'CSPC Auditorium'],
            ['cultural_type' => 'Instrumental Solo (Bandurria)', 'default_venue' => 'CSPC Auditorium'],
            ['cultural_type' => 'Instrumental Solo (Piano/Keyboard)', 'default_venue' => 'CSPC Auditorium'],
            ['cultural_type' => 'Instrumental Solo (Classical Guitar)', 'default_venue' => 'CSPC Auditorium'],
            ['cultural_type' => 'Philippine Folk Dance', 'default_venue' => 'CSPC Gymnasium'],
            ['cultural_type' => 'Hip Hop Dance', 'default_venue' => 'CSPC Gymnasium'],
            ['cultural_type' => 'Contemporary Dance', 'default_venue' => 'CSPC Gymnasium'],
            ['cultural_type' => 'Dance Sports (Latin)', 'default_venue' => 'CSPC Gymnasium'],
            ['cultural_type' => 'Dance Sports (Standard)', 'default_venue' => 'CSPC Gymnasium'],
            ['cultural_type' => 'Dance Sports (Third Kind)', 'default_venue' => 'CSPC Gymnasium'],
            ['cultural_type' => 'Cheer Dance Competition', 'default_venue' => 'CSPC Gymnasium'],
            ['cultural_type' => 'Charcoal Rendering', 'default_venue' => 'CEA Drafting Room'],
            ['cultural_type' => 'Pencil Drawing', 'default_venue' => 'CEA Drafting Room'],
            ['cultural_type' => 'Painting', 'default_venue' => 'CEA Drafting Room'],
            ['cultural_type' => 'On-the-Spot Poster Making', 'default_venue' => 'CEA Drafting Room'],
            ['cultural_type' => 'Photography', 'default_venue' => 'CSPC Grounds'],
            ['cultural_type' => 'Academic Contest / Quiz Bowl', 'default_venue' => 'CSPC Pearl Function Hall'],
            ['cultural_type' => 'Mr. and Ms. Intramurals', 'default_venue' => 'CSPC Grounds'],
        ];
    }

    /**
     * Official Socio-Cultural and Special Events Definitions with exact rubrics.
     */
    public static function culturalEventSpecs(): array
    {
        $specs = [
            'Extemporaneous Speech / Dagliang Talumpati' => [
                'category' => 'Literary',
                'participants' => ['student' => 1, 'student_coach' => 2, 'faculty_coach' => 4],
                'prep_time' => '4 minutes',
                'delivery_time' => '4 minutes',
                'attire' => 'School Uniform',
                'prohibited' => 'Sound effects and props are not allowed.',
                'general_tier' => 'TIER_5',
                'criteria' => [
                    ['name' => 'Content, clear organization', 'weight' => 35],
                    ['name' => 'Delivery', 'weight' => 35],
                    ['name' => 'Pronunciation, enunciation, diction', 'weight' => 20],
                    ['name' => 'Stage presence (eye contact, poise, personality)', 'weight' => 10],
                ],
                'deductions' => [],
            ],
            'Story Telling / Pagkukwento' => [
                'category' => 'Literary',
                'participants' => ['student' => 1, 'student_coach' => 2, 'faculty_coach' => 4],
                'prep_time' => 'Drawn 5 minutes after ongoing speaker begins',
                'delivery_time' => '5 to 7 minutes',
                'attire' => 'School Uniform',
                'prohibited' => 'No recorded sound effects, microphone, background, or props allowed.',
                'general_tier' => 'TIER_5',
                'criteria' => [
                    ['name' => 'Content, clear organization', 'weight' => 35],
                    ['name' => 'Delivery', 'weight' => 35],
                    ['name' => 'Pronunciation, enunciation, diction', 'weight' => 20],
                    ['name' => 'Stage presence (eye contact, poise, personality)', 'weight' => 10],
                ],
                'deductions' => [
                    'rule' => 'One (1) point deducted for every 30 seconds of undertime or overtime.',
                    'rate_per_30s' => 1.0,
                    'min_seconds' => 300,
                    'max_seconds' => 420,
                ],
            ],
            'Essay Writing / Pagsulat ng Sanaysay' => [
                'category' => 'Literary',
                'participants' => ['student' => 1, 'student_coach' => 2, 'faculty_coach' => 4],
                'duration' => '1.5 hours',
                'word_limit' => '600 to 800 words',
                'format' => 'Times New Roman 12, 1.5 spacing, 1 inch margin, 8.5x11 in short bond',
                'venue_rule' => 'Held in computer laboratory. No printed materials or electronic storage devices.',
                'general_tier' => 'TIER_5',
                'criteria' => [
                    ['name' => 'Content and Relevance', 'weight' => 30],
                    ['name' => 'Organization and Structure', 'weight' => 25],
                    ['name' => 'Creativity and Originality', 'weight' => 20],
                    ['name' => 'Grammar and Mechanics', 'weight' => 10],
                    ['name' => 'Impact and Persuasiveness', 'weight' => 10],
                ],
                'deductions' => [
                    'rule' => 'Deduction of two (2) points when words are less than 600 or more than 800.',
                    'word_count_penalty' => 2.0,
                    'min_words' => 600,
                    'max_words' => 800,
                ],
                'confirmation_required' => 'The printed criteria total 95% although the proposal states a 100% total.',
            ],
            'Radio Drama' => [
                'category' => 'Literary',
                'participants' => ['student' => 5, 'student_coach' => 2, 'faculty_coach' => 4],
                'theme' => 'RESILIENCE',
                'delivery_time' => '5 to 7 minutes (3 minutes setup)',
                'staging' => 'Performance behind curtain. Voices not seen by judges.',
                'copies' => '3 typed double-spaced copies submitted early.',
                'general_tier' => 'TIER_20',
                'criteria' => [
                    ['name' => 'Radio Drama Script (Theme 10, Characters 10, Flow/Continuity 10)', 'weight' => 30],
                    ['name' => 'Technical Quality (Sounds 10, Smoothness 10, Precision/Timing 10)', 'weight' => 30],
                    ['name' => 'Vocal Quality (Flexibility 15, Creativity 15)', 'weight' => 30],
                    ['name' => 'Over-all Appeal (Dramatic effect 5, Rendering/Delivery 5)', 'weight' => 10],
                ],
                'deductions' => [
                    'rule' => 'Five (5) point deduction for any portion of thirty (30) second increments outside 5-7 minutes.',
                    'rate_per_30s' => 5.0,
                    'min_seconds' => 300,
                    'max_seconds' => 420,
                ],
            ],
            'Pop Solo' => [
                'category' => 'Musical',
                'participants' => ['student' => 1, 'student_coach' => 3, 'faculty_coach' => 4],
                'repertoire' => 'Straight published Original Pilipino Music (OPM). No revival/foreign adaptations.',
                'accompaniment' => 'Minus one tape or CD. Multiplex prohibited.',
                'delivery_time' => '3 to 7 minutes',
                'general_tier' => 'TIER_5',
                'criteria' => [
                    ['name' => 'Tone Quality (Vocal Technique/Intonation)', 'weight' => 40],
                    ['name' => 'Musicianship (Dynamic nuances, interpretation, intonation, diction)', 'weight' => 40],
                    ['name' => 'Deportment', 'weight' => 20],
                ],
                'deductions' => [],
            ],
            'Vocal Solo (Kundiman)' => [
                'category' => 'Musical',
                'participants' => ['student' => 1, 'student_coach' => 3, 'faculty_coach' => 4],
                'repertoire' => 'Straight Kundiman. Transposition is NOT allowed.',
                'accompaniment' => 'Live/multiplex accompaniment required (Piano). 3 photocopies submitted.',
                'delivery_time' => '3 to 7 minutes',
                'general_tier' => 'TIER_5',
                'criteria' => [
                    ['name' => 'Tone quality (Vocal Technique/Intonation)', 'weight' => 40],
                    ['name' => 'Musicianship (Dynamic nuances, interpretation, intonation, diction)', 'weight' => 40],
                    ['name' => 'Deportment', 'weight' => 20],
                ],
                'deductions' => [],
            ],
            'Vocal Duet' => [
                'category' => 'Musical',
                'participants' => ['student' => 2, 'student_coach' => 3, 'faculty_coach' => 4],
                'repertoire' => 'Straight published OPM in any language. Two (2) voice parts.',
                'accompaniment' => 'Minus one tape or CD. Multiplex prohibited.',
                'delivery_time' => '3 to 7 minutes',
                'general_tier' => 'TIER_8',
                'criteria' => [
                    ['name' => 'Tone quality / Vocal technique', 'weight' => 30],
                    ['name' => 'Blending / Harmony', 'weight' => 30],
                    ['name' => 'Musicianship (Interpretation, Dynamic Phrasing, diction)', 'weight' => 30],
                    ['name' => 'Deportment', 'weight' => 10],
                ],
                'deductions' => [],
            ],
            'Instrumental Solo' => [
                'category' => 'Musical',
                'participants' => ['student' => 3, 'student_coach' => 3, 'faculty_coach' => 4],
                'instruments' => 'Bandurria, Piano/Keyboard, Classical Guitar (nylon string)',
                'accompaniment' => 'No back-up, accompaniment, or background music allowed.',
                'delivery_time' => '3 to 5 minutes',
                'general_tier' => 'TIER_5',
                'criteria' => [
                    ['name' => 'Technique (Clarity of tone, Intonation)', 'weight' => 30],
                    ['name' => 'Mastery of piece', 'weight' => 30],
                    ['name' => 'Interpretation / Expression', 'weight' => 30],
                    ['name' => 'Stage deportment', 'weight' => 10],
                ],
                'deductions' => [],
            ],
            'Philippine Folk Dance' => [
                'category' => 'Dance',
                'participants' => ['student' => 8, 'student_coach' => 4, 'faculty_coach' => 4],
                'repertoire' => 'Maria Clara Suite / Western Influence Dance from published literature. Max 8 dancers.',
                'music' => 'Recorded tape/CD prescribed by literature. Live accompaniment not allowed.',
                'general_tier' => 'TIER_20',
                'criteria' => [
                    ['name' => 'Performance (Skill and Mastery of the Dance)', 'weight' => 40],
                    ['name' => 'Interpretation (Correct interpretation, no arrangement of figures)', 'weight' => 30],
                    ['name' => 'Costume, Music and Equipment', 'weight' => 20],
                    ['name' => 'Overall impact', 'weight' => 10],
                ],
                'deductions' => [],
            ],
            'Hip Hop Dance' => [
                'category' => 'Dance',
                'participants' => ['student' => 10, 'min_student' => 6, 'student_coach' => 4, 'faculty_coach' => 4],
                'duration' => '3 to 5 minutes',
                'prohibited' => 'No aerial skills. No props or backdrop allowed.',
                'general_tier' => 'TIER_20',
                'criteria' => [
                    ['name' => 'Choreography', 'weight' => 20],
                    ['name' => 'Rhythm and Timing', 'weight' => 20],
                    ['name' => 'Costume', 'weight' => 10],
                    ['name' => 'Technique', 'weight' => 25],
                    ['name' => 'Performance', 'weight' => 25],
                ],
                'deductions' => [],
            ],
            'Contemporary Dance' => [
                'category' => 'Dance',
                'participants' => ['student' => 8, 'min_student' => 6, 'student_coach' => 4, 'faculty_coach' => 4],
                'duration' => '3 to 5 minutes',
                'props' => 'Hand props allowed (pole max 3m). Sets/risers/backdrops NOT allowed.',
                'prohibited' => 'Real fighting weapons, liquids (blood/oil/water), fire/candles, breaking glass/pots, nudity.',
                'general_tier' => 'TIER_20',
                'criteria' => [
                    ['name' => 'Choreography / Composition', 'weight' => 30],
                    ['name' => 'Performance', 'weight' => 30],
                    ['name' => 'Technique', 'weight' => 20],
                    ['name' => 'Over-all impact', 'weight' => 20],
                ],
                'deductions' => [],
            ],
            'Dance Sports' => [
                'category' => 'Dance',
                'participants' => ['student' => 6, 'student_coach' => 4, 'faculty_coach' => 4],
                'disciplines' => 'Latin (Cha cha cha, Rumba, Jive), Standard (Waltz, Tango, Quickstep), Third Kind',
                'format' => 'Marathon dance',
                'general_tier' => 'TIER_8',
                'criteria' => [
                    ['name' => 'Floor craft', 'weight' => 15],
                    ['name' => 'Timing and basic rhythm', 'weight' => 15],
                    ['name' => 'Body Lines', 'weight' => 15],
                    ['name' => 'Movement', 'weight' => 15],
                    ['name' => 'Rhythmic interpretation', 'weight' => 15],
                    ['name' => 'Footwork', 'weight' => 15],
                    ['name' => 'Dance Characterization', 'weight' => 10],
                ],
                'deductions' => [],
                'confirmation_required' => 'The proposal lists criteria but does not print their weights.',
            ],
            'Cheer Dance Competition' => [
                'category' => 'Special Events',
                'participants' => ['student' => 30, 'min_student' => 25, 'student_coach' => 2, 'faculty_coach' => 3],
                'duration' => '4 to 5 minutes',
                'mandatory' => 'Mandatory Cheer integrated into routine. Spotters required.',
                'stunt_limits' => 'Only moves/stunts/tosses/pyramids up to second level allowed.',
                'prohibited' => 'Mini trampolines, springboards, pyro/fire, height-increasing apparatus.',
                'general_tier' => null,
                'criteria' => [
                    ['name' => 'Choreography & Synchronization', 'weight' => 30],
                    ['name' => 'Overall relevance to the theme', 'weight' => 25],
                    ['name' => 'Cheers and Music', 'weight' => 15],
                    ['name' => 'Costume and Props', 'weight' => 15],
                    ['name' => 'Overall impact', 'weight' => 15],
                ],
                'deductions' => [
                    'undertime_penalty' => 2.0,
                    'time_penalty_rate_per_30s' => 1.0,
                    'stunt_level_violation_penalty' => 5.0,
                    'min_seconds' => 240,
                    'max_seconds' => 300,
                ],
                'confirmation_required' => 'The overall-impact criterion weight and general placing-points tier are not printed in the proposal.',
            ],
            'Charcoal Rendering' => [
                'category' => 'Visual Arts',
                'participants' => ['student' => 1, 'student_coach' => 2, 'faculty_coach' => 4],
                'duration' => '4 hours',
                'materials' => '15"x20" master illustration board provided by host. Pantograph, airbrush, ruler prohibited.',
                'subject' => 'Portrait picture decided by headmaster.',
                'general_tier' => 'TIER_5',
                'criteria' => [
                    ['name' => 'Concept (Objective/Intent, Similarity/Likeness)', 'weight' => 35],
                    ['name' => 'Techniques (Mastery of Specific Skills and Utilization of Media)', 'weight' => 35],
                    ['name' => 'Composition (Organization of Visual Space)', 'weight' => 30],
                ],
                'deductions' => [],
            ],
            'Pencil Drawing' => [
                'category' => 'Visual Arts',
                'participants' => ['student' => 1, 'student_coach' => 2, 'faculty_coach' => 4],
                'duration' => '4 hours',
                'materials' => '15"x20" board. Steadler/Rotring pencil (2H/3H, B/2B, 5B/6B). Smudging is NOT allowed.',
                'subject' => 'Subject decided by headmaster.',
                'general_tier' => 'TIER_5',
                'criteria' => [
                    ['name' => 'Concept (Objective/Intent, Similarity/Likeness)', 'weight' => 35],
                    ['name' => 'Techniques (Mastery and Utilization of Media)', 'weight' => 35],
                    ['name' => 'Composition (Organization of Visual Space)', 'weight' => 30],
                ],
                'deductions' => [],
            ],
            'Painting' => [
                'category' => 'Visual Arts',
                'participants' => ['student' => 1, 'student_coach' => 2, 'faculty_coach' => 4],
                'duration' => '4 hours',
                'materials' => '17"x20" canvas provided by host. Water-based acrylic paint (red, blue, yellow, black, white).',
                'style' => 'Naturalistic style.',
                'general_tier' => 'TIER_5',
                'criteria' => [
                    ['name' => 'Concept (Objective/Intent, Similarity/Likeness)', 'weight' => 35],
                    ['name' => 'Techniques (Mastery of Specific Skills and Utilization of Media)', 'weight' => 35],
                    ['name' => 'Composition (Organization of Visual Space)', 'weight' => 30],
                ],
                'deductions' => [],
            ],
            'On-the-Spot Poster Making' => [
                'category' => 'Visual Arts',
                'participants' => ['student' => 1, 'student_coach' => 2, 'faculty_coach' => 4],
                'duration' => '3 hours',
                'materials' => '17"x20" master illustration board provided. Oil paste soft provided.',
                'theme' => 'Theme provided by organizer/headmaster.',
                'general_tier' => 'TIER_5',
                'criteria' => [
                    ['name' => 'Concept (Objective/Intent, Similarity/Likeness)', 'weight' => 35],
                    ['name' => 'Techniques (Mastery and Utilization of Media)', 'weight' => 35],
                    ['name' => 'Composition (Organization of Visual Space)', 'weight' => 30],
                ],
                'deductions' => [],
            ],
            'Photography' => [
                'category' => 'Visual Arts',
                'participants' => ['student' => 1, 'student_coach' => 2, 'faculty_coach' => 4],
                'duration' => '30 min shooting, 1 hour editing/printing',
                'materials' => 'Own digital camera, laptop for editing. Printed on A4 size photo paper provided.',
                'general_tier' => 'TIER_5',
                'criteria' => [
                    ['name' => 'Concept (Objective/Intent, Similarity or Likeness)', 'weight' => 35],
                    ['name' => 'Techniques (Mastery of Specific Skills and Utilization of Media)', 'weight' => 35],
                    ['name' => 'Composition (Organization of Visual Space)', 'weight' => 30],
                ],
                'deductions' => [],
            ],
            'Academic Contest / Quiz Bowl' => [
                'category' => 'Special Events',
                'participants' => ['student' => 5, 'student_coach' => 2, 'faculty_coach' => 2],
                'rounds' => [
                    ['name' => 'Easy', 'points' => 1, 'time_seconds' => 20, 'questions' => 5],
                    ['name' => 'Average', 'points' => 3, 'time_seconds' => 40, 'questions' => 5],
                    ['name' => 'Difficult', 'points' => 5, 'time_seconds' => 60, 'questions' => 5],
                    ['name' => 'Clincher', 'points' => 7, 'time_seconds' => 80, 'questions' => 5],
                ],
                'topics' => 'General Knowledge, Current Events, Science and Mathematics, English/Filipino, History',
                'general_tier' => 'TIER_20',
                'criteria' => [
                    ['name' => 'Quiz Score Total', 'weight' => 100],
                ],
                'deductions' => [],
            ],
        ];

        $specs['Extemporaneous Speaking'] = $specs['Extemporaneous Speech / Dagliang Talumpati'];
        $specs['Dagliang Talumpati'] = $specs['Extemporaneous Speech / Dagliang Talumpati'];
        $specs['Story Telling'] = $specs['Story Telling / Pagkukwento'];
        $specs['Pagkwekwento'] = $specs['Story Telling / Pagkukwento'];
        $specs['Essay Writing'] = $specs['Essay Writing / Pagsulat ng Sanaysay'];
        $specs['Pagsulat ng Sanaysay'] = [
            ...$specs['Essay Writing / Pagsulat ng Sanaysay'],
            'confirmation_required' => 'The proposal applies English-only essay instructions to the combined English/Filipino section.',
        ];
        $specs['Cheerdance'] = $specs['Cheer Dance Competition'];
        foreach ([
            'Dance Sports (Latin)' => 'Latin (Cha cha cha, Rumba, Jive)',
            'Dance Sports (Standard)' => 'Standard (Waltz, Tango, Quickstep)',
            'Dance Sports (Third Kind)' => 'Third Kind',
        ] as $danceType => $disciplines) {
            $specs[$danceType] = [
                ...$specs['Dance Sports'],
                'disciplines' => $disciplines,
            ];
        }
        foreach ([
            'Instrumental Solo (Bandurria)',
            'Instrumental Solo (Piano/Keyboard)',
            'Instrumental Solo (Classical Guitar)',
        ] as $instrumentalType) {
            $specs[$instrumentalType] = [
                ...$specs['Instrumental Solo'],
                'participants' => ['student' => 1, 'student_coach' => 3, 'faculty_coach' => 4],
            ];
        }
        $specs['Instrumental Solo (Bandurria)']['confirmation_required'] = 'The approved proposal does not print a duration for Bandurria.';
        $specs['Mr. and Ms. Intramurals'] = [
            'category' => 'Special Events',
            'participants' => ['student' => 4, 'student_coach' => 2, 'faculty_coach' => 4],
            'general_tier' => 'TIER_PAGEANT',
            'criteria' => [],
            'deductions' => [],
            'confirmation_required' => 'The approved proposal does not include a pageant rubric.',
        ];

        return $specs;
    }

    /**
     * Official weight classes for a combat sport, limited to the template gender when the name includes one.
     *
     * @return list<string>
     */
    public static function weightDivisions(string $sportType): array
    {
        $lower = strtolower($sportType);
        $women = str_contains($lower, 'women');

        if (str_contains($lower, 'taekwondo')) {
            if ($women) {
                return self::TAEKWONDO_WEIGHTS_WOMEN;
            }

            if (str_contains($lower, 'men')) {
                return self::TAEKWONDO_WEIGHTS_MEN;
            }

            return [...self::TAEKWONDO_WEIGHTS_MEN, ...self::TAEKWONDO_WEIGHTS_WOMEN];
        }

        if (str_contains($lower, 'arnis')) {
            if ($women) {
                return self::ARNIS_WEIGHTS_WOMEN;
            }

            if (str_contains($lower, 'men')) {
                return self::ARNIS_WEIGHTS_MEN;
            }

            return [...self::ARNIS_WEIGHTS_MEN, ...self::ARNIS_WEIGHTS_WOMEN];
        }

        return [];
    }

    /**
     * Taekwondo and Arnis: individual weight-class brackets whose placings feed department sub-points.
     */
    public static function isCombatWeightSport(string $sportType): bool
    {
        $lower = strtolower($sportType);

        return str_contains($lower, 'taekwondo') || str_contains($lower, 'arnis');
    }

    /**
     * Sports whose participating roster is frozen per category (discipline or weight class) before play.
     */
    public static function usesRosterLock(string $sportType): bool
    {
        return self::isAthletics($sportType) || self::isCombatWeightSport($sportType);
    }

    /**
     * Every official weight class across Taekwondo and Arnis, men and women.
     *
     * @return list<string>
     */
    public static function allWeightDivisions(): array
    {
        return array_values(array_unique([
            ...self::TAEKWONDO_WEIGHTS_MEN,
            ...self::TAEKWONDO_WEIGHTS_WOMEN,
            ...self::ARNIS_WEIGHTS_MEN,
            ...self::ARNIS_WEIGHTS_WOMEN,
        ]));
    }

    public static function isSubpointSport(string $sportType): bool
    {
        $lower = strtolower($sportType);

        return str_contains($lower, 'taekwondo')
            || str_contains($lower, 'arnis')
            || str_contains($lower, 'athletics');
    }

    /**
     * Get official divisions or disciplines for a sport.
     *
     * @return list<string>
     */
    public static function divisionsForSport(string $sportType): array
    {
        $lower = strtolower($sportType);

        if (str_contains($lower, 'taekwondo') || str_contains($lower, 'arnis')) {
            return self::weightDivisions($sportType);
        }

        if (str_contains($lower, 'athletics')) {
            return array_keys(self::ATHLETICS_DISCIPLINES);
        }

        return [];
    }

    /**
     * Get sub-points awarded for a given division/discipline rank.
     */
    public static function subpointsForCategory(string $sportType, string $division, int $rank): int
    {
        $lower = strtolower($sportType);

        if (str_contains($lower, 'athletics')) {
            $isRelay = str_contains(strtolower($division), 'relay');
            $table = $isRelay ? self::SUBPOINTS_ATHLETICS_RELAY : self::SUBPOINTS_ATHLETICS_INDIVIDUAL;

            return match ($rank) {
                1 => $table['first'],
                2 => $table['second'],
                3 => $table['third'],
                default => $table['participation'],
            };
        }

        return match ($rank) {
            1 => self::SUBPOINTS_COMBAT_CATEGORY['first'],
            2 => self::SUBPOINTS_COMBAT_CATEGORY['second'],
            3 => self::SUBPOINTS_COMBAT_CATEGORY['third'],
            default => self::SUBPOINTS_COMBAT_CATEGORY['participation'],
        };
    }

    public static function isAthletics(string $sportType): bool
    {
        return str_contains(strtolower($sportType), 'athletics');
    }

    /**
     * A department racket match: Singles, Doubles, then Singles.
     */
    public static function isSdsTeamTie(string $sportType): bool
    {
        $lower = strtolower($sportType);
        $family = str_contains($lower, 'badminton')
            || str_contains($lower, 'table tennis')
            || str_contains($lower, 'lawn tennis');

        return $family
            && ! str_contains($lower, 'singles')
            && ! str_contains($lower, 'doubles');
    }

    public static function isRelayDiscipline(string $discipline): bool
    {
        return str_contains(strtolower($discipline), 'relay');
    }

    /**
     * Disciplines whose results are required before an athletics standing is complete.
     *
     * @return list<string>
     */
    public static function athleticsCoreDisciplines(): array
    {
        return array_values(array_diff(
            array_keys(self::ATHLETICS_DISCIPLINES),
            self::ATHLETICS_OPTIONAL_DISCIPLINES,
        ));
    }

    /**
     * Sub-points for one athlete or relay team in one discipline (Proposal Page 13).
     * Podium places earn 5/4/3 (relay 10/8/6); everyone else who competed earns participation points;
     * athletes who did not start earn nothing.
     */
    public static function athleticsSubpoints(string $discipline, ?int $place, string $status): int
    {
        if ($status === AthleticsResult::STATUS_DID_NOT_START) {
            return 0;
        }

        $table = self::isRelayDiscipline($discipline)
            ? self::SUBPOINTS_ATHLETICS_RELAY
            : self::SUBPOINTS_ATHLETICS_INDIVIDUAL;

        if ($status !== AthleticsResult::STATUS_FINISHED) {
            return $table['participation'];
        }

        return match ($place) {
            1 => $table['first'],
            2 => $table['second'],
            3 => $table['third'],
            default => $table['participation'],
        };
    }

    /**
     * Get rule text summary for any sport.
     */
    public static function getSportMechanics(string $sportType): array
    {
        $lower = strtolower($sportType);

        if (str_contains($lower, 'basketball')) {
            return [
                'title' => 'Basketball (FIBA & CSPC House Rules)',
                'format' => 'Single Elimination',
                'duration' => '4 quarters × 10 minutes',
                'clock_rule' => 'Running time for quarters 1 to 3 (except timeouts and free throws). Stop time in the 4th quarter on all dead ball situations.',
                'overtime' => '1st Overtime: extra 5 mins. 2nd Overtime: extra 3 mins. 3rd Overtime: sudden death (1st team to score wins).',
                'timeouts' => '30 seconds each.',
                'warm_up' => '5 minutes warm-up before match; 3 minutes to clear venue after match.',
                'bench' => 'Only registered players, 1 faculty coach, and 1 student coach in official uniform are allowed on the bench.',
            ];
        }

        if (str_contains($lower, 'volleyball')) {
            return [
                'title' => 'Volleyball (FIVB & CSPC House Rules)',
                'format' => 'Single Elimination',
                'sets' => 'Best of 3 sets: 1st and 2nd sets to 20 points; 3rd set to 15 points. First team to win 2 sets wins.',
                'court_switch' => 'In the 3rd set, teams switch courts after one team reaches 8 points.',
                'warm_up' => '5 minutes warm-up before match.',
                'default_rule' => 'Failure to gather six (6) eligible players after the 5-minute warm-up forfeits the game in favor of opponent.',
                'bench' => 'Players, head coach, assistant coach/trainer, and Dean allowed on bench in official team uniform.',
            ];
        }

        if (str_contains($lower, 'badminton')) {
            $isSingles = str_contains($lower, 'singles');
            $isDoubles = str_contains($lower, 'doubles');
            $subTitle = $isSingles ? ' (Singles)' : ($isDoubles ? ' (Doubles)' : '');

            return [
                'title' => 'Badminton'.$subTitle.' (BWF & CSPC House Rules)',
                'format' => 'Double Elimination',
                'order_of_play' => self::isSdsTeamTie($sportType)
                    ? 'The order of play is Singles, Doubles, Singles. The department that wins 2 rubbers wins the match, and the remaining rubber is not played.'
                    : 'Singles and Doubles are contested as separate events.',
                'scoring' => '21-point rally point system, best of 3 games. At 20-all, a side must lead by 2. At 29-all, the 30th point wins.',
                'entries' => self::isSdsTeamTie($sportType)
                    ? 'Two singles entries and one doubles pair. Each department enters 4 players.'
                    : ($isSingles
                        ? '1 singles entrant (plus optional reserve) per participating department.'
                        : '1 doubles pair (2 players plus optional reserve) per participating department.'),
                'substitutions' => 'No substitution allowed, especially after the draw of lots.',
                'succession' => 'Players must be in the venue at all times. Forfeit if not in court 5 minutes after the previous match.',
            ];
        }

        if (str_contains($lower, 'table tennis')) {
            $isSingles = str_contains($lower, 'singles');
            $isDoubles = str_contains($lower, 'doubles');
            $subTitle = $isSingles ? ' (Singles)' : ($isDoubles ? ' (Doubles)' : '');

            return [
                'title' => 'Table Tennis'.$subTitle.' (PATTA & CSPC House Rules)',
                'format' => 'Double Elimination',
                'order_of_play' => self::isSdsTeamTie($sportType)
                    ? 'The order of play is Singles, Doubles, Singles. The department that wins 2 rubbers wins the match, and the remaining rubber is not played.'
                    : 'Singles and Doubles are contested as separate events.',
                'scoring' => 'First to 11 points wins a set, and a side must lead by 2. First to 2 sets wins the rubber.',
                'entries' => self::isSdsTeamTie($sportType)
                    ? 'Two singles entries and one doubles pair. Each department enters 4 players.'
                    : ($isSingles
                        ? '1 singles entrant per participating department.'
                        : '1 doubles pair per participating department.'),
                'equipment' => 'Players must bring their own racquet/paddle.',
                'default_rule' => 'Player forfeited if not in playing court 5 minutes after previous match concludes.',
            ];
        }

        if (str_contains($lower, 'sepak takraw')) {
            return [
                'title' => 'Sepak Takraw (ISTAF 2024 & CSPC House Rules)',
                'format' => 'Single Elimination',
                'regu_size' => 'Regu event: minimum 3 players, maximum 4 players (1 regu of 3 players + 1 reserve). Fewer than 3 players disqualified.',
                'sets' => 'Best of 3 sets (2 out of 3) with 2-minute breaks between sets.',
                'scoring' => '15 points with minimum 2-point lead. At 14-all, first to 17 points or 2-point lead wins. 3rd set court switch at 8 points.',
                'substitutions' => '2 substitutions permitted per set.',
                'succession' => 'Teams must be in playing courts 15 minutes prior to match.',
            ];
        }

        if (str_contains($lower, 'lawn tennis')) {
            $isSingles = str_contains($lower, 'singles');
            $isDoubles = str_contains($lower, 'doubles');
            $subTitle = $isSingles ? ' (Singles)' : ($isDoubles ? ' (Doubles)' : '');

            return [
                'title' => 'Lawn Tennis'.$subTitle.' (CSPC House Rules)',
                'format' => 'Double Elimination',
                'order_of_play' => self::isSdsTeamTie($sportType)
                    ? 'The order of play is Singles, Doubles, Singles. The department that wins 2 rubbers wins the match, and the remaining rubber is not played.'
                    : 'Singles and Doubles are contested as separate events.',
                'scoring' => 'Straight eight games, no advantage and no tie-break. First to 8 games wins the rubber.',
                'entries' => self::isSdsTeamTie($sportType)
                    ? 'Two singles entries and one doubles pair. Each department enters 4 players.'
                    : ($isSingles
                        ? '1 singles entrant per participating department.'
                        : '1 doubles pair per participating department.'),
                'deuce_rule' => 'Deciding Point Receiver\'s Choice at 40-all: receiver chooses service court; next point wins game.',
                'defaulting' => 'Succession of games: 15 minutes plus 5 minutes grace period (20 minutes total defaulting time).',
            ];
        }

        if (str_contains($lower, 'chess')) {
            return [
                'title' => 'Chess (FIDE, SCUAA & CSPC House Rules)',
                'format' => 'Round-robin tournament: every player or 4-board team faces all other players or teams at least once; best overall performance wins.',
                'team_boards' => '4 boards per round (Board 1–4 fixed roster order). Home plays White on Boards 1 & 3 and Black on Boards 2 & 4; Away plays White on Boards 2 & 4 and Black on Boards 1 & 3.',
                'scoring' => 'Per board: Win = 1, Draw = ½, Loss = 0 (4.0 board pts/round). Standings: Match Points primary (Win ≥ 2½ = 2 MP, 2–2 Tie = 1 MP, Loss ≤ 1½ = 0 MP), then Total Board Points (GP) and Head-to-Head.',
                'rules' => 'Properly move all chess pieces; understand pawn promotion; castling and en passant capture (ask the organizer in case of confusion); check and ways to get out of check (move, block, capture); checkmate; touch-move rule; 50-move draw claim rule (no pawn moves and no captures for 50 moves).',
                'clock_rule' => 'Tournament manager may put a clock on a game at any time if stalling or excessive time occurs.',
            ];
        }

        if (str_contains($lower, 'taekwondo')) {
            return [
                'title' => 'Taekwondo (WT & CSPC House Rules)',
                'format' => 'Individual Single Elimination',
                'system' => 'Best of Three (3) System: first competitor to win 2 rounds wins the match.',
                'round_victory' => '1) Points, 2) Point-gap: 12-point difference stops contest, 3) 5 Gam-jeom infractions in a round awards round to opponent.',
                'tied_round' => 'Superiority order: 1. Most points by turning/spinning kick; 2. High value techniques (Head -> Trunk -> Punch -> Gam-jeom); 3. Higher hits count; 4. Referee/judge decision.',
                'scoring_values' => 'Body kick: 2 pts; Turning kick to body: 4 pts; Head kick: 3 pts; Turning kick to head: 5 pts.',
                'subpoints' => '1st place: 5 pts, 2nd: 4 pts, 3rd: 3 pts, Participation: 1 pt per weight division. Men and Women computed separately.',
                'weigh_in' => 'Nov 3, 2025 at CSPC Medical Clinic. Shirt with shorts, no footwear/jewelry. Strict weight limits, no allowances.',
            ];
        }

        if (str_contains($lower, 'arnis')) {
            return [
                'title' => 'Arnis Full Contact (CSPC House Rules)',
                'format' => 'Single Elimination',
                'rounds' => 'Two-out-of-three round system. Maximum 2 minutes per round.',
                'scoring' => 'Strike with padded stick using one hand to specific body point, confirmed by at least 1 or 2 judges simultaneously. Max 3 points per spontaneous strike encounter.',
                'penalties' => 'First offense: BABALA (warning). Second and succeeding: PAGLABAG (foul).',
                'draw_rule' => 'Superiority based on: 1. Superiority/aggressiveness; 2. Major advance technique; 3. Artistic delivery.',
                'roster_limit' => 'Maximum 6 participants distributed evenly among divisions. 1 entry per weight category.',
                'subpoints' => '1st place: 5 pts, 2nd: 4 pts, 3rd: 3 pts, Participation: 1 pt per division. Men and Women computed separately.',
            ];
        }

        if (str_contains($lower, 'athletics')) {
            return [
                'title' => 'Athletics (IAAF / World Athletics & CSPC House Rules)',
                'format' => 'Elimination rounds and championship. Every department races together; results are recorded per athlete or relay team.',
                'athlete_limits' => 'Maximum 3 individual events and 2 relays per athlete. Maximum 2 athletes per individual event per team.',
                'relays' => 'Maximum 2 runner substitutions in qualifiers.',
                'unfinished_finals' => 'Rankings based on time trials or semifinals results. No points for unplayed events.',
                'ties' => 'A tie in total sub-points is settled by a playoff (General Guidelines item 7).',
                'participation' => 'Athletes and relay teams that competed but did not place in the top three earn the participation sub-point.',
                'overlap_rule' => 'In 3000m run, overlapped runners are removed until only 6 runners remain on track.',
                'subpoints' => 'Individual: 1st (5 pts), 2nd (4 pts), 3rd (3 pts), Participation (1 pt). Relay: 1st (10 pts), 2nd (8 pts), 3rd (6 pts), Participation (2 pts).',
            ];
        }

        if (str_contains($lower, 'mobile legends') || str_contains($lower, 'mlbb')) {
            return [
                'title' => 'E-Games: Mobile Legends: Bang Bang (Moonton & CSPC House Rules)',
                'format' => 'Phase-based series with losers bracket',
                'series' => 'BO1 qualifiers; BO3 early rounds and quarterfinals; BO5 later rounds and semifinals; BO7 finals.',
                'roster_limit' => 'Five active players plus one reserve. Registered players cannot be replaced. 1 student coach, 1 faculty coach.',
                'game_mode' => 'Custom Draft Pick.',
                'playoff_points' => 'Playoff best-of-three points: 2–0 win = 3, 2–1 win = 2, 1–2 loss = 1, 0–2 loss = 0.',
                'defaulting_rule' => 'A team more than 10 minutes late is disqualified.',
                'confirmation_required' => 'The seven-team playoff grouping text is contradictory. Record each match as BO1, BO3, BO5, or BO7. The generated bracket stays single elimination.',
            ];
        }

        if (str_contains($lower, 'call of duty') || str_contains($lower, 'codm')) {
            return [
                'title' => 'E-Games: Call of Duty: Mobile (Activision & CSPC House Rules)',
                'format' => 'Organizer configured',
                'confirmation_required' => 'The approved proposal lists Call of Duty but provides no event-specific format or scoring rules.',
            ];
        }

        return [
            'title' => $sportType,
            'format' => self::defaultFormatForSport($sportType),
        ];
    }

    /**
     * Determine whether the sport event uses 4-board team chess lineups and scoring.
     */
    public static function isChessTeamEvent(?string $sportType, ?string $format = 'team'): bool
    {
        if ($sportType === null || $format === 'individual') {
            return false;
        }

        return str_contains(strtolower($sportType), 'chess');
    }
}
