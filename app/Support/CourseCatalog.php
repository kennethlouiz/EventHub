<?php

namespace App\Support;

final class CourseCatalog
{
    /**
     * @return array<string, list<string>>
     */
    public static function byDepartment(): array
    {
        return [
            'College of Engineering and Architecture (CEA)' => [
                'Bachelor of Science in Civil Engineering',
                'Bachelor of Science in Electrical Engineering',
                'Bachelor of Science in Electronics Engineering',
                'Bachelor of Science in Mechanical Engineering',
                'Bachelor of Science in Architecture',
                'Bachelor of Science in Computer Engineering',
            ],
            'College of Computer Studies (CCS)' => [
                'Bachelor of Science in Information Technology',
                'Bachelor of Science in Computer Science',
                'Bachelor of Library and Information Science',
                'Bachelor of Science in Information Systems',
            ],
            'College of Health Sciences (CHS)' => [
                'Bachelor of Science in Nursing',
                'Bachelor of Science in Midwifery',
            ],
            'College of Tourism, Hospitality and Business Managament (CTHBM)' => [
                'Bachelor of Science in Office Administration',
                'Bachelor of Science in Hospitality Management',
                'Bachelor of Science in Entrepreneurship',
                'Bachelor of Science in Tourism Management',
                'Bachelor of Science in Business Administration major in Financial Management',
            ],
            'College of Technological and Developmental Education (CTDE)' => [
                'Bachelor of Technical-Vocational Teacher Education, major in: Food Service Management',
                'Bachelor of Technical-Vocational Teacher Education, major in: Electronics Technology',
                'Bachelor of Technical-Vocational Teacher Education, major in: Fish Processing',
                'Bachelor of Special Needs Education',
                'Bachelor of Physical Education',
                'Bachelor of Culture and Arts Education',
            ],
            'College of Arts and Sciences (CAS)' => [
                'Bachelor in Human Services',
                'Bachelor of Arts in English Language Studies',
                'Bachelor of Science in Development Communication',
                'Bachelor of Public Administration',
                'Bachelor of Science in Mathematics',
                'Bachelor of Science in Applied Mathematics',
            ],
            'Buhi Campus' => [
                'Bachelor of Science in Office Administration',
                'Bachelor of Early Childhood Education',
            ],
        ];
    }

