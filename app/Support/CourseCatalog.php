<?php

namespace App\Support;

final class CourseCatalog
{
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
     * @return array{code: string, name: string, search: string}|null
     */
    public static function resolve(?string $course): ?array
    {
        if ($course === null || trim($course) === '') {
            return null;
        }

        $value = trim($course);
        $normalizedValue = strtolower($value);

        foreach (self::all() as $entry) {
            if ($normalizedValue === strtolower($entry['code']) || $normalizedValue === strtolower($entry['name'])) {
                return [
                    ...$entry,
                    'search' => $entry['code'].' '.$entry['name'].' '.$value,
                ];
            }
        }

        return [
            'code' => $value,
            'name' => $value,
            'search' => $value,
        ];
    }
}
