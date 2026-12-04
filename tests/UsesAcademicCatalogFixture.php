<?php

namespace Tests;

use App\Support\AcademicCatalog;
use Illuminate\Container\Container;

trait UsesAcademicCatalogFixture
{
    protected function setUp(): void
    {
        parent::setUp();

        Container::getInstance()->instance(AcademicCatalog::class, new AcademicCatalog([
            'colleges' => [
                ['code' => 'CEA', 'name' => 'College of Engineering and Architecture', 'aliases' => ['College of Engineering and Architecture', 'College of Engineering and Architecture (CEA)'], 'id' => 1, 'is_active' => true],
                ['code' => 'CHS', 'name' => 'College of Health Sciences', 'aliases' => ['College of Health Sciences', 'College of Health Sciences (CHS)'], 'id' => 2, 'is_active' => true],
                ['code' => 'CCS', 'name' => 'College of Computer Studies', 'aliases' => ['College of Computer Studies', 'College of Computer Studies (CCS)'], 'id' => 3, 'is_active' => true],
                ['code' => 'CTHBM', 'name' => 'College of Tourism, Hospitality and Business Management', 'aliases' => ['College of Tourism, Hospitality and Business Management', 'College of Tourism, Hospitality and Business Management (CTHBM)', 'College of Tourism, Hospitality and Business Managament (CTHBM)'], 'id' => 4, 'is_active' => true],
                ['code' => 'CTDE', 'name' => 'College of Technological and Developmental Education', 'aliases' => ['College of Technological and Developmental Education', 'College of Technological and Developmental Education (CTDE)', 'College of Teacher Development and Education (CTDE)'], 'id' => 5, 'is_active' => true],
                ['code' => 'CAS', 'name' => 'College of Arts and Sciences', 'aliases' => ['College of Arts and Sciences', 'College of Arts and Sciences (CAS)'], 'id' => 6, 'is_active' => true],
                ['code' => 'BUHI', 'name' => 'Buhi Campus', 'aliases' => ['Buhi Campus', 'Buhi Campus (BUHI)'], 'id' => 7, 'is_active' => true],
            ],
            'programs' => [
                ['code' => 'BSCE', 'name' => 'Bachelor of Science in Civil Engineering', 'aliases' => ['civil engineering'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 1, 'is_active' => true, 'colleges' => [['id' => 1, 'is_active' => true]]],
                ['code' => 'BSEE', 'name' => 'Bachelor of Science in Electrical Engineering', 'aliases' => ['electrical engineering'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 2, 'is_active' => true, 'colleges' => [['id' => 1, 'is_active' => true]]],
                ['code' => 'BSECE', 'name' => 'Bachelor of Science in Electronics Engineering', 'aliases' => ['electronics engineering'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 3, 'is_active' => true, 'colleges' => [['id' => 1, 'is_active' => true]]],
                ['code' => 'BSME', 'name' => 'Bachelor of Science in Mechanical Engineering', 'aliases' => ['mechanical engineering'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 4, 'is_active' => true, 'colleges' => [['id' => 1, 'is_active' => true]]],
                ['code' => 'BSArch', 'name' => 'Bachelor of Science in Architecture', 'aliases' => ['architecture'], 'year_levels' => ['1st', '2nd', '3rd', '4th', '5th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 5, 'is_active' => true, 'colleges' => [['id' => 1, 'is_active' => true]]],
                ['code' => 'BSCpE', 'name' => 'Bachelor of Science in Computer Engineering', 'aliases' => ['computer engineering'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 6, 'is_active' => true, 'colleges' => [['id' => 1, 'is_active' => true]]],
                ['code' => 'BSIT', 'name' => 'Bachelor of Science in Information Technology', 'aliases' => ['information technology'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], 'id' => 7, 'is_active' => true, 'colleges' => [['id' => 3, 'is_active' => true]]],
                ['code' => 'BSCS', 'name' => 'Bachelor of Science in Computer Science', 'aliases' => ['computer science'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 8, 'is_active' => true, 'colleges' => [['id' => 3, 'is_active' => true]]],
                ['code' => 'BLIS', 'name' => 'Bachelor of Library and Information Science', 'aliases' => ['library'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 9, 'is_active' => true, 'colleges' => [['id' => 3, 'is_active' => true]]],
                ['code' => 'BSIS', 'name' => 'Bachelor of Science in Information Systems', 'aliases' => ['information systems'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 10, 'is_active' => true, 'colleges' => [['id' => 3, 'is_active' => true]]],
                ['code' => 'BSN', 'name' => 'Bachelor of Science in Nursing', 'aliases' => ['nursing'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'], 'id' => 11, 'is_active' => true, 'colleges' => [['id' => 2, 'is_active' => true]]],
                ['code' => 'BSM', 'name' => 'Bachelor of Science in Midwifery', 'aliases' => ['midwifery'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 12, 'is_active' => true, 'colleges' => [['id' => 2, 'is_active' => true]]],
                ['code' => 'BSOA', 'name' => 'Bachelor of Science in Office Administration', 'aliases' => ['office administration'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 13, 'is_active' => true, 'colleges' => [['id' => 4, 'is_active' => true], ['id' => 7, 'is_active' => true]]],
                ['code' => 'BSHM', 'name' => 'Bachelor of Science in Hospitality Management', 'aliases' => ['hospitality'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 14, 'is_active' => true, 'colleges' => [['id' => 4, 'is_active' => true]]],
                ['code' => 'BSEntrep', 'name' => 'Bachelor of Science in Entrepreneurship', 'aliases' => ['entrepreneurship'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 15, 'is_active' => true, 'colleges' => [['id' => 4, 'is_active' => true]]],
                ['code' => 'BSTM', 'name' => 'Bachelor of Science in Tourism Management', 'aliases' => ['tourism'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 16, 'is_active' => true, 'colleges' => [['id' => 4, 'is_active' => true]]],
                ['code' => 'BSBA-FM', 'name' => 'Bachelor of Science in Business Administration major in Financial Management', 'aliases' => ['financial management', 'business administration'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 17, 'is_active' => true, 'colleges' => [['id' => 4, 'is_active' => true]]],
                ['code' => 'BTVTED-FSM', 'name' => 'Bachelor of Technical-Vocational Teacher Education, major in: Food Service Management', 'aliases' => ['food service'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 18, 'is_active' => true, 'colleges' => [['id' => 5, 'is_active' => true]]],
                ['code' => 'BTVTED-ET', 'name' => 'Bachelor of Technical-Vocational Teacher Education, major in: Electronics Technology', 'aliases' => ['electronics technology'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 19, 'is_active' => true, 'colleges' => [['id' => 5, 'is_active' => true]]],
                ['code' => 'BTVTED-FP', 'name' => 'Bachelor of Technical-Vocational Teacher Education, major in: Fish Processing', 'aliases' => ['fish processing'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 20, 'is_active' => true, 'colleges' => [['id' => 5, 'is_active' => true]]],
                ['code' => 'BSNEd', 'name' => 'Bachelor of Special Needs Education', 'aliases' => ['special needs'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 21, 'is_active' => true, 'colleges' => [['id' => 5, 'is_active' => true]]],
                ['code' => 'BPEd', 'name' => 'Bachelor of Physical Education', 'aliases' => ['physical education'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 22, 'is_active' => true, 'colleges' => [['id' => 5, 'is_active' => true]]],
                ['code' => 'BCAEd', 'name' => 'Bachelor of Culture and Arts Education', 'aliases' => ['culture and arts'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 23, 'is_active' => true, 'colleges' => [['id' => 5, 'is_active' => true]]],
                ['code' => 'BHS', 'name' => 'Bachelor in Human Services', 'aliases' => ['human services'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 24, 'is_active' => true, 'colleges' => [['id' => 6, 'is_active' => true]]],
                ['code' => 'BAELS', 'name' => 'Bachelor of Arts in English Language Studies', 'aliases' => ['english language'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 25, 'is_active' => true, 'colleges' => [['id' => 6, 'is_active' => true]]],
                ['code' => 'BSDevCom', 'name' => 'Bachelor of Science in Development Communication', 'aliases' => ['development communication'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 26, 'is_active' => true, 'colleges' => [['id' => 6, 'is_active' => true]]],
                ['code' => 'BPA', 'name' => 'Bachelor of Public Administration', 'aliases' => ['public administration'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 27, 'is_active' => true, 'colleges' => [['id' => 6, 'is_active' => true]]],
                ['code' => 'BSMath', 'name' => 'Bachelor of Science in Mathematics', 'aliases' => ['mathematics'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 28, 'is_active' => true, 'colleges' => [['id' => 6, 'is_active' => true]]],
                ['code' => 'BSAM', 'name' => 'Bachelor of Science in Applied Mathematics', 'aliases' => ['applied mathematics'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 29, 'is_active' => true, 'colleges' => [['id' => 6, 'is_active' => true]]],
                ['code' => 'BECEd', 'name' => 'Bachelor of Early Childhood Education', 'aliases' => ['early childhood'], 'year_levels' => ['1st', '2nd', '3rd', '4th'], 'sections' => ['A', 'B', 'C', 'D'], 'id' => 30, 'is_active' => true, 'colleges' => [['id' => 7, 'is_active' => true]]],
            ],
        ]));
    }

    protected function tearDown(): void
    {
        Container::getInstance()->forgetInstance(AcademicCatalog::class);

        parent::tearDown();
    }
}
