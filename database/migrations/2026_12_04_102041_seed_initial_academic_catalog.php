<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Insert baseline colleges, programs and shared offerings without replacing existing rows.
 *
 * Aliases retain historic spellings used by profile/event strings. down() leaves
 * data intact deliberately because live records may already reference it.
 */
return new class extends Migration
{
    public function up(): void
    {
        $colleges = [['code' => 'CEA', 'name' => 'College of Engineering and Architecture', 'aliases' => ['College of Engineering and Architecture', 'College of Engineering and Architecture (CEA)']], ['code' => 'CHS', 'name' => 'College of Health Sciences', 'aliases' => ['College of Health Sciences', 'College of Health Sciences (CHS)']], ['code' => 'CCS', 'name' => 'College of Computer Studies', 'aliases' => ['College of Computer Studies', 'College of Computer Studies (CCS)']], ['code' => 'CTHBM', 'name' => 'College of Tourism, Hospitality and Business Management', 'aliases' => ['College of Tourism, Hospitality and Business Management', 'College of Tourism, Hospitality and Business Management (CTHBM)', 'College of Tourism, Hospitality and Business Managament (CTHBM)']], ['code' => 'CTDE', 'name' => 'College of Technological and Developmental Education', 'aliases' => ['College of Technological and Developmental Education', 'College of Technological and Developmental Education (CTDE)', 'College of Teacher Development and Education (CTDE)']], ['code' => 'CAS', 'name' => 'College of Arts and Sciences', 'aliases' => ['College of Arts and Sciences', 'College of Arts and Sciences (CAS)']], ['code' => 'BUHI', 'name' => 'Buhi Campus', 'aliases' => ['Buhi Campus', 'Buhi Campus (BUHI)']]];
        $programs = [['code' => 'BSCE', 'name' => 'Bachelor of Science in Civil Engineering', 'aliases' => ['civil engineering'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSEE', 'name' => 'Bachelor of Science in Electrical Engineering', 'aliases' => ['electrical engineering'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSECE', 'name' => 'Bachelor of Science in Electronics Engineering', 'aliases' => ['electronics engineering'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSME', 'name' => 'Bachelor of Science in Mechanical Engineering', 'aliases' => ['mechanical engineering'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSArch', 'name' => 'Bachelor of Science in Architecture', 'aliases' => ['architecture'], 'year_levels' => ['1st', '2nd', '3rd', '4th', '5th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSCpE', 'name' => 'Bachelor of Science in Computer Engineering', 'aliases' => ['computer engineering'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSIT', 'name' => 'Bachelor of Science in Information Technology', 'aliases' => ['information technology'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']], ['code' => 'BSCS', 'name' => 'Bachelor of Science in Computer Science', 'aliases' => ['computer science'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BLIS', 'name' => 'Bachelor of Library and Information Science', 'aliases' => ['library'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSIS', 'name' => 'Bachelor of Science in Information Systems', 'aliases' => ['information systems'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSN', 'name' => 'Bachelor of Science in Nursing', 'aliases' => ['nursing'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N']], ['code' => 'BSM', 'name' => 'Bachelor of Science in Midwifery', 'aliases' => ['midwifery'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSOA', 'name' => 'Bachelor of Science in Office Administration', 'aliases' => ['office administration'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSHM', 'name' => 'Bachelor of Science in Hospitality Management', 'aliases' => ['hospitality'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSEntrep', 'name' => 'Bachelor of Science in Entrepreneurship', 'aliases' => ['entrepreneurship'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSTM', 'name' => 'Bachelor of Science in Tourism Management', 'aliases' => ['tourism'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSBA-FM', 'name' => 'Bachelor of Science in Business Administration major in Financial Management', 'aliases' => ['financial management', 'business administration'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BTVTED-FSM', 'name' => 'Bachelor of Technical-Vocational Teacher Education, major in: Food Service Management', 'aliases' => ['food service'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BTVTED-ET', 'name' => 'Bachelor of Technical-Vocational Teacher Education, major in: Electronics Technology', 'aliases' => ['electronics technology'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BTVTED-FP', 'name' => 'Bachelor of Technical-Vocational Teacher Education, major in: Fish Processing', 'aliases' => ['fish processing'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSNEd', 'name' => 'Bachelor of Special Needs Education', 'aliases' => ['special needs'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BPEd', 'name' => 'Bachelor of Physical Education', 'aliases' => ['physical education'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BCAEd', 'name' => 'Bachelor of Culture and Arts Education', 'aliases' => ['culture and arts'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BHS', 'name' => 'Bachelor in Human Services', 'aliases' => ['human services'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BAELS', 'name' => 'Bachelor of Arts in English Language Studies', 'aliases' => ['english language'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSDevCom', 'name' => 'Bachelor of Science in Development Communication', 'aliases' => ['development communication'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BPA', 'name' => 'Bachelor of Public Administration', 'aliases' => ['public administration'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSMath', 'name' => 'Bachelor of Science in Mathematics', 'aliases' => ['mathematics'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BSAM', 'name' => 'Bachelor of Science in Applied Mathematics', 'aliases' => ['applied mathematics'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']], ['code' => 'BECEd', 'name' => 'Bachelor of Early Childhood Education', 'aliases' => ['early childhood'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D']]];
        $offerings = [['CEA', 'BSCE'], ['CEA', 'BSEE'], ['CEA', 'BSECE'], ['CEA', 'BSME'], ['CEA', 'BSArch'], ['CEA', 'BSCpE'], ['CCS', 'BSIT'], ['CCS', 'BSCS'], ['CCS', 'BLIS'], ['CCS', 'BSIS'], ['CHS', 'BSN'], ['CHS', 'BSM'], ['CTHBM', 'BSOA'], ['CTHBM', 'BSHM'], ['CTHBM', 'BSEntrep'], ['CTHBM', 'BSTM'], ['CTHBM', 'BSBA-FM'], ['CTDE', 'BTVTED-FSM'], ['CTDE', 'BTVTED-ET'], ['CTDE', 'BTVTED-FP'], ['CTDE', 'BSNEd'], ['CTDE', 'BPEd'], ['CTDE', 'BCAEd'], ['CAS', 'BHS'], ['CAS', 'BAELS'], ['CAS', 'BSDevCom'], ['CAS', 'BPA'], ['CAS', 'BSMath'], ['CAS', 'BSAM'], ['BUHI', 'BSOA'], ['BUHI', 'BECEd']];

        DB::transaction(function () use ($colleges, $programs, $offerings): void {
            foreach ($colleges as $college) {
                DB::table('colleges')->insertOrIgnore([
                    ...$college,
                    'code_key' => strtolower($college['code']),
                    'aliases' => json_encode($college['aliases'], JSON_THROW_ON_ERROR),
                    'is_active' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            foreach ($programs as $program) {
                DB::table('academic_programs')->insertOrIgnore([
                    ...$program,
                    'code_key' => strtolower($program['code']),
                    'aliases' => json_encode($program['aliases'], JSON_THROW_ON_ERROR),
                    'year_levels' => json_encode($program['year_levels'], JSON_THROW_ON_ERROR),
                    'sections' => json_encode($program['sections'], JSON_THROW_ON_ERROR),
                    'is_active' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            $collegeIds = DB::table('colleges')->pluck('id', 'code');
            $programIds = DB::table('academic_programs')->pluck('id', 'code');

            foreach ($offerings as [$collegeCode, $programCode]) {
                DB::table('academic_program_college')->insertOrIgnore([
                    'college_id' => $collegeIds[$collegeCode],
                    'academic_program_id' => $programIds[$programCode],
                    'is_active' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        });
    }

    public function down(): void
    {
        // Catalog records may be referenced by live profiles and events.
    }
};