    /**
     * @return array<string, array{code: string, name: string}>
     */
    public static function all(): array
    {
        return [
            'bachelor of science in civil engineering' => ['code' => 'BSCE', 'name' => 'Bachelor of Science in Civil Engineering'],
            'bachelor of science in electrical engineering' => ['code' => 'BSEE', 'name' => 'Bachelor of Science in Electrical Engineering'],
            'bachelor of science in electronics engineering' => ['code' => 'BSECE', 'name' => 'Bachelor of Science in Electronics Engineering'],
            'bachelor of science in mechanical engineering' => ['code' => 'BSME', 'name' => 'Bachelor of Science in Mechanical Engineering'],
            'bachelor of science in architecture' => ['code' => 'BSArch', 'name' => 'Bachelor of Science in Architecture'],
            'bachelor of science in computer engineering' => ['code' => 'BSCpE', 'name' => 'Bachelor of Science in Computer Engineering'],
            'bachelor of science in information technology' => ['code' => 'BSIT', 'name' => 'Bachelor of Science in Information Technology'],
            'bachelor of science in computer science' => ['code' => 'BSCS', 'name' => 'Bachelor of Science in Computer Science'],
            'bachelor of library and information science' => ['code' => 'BLIS', 'name' => 'Bachelor of Library and Information Science'],
            'bachelor of science in information systems' => ['code' => 'BSIS', 'name' => 'Bachelor of Science in Information Systems'],
            'bachelor of science in nursing' => ['code' => 'BSN', 'name' => 'Bachelor of Science in Nursing'],
            'bachelor of science in midwifery' => ['code' => 'BSM', 'name' => 'Bachelor of Science in Midwifery'],
            'bachelor of science in office administration' => ['code' => 'BSOA', 'name' => 'Bachelor of Science in Office Administration'],
            'bachelor of science in hospitality management' => ['code' => 'BSHM', 'name' => 'Bachelor of Science in Hospitality Management'],
            'bachelor of science in entrepreneurship' => ['code' => 'BSEntrep', 'name' => 'Bachelor of Science in Entrepreneurship'],
            'bachelor of science in tourism management' => ['code' => 'BSTM', 'name' => 'Bachelor of Science in Tourism Management'],
            'bachelor of science in business administration major in financial management' => ['code' => 'BSBA-FM', 'name' => 'Bachelor of Science in Business Administration major in Financial Management'],
            'bachelor of technical-vocational teacher education, major in: food service management' => ['code' => 'BTVTED-FSM', 'name' => 'Bachelor of Technical-Vocational Teacher Education, major in: Food Service Management'],
            'bachelor of technical-vocational teacher education, major in: electronics technology' => ['code' => 'BTVTED-ET', 'name' => 'Bachelor of Technical-Vocational Teacher Education, major in: Electronics Technology'],
            'bachelor of technical-vocational teacher education, major in: fish processing' => ['code' => 'BTVTED-FP', 'name' => 'Bachelor of Technical-Vocational Teacher Education, major in: Fish Processing'],
            'bachelor of special needs education' => ['code' => 'BSNEd', 'name' => 'Bachelor of Special Needs Education'],
            'bachelor of physical education' => ['code' => 'BPEd', 'name' => 'Bachelor of Physical Education'],
            'bachelor of culture and arts education' => ['code' => 'BCAEd', 'name' => 'Bachelor of Culture and Arts Education'],
            'bachelor in human services' => ['code' => 'BHS', 'name' => 'Bachelor in Human Services'],
            'bachelor of arts in english language studies' => ['code' => 'BAELS', 'name' => 'Bachelor of Arts in English Language Studies'],
            'bachelor of science in development communication' => ['code' => 'BSDevCom', 'name' => 'Bachelor of Science in Development Communication'],
            'bachelor of public administration' => ['code' => 'BPA', 'name' => 'Bachelor of Public Administration'],
            'bachelor of science in mathematics' => ['code' => 'BSMath', 'name' => 'Bachelor of Science in Mathematics'],
            'bachelor of science in applied mathematics' => ['code' => 'BSAM', 'name' => 'Bachelor of Science in Applied Mathematics'],
            'bachelor of early childhood education' => ['code' => 'BECEd', 'name' => 'Bachelor of Early Childhood Education'],
        ];
    }

    /**
     * @return list<string>
     */
    public static function forDepartment(?string $department): array
    {
        return self::byDepartment()[$department] ?? [];
    }

    /**
     * @return list<string>
     */
    public static function acceptedForDepartment(?string $department): array
    {
        return collect(self::forDepartment($department))
            ->flatMap(function (string $course): array {
                $entry = self::resolve($course);

                return [$course, $entry['code'] ?? $course];
            })
            ->values()
            ->all();
    }

    /**
     * @return array{code: string, name: string, search: string}|null
     */
    public static function resolve(?string $course): ?array
    {
        if ($course === null || trim($course) === '') {
            return null;
        }

        $value = trim($course);
        $normalizedValue = strtolower($value);

        // 1. Exact match by code or full name
        foreach (self::all() as $entry) {
            if ($normalizedValue === strtolower($entry['code']) || $normalizedValue === strtolower($entry['name'])) {
                return [
                    ...$entry,
                    'search' => $entry['code'].' '.$entry['name'].' '.$value,
                ];
            }
        }

        // 2. Normalized matching by replacing common prefixes (e.g., "bachelor of science in" -> "bs")
        $simplified = preg_replace('/\b(bachelor of science in|bachelor of science|bachelor in|bachelor of)\b/i', 'bs', $normalizedValue);
        $simplified = trim((string) preg_replace('/\s+/', ' ', (string) $simplified));

        foreach (self::all() as $entry) {
            $entrySimplified = preg_replace('/\b(bachelor of science in|bachelor of science|bachelor in|bachelor of)\b/i', 'bs', strtolower($entry['name']));
            $entrySimplified = trim((string) preg_replace('/\s+/', ' ', (string) $entrySimplified));

            if ($simplified === $entrySimplified) {
                return [
                    ...$entry,
                    'search' => $entry['code'].' '.$entry['name'].' '.$value,
                ];
            }
        }

        // 3. Keyword / core field of study mapping
        $keywordMap = [
            'information technology' => 'BSIT',
            'computer science' => 'BSCS',
            'information systems' => 'BSIS',
            'library' => 'BLIS',
            'civil engineering' => 'BSCE',
            'electrical engineering' => 'BSEE',
            'electronics engineering' => 'BSECE',
            'mechanical engineering' => 'BSME',
            'computer engineering' => 'BSCpE',
            'architecture' => 'BSArch',
            'nursing' => 'BSN',
            'midwifery' => 'BSM',
            'hospitality' => 'BSHM',
            'tourism' => 'BSTM',
            'entrepreneurship' => 'BSEntrep',
            'office administration' => 'BSOA',
            'financial management' => 'BSBA-FM',
            'business administration' => 'BSBA-FM',
            'development communication' => 'BSDevCom',
            'english language' => 'BAELS',
            'human services' => 'BHS',
            'public administration' => 'BPA',
            'applied mathematics' => 'BSAM',
            'mathematics' => 'BSMath',
            'early childhood' => 'BECEd',
            'special needs' => 'BSNEd',
            'physical education' => 'BPEd',
            'culture and arts' => 'BCAEd',
            'food service' => 'BTVTED-FSM',
            'electronics technology' => 'BTVTED-ET',
            'fish processing' => 'BTVTED-FP',
        ];

        foreach ($keywordMap as $keyword => $code) {
            if (str_contains($normalizedValue, $keyword)) {
                $name = self::nameForCode($code) ?? $value;

                return [
                    'code' => $code,
                    'name' => $name,
                    'search' => $code.' '.$name.' '.$value,
                ];
            }
        }

        return [
            'code' => $value,
            'name' => $value,
            'search' => $value,
        ];
    }

    /**
     * @return list<string>
     */
    public static function allProgramCodes(): array
    {
        return array_values(array_unique(array_map(
            fn (array $entry) => $entry['code'],
            self::all(),
        )));
    }

    /**
     * @return array<string, list<array{code: string, name: string}>>
     */
    public static function programsByDepartmentCode(): array
    {
        $result = [];

        foreach (self::byDepartment() as $deptLabel => $courses) {
            $code = Departments::resolveCode($deptLabel);
            if ($code === null) {
                continue;
            }

            $result[$code] = array_values(array_map(function (string $course): array {
                $resolved = self::resolve($course);

                return [
                    'code' => $resolved['code'] ?? $course,
                    'name' => $resolved['name'] ?? $course,
                ];
            }, $courses));
        }

        return $result;
    }

    /**
     * @return list<array{code: string, name: string}>
     */
    public static function programsForDepartmentCode(?string $deptCode): array
    {
        if ($deptCode === null) {
            return [];
        }

        return self::programsByDepartmentCode()[$deptCode] ?? [];
    }

    /**
     * @return list<string>
     */
    public static function programCodesForDepartmentCode(?string $deptCode): array
    {
        return array_column(self::programsForDepartmentCode($deptCode), 'code');
    }

    /**
     * Resolve a course string to its short code.
     */
    public static function resolveCode(?string $course): ?string
    {
        $resolved = self::resolve($course);

        return $resolved['code'] ?? null;
    }

    /**
     * Resolve a course code to its full name.
     */
    public static function nameForCode(?string $code): ?string
    {
        if ($code === null || trim($code) === '') {
            return null;
        }

        foreach (self::all() as $entry) {
            if (strcasecmp($entry['code'], trim($code)) === 0) {
                return $entry['name'];
            }
        }

        return $code;
    }
}
