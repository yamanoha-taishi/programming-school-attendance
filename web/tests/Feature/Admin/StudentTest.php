<?php

namespace Tests\Feature\Admin;

use App\Models\Attendance;
use App\Models\Guardian;
use App\Models\Lesson;
use App\Models\LessonPlan;
use App\Models\SchoolClass;
use App\Models\Section;
use App\Models\Staff;
use App\Models\Student;
use Database\Seeders\LessonPlanSeeder;
use Database\Seeders\SchoolClassSeeder;
use Database\Seeders\SectionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * 生徒一覧・登録編集画面（admin.students.*）のテスト。
 * 権限（full_access のみ）は AdminAuthorizationTest で確認している。
 * 今日は 2026-12-02 として動かす（休会の月・退会日の選べる範囲が今日で決まるため）。
 */
class StudentTest extends TestCase
{
    use RefreshDatabase;

    private Staff $staff;

    private Guardian $guardian;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-12-02 10:00:00');
        $this->seed([SectionSeeder::class, SchoolClassSeeder::class]);
        $this->staff = Staff::factory()->create(['role' => 'full_access']);
        $this->guardian = Guardian::factory()->create(['member_code' => '0001', 'name' => '佐藤 陽子', 'name_kana' => 'サトウ ヨウコ']);
    }

    // ---- 一覧 ----

    public function test_index_lists_enrolled_students_in_kana_order()
    {
        $this->createStudent('A1', '火', 'A1', ['name' => '佐藤 はると', 'name_kana' => 'サトウ ハルト', 'grade' => '小2']);
        $this->createStudent('A1', '土', 'A1', ['name' => '伊藤 あおい', 'name_kana' => 'イトウ アオイ', 'leave_from' => '2026-12-01', 'leave_until' => '2027-03-31']);
        // 退会日の当日までは在籍中
        $this->createStudent('A1', '金', 'A1', ['name' => '鈴木 ゆい', 'name_kana' => 'スズキ ユイ', 'withdrawn_on' => '2026-12-02']);
        // 退会日を過ぎた生徒・削除した生徒は出さない
        $this->createStudent('A1', '金', 'A1', ['name' => '山口 けんた', 'name_kana' => 'ヤマグチ ケンタ', 'withdrawn_on' => '2026-11-30']);
        $this->createStudent('A1', '金', 'A1', ['name' => '田中 みお', 'name_kana' => 'タナカ ミオ'])->delete();

        $response = $this->actingAs($this->staff, 'staff')->get(route('admin.students.index'));

        $response->assertInertia(fn (Assert $page) => $page
            ->component('admin/students/index')
            ->where('status', 'enrolled')
            ->where('total', 3)
            ->where('withdrawnTotal', 1)
            ->where('search', '')
            ->where('today', '2026-12-02')
            ->has('students', 3)
            ->where('students.0.name', '伊藤 あおい')
            ->where('students.0.weekday', '土')
            ->where('students.0.school_class', '基礎クラス1組')
            ->where('students.0.leave_from', '2026-12-01')
            ->where('students.0.leave_until', '2027-03-31')
            ->where('students.1.name', '佐藤 はると')
            ->where('students.1.grade', '小2')
            ->where('students.2.name', '鈴木 ゆい')
            ->where('students.2.withdrawn_on', '2026-12-02'));
    }

    public function test_index_lists_withdrawn_students_newest_first()
    {
        $this->createStudent('A1', '金', 'A1', ['name' => '在籍中', 'name_kana' => 'ア']);
        $this->createStudent('A1', '金', 'A1', ['name' => '9月に退会', 'name_kana' => 'イ', 'withdrawn_on' => '2026-09-30']);
        $this->createStudent('A1', '金', 'A1', ['name' => '11月に退会B', 'name_kana' => 'エ', 'withdrawn_on' => '2026-11-30']);
        $this->createStudent('A1', '金', 'A1', ['name' => '11月に退会A', 'name_kana' => 'ウ', 'withdrawn_on' => '2026-11-30']);

        $response = $this->actingAs($this->staff, 'staff')->get(route('admin.students.index', ['status' => 'withdrawn']));

        $response->assertInertia(fn (Assert $page) => $page
            ->where('status', 'withdrawn')
            ->where('total', 3)
            ->where('withdrawnTotal', 3)
            ->where('students.0.name', '11月に退会A')
            ->where('students.1.name', '11月に退会B')
            ->where('students.2.name', '9月に退会'));
    }

    public function test_index_searches_student_and_guardian_names_within_the_side()
    {
        $suzuki = Guardian::factory()->create(['member_code' => '0002', 'name' => '鈴木 大輔', 'name_kana' => 'スズキ ダイスケ']);
        $this->createStudent('A1', '金', 'A1', ['name' => '佐藤 はると', 'name_kana' => 'サトウ ハルト']);
        $this->createStudent('A1', '金', 'A1', ['guardian_id' => $suzuki->id, 'name' => '鈴木 ゆい', 'name_kana' => 'スズキ ユイ']);
        $this->createStudent('A1', '金', 'A1', ['guardian_id' => $suzuki->id, 'name' => '鈴木 そら', 'name_kana' => 'スズキ ソラ', 'withdrawn_on' => '2026-11-30']);

        $names = fn (array $query) => collect(
            $this->actingAs($this->staff, 'staff')->get(route('admin.students.index', $query))
                ->viewData('page')['props']['students'],
        )->pluck('name')->all();

        // 生徒の名前（空白を無視）
        $this->assertSame(['佐藤 はると'], $names(['q' => '佐藤はると']));
        // 生徒のカナ（ひらがなでも当たる）
        $this->assertSame(['鈴木 ゆい'], $names(['q' => 'すずきゆい']));
        // 保護者の名前・カナ（在籍中の側だけ）
        $this->assertSame(['佐藤 はると'], $names(['q' => '陽子']));
        $this->assertSame(['鈴木 ゆい'], $names(['q' => 'だいすけ']));
        // 会員番号は対象にしない
        $this->assertSame([], $names(['q' => '0002']));
        // 退会した生徒の側では、退会した生徒の中から探す
        $this->assertSame(['鈴木 そら'], $names(['q' => '鈴木', 'status' => 'withdrawn']));
    }

    // ---- 登録 ----

    public function test_create_page_has_guardians_and_sections_with_counts()
    {
        $other = Guardian::factory()->create(['member_code' => '0002']);
        $this->createStudent('A1', '火', 'A1', ['name' => '佐藤 はると']);
        // 休会中の生徒も数える。退会した生徒は数えない
        $this->createStudent('A1', '火', 'A1', ['leave_from' => '2026-11-01']);
        $this->createStudent('A1', '火', 'A1', ['withdrawn_on' => '2026-11-30']);
        // 応用クラスは「B」の回を組を問わず数える
        $this->createStudent('B', '水', 'B1');
        $this->createStudent('B', '水', 'B3');

        $response = $this->actingAs($this->staff, 'staff')
            ->get(route('admin.students.create', ['guardian' => $other->id, 'from' => 'guardian']));

        $a1 = SchoolClass::where('code', 'A1')->firstOrFail();
        $b2 = SchoolClass::where('code', 'B2')->firstOrFail();

        $response->assertInertia(fn (Assert $page) => $page
            ->component('admin/students/create')
            ->where('guardianId', $other->id)
            ->where('fromGuardianId', $other->id)
            ->where('capacity', 6)
            ->has('guardians', 2)
            ->where('guardians.0.id', $this->guardian->id)
            // 保護者の行の生徒は在籍中だけ（休会中の生徒は出す。退会した生徒は出さない。応用クラスの2人を含めて4人）
            ->has('guardians.0.students', 4)
            ->where('guardians.0.students.0', '佐藤 はると')
            ->where('schoolClasses.0.id', $a1->id)
            // A1 の曜日・時間は、火・金・土の順
            ->where('schoolClasses.0.sections.0.weekday', '火')
            ->where('schoolClasses.0.sections.0.start_time', '15:00')
            ->where('schoolClasses.0.sections.0.end_time', '16:00')
            ->where('schoolClasses.0.sections.0.count', 2)
            ->where('schoolClasses.0.sections.1.weekday', '金')
            ->where('schoolClasses.0.sections.2.weekday', '土')
            ->has('schoolClasses.0.sections', 3)
            ->where('schoolClasses.4.id', $b2->id)
            ->has('schoolClasses.4.sections', 4)
            ->where('schoolClasses.4.sections.0.weekday', '月')
            ->where('schoolClasses.4.sections.1.weekday', '水')
            ->where('schoolClasses.4.sections.1.count', 2)
            // 休会の月は、先月から1年先まで
            ->where('leaveFromMonths.0', '2026-11')
            ->where('leaveFromMonths.13', '2027-12')
            ->has('leaveFromMonths', 14)
            // 開始月の「もっと前の月」は、1年前から先々月まで（古い順）
            ->where('leaveEarlierMonths.0', '2025-12')
            ->where('leaveEarlierMonths.10', '2026-10')
            ->has('leaveEarlierMonths', 11)
            ->has('leaveUntilMonths', 14));
    }

    public function test_store_saves_student_with_normalized_names_and_leave_months()
    {
        $section = $this->section('A1', '火');

        $response = $this->actingAs($this->staff, 'staff')->post(route('admin.students.store'), [
            ...$this->validInput(),
            'name' => '　佐藤　　はると ',
            'name_kana' => 'さとう　ﾊﾙﾄ',
            'gender' => 'male',
            'note' => '人見知り',
            'leave_from' => '2027-01',
            'leave_until' => '2027-03',
        ]);

        $response->assertRedirect(route('admin.students.index'));
        $response->assertInertiaFlash('toast', ['type' => 'success', 'message' => '佐藤 はるとさんを登録しました']);

        $student = Student::sole();
        $this->assertSame('佐藤 はると', $student->name);
        $this->assertSame('サトウ ハルト', $student->name_kana);
        $this->assertSame($section->id, $student->section_id);
        $this->assertSame('male', $student->gender);
        $this->assertSame('2027-01-01', $student->leave_from?->toDateString());
        $this->assertSame('2027-03-31', $student->leave_until?->toDateString());
        $this->assertNull($student->withdrawn_on);
    }

    public function test_store_from_guardian_returns_to_the_guardian_it_was_opened_from()
    {
        // 保護者2の編集画面から開き、保護者を佐藤 陽子さんに選び直して保存しても、開いた元の保護者2に戻る
        $other = Guardian::factory()->create(['member_code' => '0002']);

        $response = $this->actingAs($this->staff, 'staff')
            ->post(route('admin.students.store', ['from' => 'guardian', 'guardian' => $other->id]), $this->validInput());

        $response->assertRedirect(route('admin.guardians.edit', $other));
        $this->assertSame($this->guardian->id, Student::sole()->guardian_id);
    }

    public function test_store_requires_guardian_grade_class_and_section()
    {
        $response = $this->actingAs($this->staff, 'staff')->post(route('admin.students.store'), [
            'name' => '佐藤 はると',
            'name_kana' => 'サトウ ハルト',
        ]);

        $response->assertSessionHasErrors([
            'guardian_id' => '保護者を選んでください。',
            'grade' => '学年を選んでください。',
            'school_class_id' => '授業クラスを選んでください。',
            'section_id' => '曜日・時間を選んでください。',
        ]);
        $this->assertDatabaseCount('students', 0);
    }

    public function test_store_requires_name_kana_in_katakana()
    {
        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.students.store'), [...$this->validInput(), 'name_kana' => ''])
            ->assertSessionHasErrors('name_kana');

        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.students.store'), [...$this->validInput(), 'name_kana' => 'Sato'])
            ->assertSessionHasErrors(['name_kana' => '名前カナは全角カタカナで入力してください。']);
    }

    public function test_store_shows_japanese_messages_when_selected_values_are_not_in_the_options()
    {
        // 選んだ保護者が、保存の直前にほかの人に削除されたとき
        $this->guardian->delete();

        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.students.store'), [
                ...$this->validInput(),
                'grade' => '大人',
                'gender' => 'unknown',
                'school_class_id' => 999999,
                'section_id' => 'abc',
            ])
            ->assertSessionHasErrors([
                'guardian_id' => '選んだ保護者は削除されています。保護者を選び直してください。',
                'grade' => '学年は、選択肢の中から選んでください。',
                'gender' => '性別は、選択肢の中から選んでください。',
                'school_class_id' => '選んだ授業クラスは削除されています。授業クラスを選び直してください。',
                'section_id' => '曜日・時間は、選択肢の中から選んでください。',
            ]);

        $this->assertDatabaseCount('students', 0);
    }

    public function test_store_rejects_section_of_another_class()
    {
        // 基礎クラス1組に、基礎クラス2組の回は選べない
        $response = $this->actingAs($this->staff, 'staff')->post(route('admin.students.store'), [
            ...$this->validInput(),
            'section_id' => $this->section('A2', '月')->id,
        ]);

        $response->assertSessionHasErrors(['section_id' => '曜日・時間は、選んだ授業クラスのものから選んでください。']);
    }

    public function test_store_rejects_full_section_counting_students_on_leave()
    {
        // 在籍中5人＋休会中1人で満員。退会した生徒は数えない
        foreach (range(1, 5) as $i) {
            $this->createStudent('A1', '火', 'A1');
        }
        $this->createStudent('A1', '火', 'A1', ['leave_from' => '2026-11-01']);
        $this->createStudent('A1', '火', 'A1', ['withdrawn_on' => '2026-11-30']);

        $response = $this->actingAs($this->staff, 'staff')->post(route('admin.students.store'), $this->validInput());

        $response->assertSessionHasErrors(['section_id' => '選んだ曜日・時間は満員です。ほかの曜日・時間を選んでください。']);
        $this->assertSame(7, Student::count());
    }

    public function test_store_allows_section_with_a_withdrawn_student_in_place_of_the_sixth()
    {
        foreach (range(1, 5) as $i) {
            $this->createStudent('A1', '火', 'A1');
        }
        $this->createStudent('A1', '火', 'A1', ['withdrawn_on' => '2026-11-30']);

        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.students.store'), $this->validInput())
            ->assertSessionHasNoErrors();
    }

    public function test_store_checks_leave_months()
    {
        $post = fn (array $leave) => $this->actingAs($this->staff, 'staff')
            ->post(route('admin.students.store'), [...$this->validInput(), ...$leave]);

        // 終了月だけは選べない
        $post(['leave_until' => '2027-03'])
            ->assertSessionHasErrors(['leave_until' => '休会の終了月だけは選べません。開始月も選んでください。']);
        // 終了月は開始月と同じか後
        $post(['leave_from' => '2027-03', 'leave_until' => '2027-02'])
            ->assertSessionHasErrors(['leave_until' => '休会の終了月は、開始月と同じか後の月にしてください。']);
        $post(['leave_from' => '2027-03', 'leave_until' => '2027-03'])->assertSessionHasNoErrors();
        // 選べる月は先月から1年先まで。開始月だけは「もっと前の月」として、先々月から1年前までも選べる
        $post(['leave_from' => '2026-10'])->assertSessionHasNoErrors();
        $post(['leave_from' => '2025-12'])->assertSessionHasNoErrors();
        $post(['leave_from' => '2025-11'])->assertSessionHasErrors('leave_from');
        $post(['leave_from' => '2028-01'])->assertSessionHasErrors('leave_from');
        // 終了月には「もっと前の月」は無い
        $post(['leave_from' => '2025-12', 'leave_until' => '2026-10'])->assertSessionHasErrors('leave_until');
    }

    public function test_saved_leave_start_before_last_month_stays_in_earlier_months()
    {
        // 1年前より前に始まった休会も、保存済みなら「もっと前の月」に残り、そのまま保存できる
        $student = $this->createStudent('A1', '火', 'A1', ['leave_from' => '2025-06-01']);

        $this->actingAs($this->staff, 'staff')->get(route('admin.students.edit', $student))
            ->assertInertia(fn (Assert $page) => $page
                ->has('leaveFromMonths', 14)
                ->where('leaveFromMonths.0', '2026-11')
                ->has('leaveEarlierMonths', 12)
                ->where('leaveEarlierMonths.0', '2025-06')
                ->where('leaveEarlierMonths.11', '2026-10'));

        $this->actingAs($this->staff, 'staff')
            ->patch(route('admin.students.update', $student), $this->inputFor($student))
            ->assertSessionHasNoErrors();
        $this->assertSame('2025-06-01', $student->refresh()->leave_from?->toDateString());
    }

    public function test_store_does_not_accept_withdrawal_date()
    {
        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.students.store'), [...$this->validInput(), 'withdrawn_on' => '2026-12-31'])
            ->assertSessionHasErrors('withdrawn_on');
    }

    // ---- 編集 ----

    public function test_edit_page_shows_student_and_upcoming_attendance_dates()
    {
        $student = $this->createStudent('A1', '火', 'A1', [
            'name' => '佐藤 はると',
            'gender' => 'male',
            'leave_from' => '2027-01-01',
            'leave_until' => '2027-03-31',
            'withdrawn_on' => '2027-03-31',
        ]);
        $this->createAttendance($student, '2026-12-01');
        $this->createAttendance($student, '2026-12-02');
        $this->createAttendance($student, '2026-12-08');

        $response = $this->actingAs($this->staff, 'staff')->get(route('admin.students.edit', ['student' => $student, 'from' => 'guardian', 'guardian' => $this->guardian->id]));

        $response->assertInertia(fn (Assert $page) => $page
            ->component('admin/students/edit')
            ->where('student.id', $student->id)
            ->where('student.name', '佐藤 はると')
            ->where('student.gender', 'male')
            ->where('student.guardian_id', $this->guardian->id)
            ->where('student.section_id', $student->section_id)
            ->where('student.leave_from', '2027-01')
            ->where('student.leave_until', '2027-03')
            ->where('student.withdrawn_on', '2027-03-31')
            ->where('student.withdrawn', false)
            // 今日以降の授業回の記録の日付（今日の分を含む。古い順）。補講先が無ければ null
            ->where('upcomingAttendanceDates', [
                ['lesson_date' => '2026-12-02', 'makeup_lesson_date' => null],
                ['lesson_date' => '2026-12-08', 'makeup_lesson_date' => null],
            ])
            ->where('fromGuardianId', $this->guardian->id)
            ->where('withdrawalMonthEnds.0', '2026-11-30')
            ->where('withdrawalMonthEnds.13', '2027-12-31')
            ->where('withdrawalRange', ['2026-11-30', '2027-12-31']));
    }

    public function test_edit_page_includes_records_whose_makeup_lesson_is_upcoming()
    {
        $student = $this->createStudent('A1', '火', 'A1');
        // 元の授業回も補講先も今日より前：渡さない
        $this->createAttendance($student, '2026-11-10', '2026-11-17');
        // 元の授業回が今日より前で、補講先が今日以降：渡す
        $this->createAttendance($student, '2026-11-24', '2027-01-12');
        // 元の授業回も補講先も今日以降：1件として渡す
        $this->createAttendance($student, '2026-12-08', '2027-01-19');

        $response = $this->actingAs($this->staff, 'staff')->get(route('admin.students.edit', $student));

        $response->assertInertia(fn (Assert $page) => $page
            ->where('upcomingAttendanceDates', [
                ['lesson_date' => '2026-11-24', 'makeup_lesson_date' => '2027-01-12'],
                ['lesson_date' => '2026-12-08', 'makeup_lesson_date' => '2027-01-19'],
            ]));
    }

    public function test_update_does_not_check_capacity_when_section_is_unchanged()
    {
        // すでに7人いる回でも、回を変えなければ保存できる
        $student = $this->createStudent('A1', '火', 'A1');
        foreach (range(1, 6) as $i) {
            $this->createStudent('A1', '火', 'A1');
        }

        $response = $this->actingAs($this->staff, 'staff')
            ->patch(route('admin.students.update', $student), $this->inputFor($student, ['name' => '佐藤 そら']));

        $response->assertSessionHasNoErrors();
        $response->assertRedirect(route('admin.students.index'));
        $response->assertInertiaFlash('toast', ['type' => 'success', 'message' => '保存しました']);
        $this->assertSame('佐藤 そら', $student->refresh()->name);
    }

    public function test_update_checks_capacity_when_section_is_changed()
    {
        $student = $this->createStudent('A1', '火', 'A1');
        $friday = $this->section('A1', '金');
        foreach (range(1, 6) as $i) {
            $this->createStudent('A1', '金', 'A1');
        }

        $response = $this->actingAs($this->staff, 'staff')
            ->patch(route('admin.students.update', $student), $this->inputFor($student, ['section_id' => $friday->id]));

        $response->assertSessionHasErrors('section_id');
        $this->assertNotSame($friday->id, $student->refresh()->section_id);
    }

    public function test_update_does_not_check_capacity_when_moving_between_advanced_classes_in_the_same_section()
    {
        // 応用クラス1組→2組（同じ水曜の「B」の回）は、回を変えていないので数えない
        $student = $this->createStudent('B', '水', 'B1', ['grade' => '小4']);
        foreach (range(1, 5) as $i) {
            $this->createStudent('B', '水', 'B2');
        }
        $b2 = SchoolClass::where('code', 'B2')->firstOrFail();

        $this->actingAs($this->staff, 'staff')
            ->patch(route('admin.students.update', $student), $this->inputFor($student, ['school_class_id' => $b2->id]))
            ->assertSessionHasNoErrors();

        $this->assertSame($b2->id, $student->refresh()->school_class_id);
    }

    public function test_update_saves_withdrawal_date_and_keeps_attendances()
    {
        $student = $this->createStudent('A1', '火', 'A1');
        $this->createAttendance($student, '2026-12-08');

        // 月末
        $this->actingAs($this->staff, 'staff')
            ->patch(route('admin.students.update', $student), $this->inputFor($student, ['withdrawn_on' => '2026-12-31']))
            ->assertSessionHasNoErrors();
        $this->assertSame('2026-12-31', $student->refresh()->withdrawn_on?->toDateString());

        // 日付を指定（今日より前にしても、出席記録は消さない）
        $this->actingAs($this->staff, 'staff')
            ->patch(route('admin.students.update', $student), $this->inputFor($student, ['withdrawn_on' => '2026-12-01']))
            ->assertRedirect(route('admin.students.index', ['status' => 'withdrawn']));
        $this->assertSame('2026-12-01', $student->refresh()->withdrawn_on?->toDateString());
        $this->assertSame(1, Attendance::where('student_id', $student->id)->count());
    }

    public function test_update_rejects_withdrawal_date_out_of_range()
    {
        $student = $this->createStudent('A1', '火', 'A1');

        // 先月末より前・1年先の月末より後は選べない
        foreach (['2026-11-29', '2028-01-01'] as $date) {
            $this->actingAs($this->staff, 'staff')
                ->patch(route('admin.students.update', $student), $this->inputFor($student, ['withdrawn_on' => $date]))
                ->assertSessionHasErrors(['withdrawn_on' => '退会日は、選択肢の範囲の中で選んでください。']);
        }
    }

    public function test_update_of_withdrawn_student_ignores_placement_leave_and_withdrawal()
    {
        $student = $this->createStudent('A1', '火', 'A1', ['withdrawn_on' => '2026-09-30']);
        $friday = $this->section('A1', '金');

        $response = $this->actingAs($this->staff, 'staff')->patch(route('admin.students.update', $student), [
            ...$this->inputFor($student, ['name' => '佐藤 そら']),
            'section_id' => $friday->id,
            'leave_from' => '2027-01',
            'withdrawn_on' => '',
        ]);

        $response->assertRedirect(route('admin.students.index', ['status' => 'withdrawn']));

        $student->refresh();
        $this->assertSame('佐藤 そら', $student->name);
        $this->assertNotSame($friday->id, $student->section_id);
        $this->assertNull($student->leave_from);
        $this->assertSame('2026-09-30', $student->withdrawn_on?->toDateString());
    }

    public function test_update_from_guardian_returns_to_the_guardian_it_was_opened_from()
    {
        // 佐藤 陽子さんの編集画面から開き、保護者を別の人に変えて保存しても、開いた元の佐藤 陽子さんに戻る
        $student = $this->createStudent('A1', '火', 'A1');
        $other = Guardian::factory()->create(['member_code' => '0002']);

        $this->actingAs($this->staff, 'staff')
            ->patch(
                route('admin.students.update', ['student' => $student, 'from' => 'guardian', 'guardian' => $this->guardian->id]),
                $this->inputFor($student, ['guardian_id' => $other->id]),
            )
            ->assertRedirect(route('admin.guardians.edit', $this->guardian));

        $this->assertSame($other->id, $student->refresh()->guardian_id);
    }

    public function test_update_from_guardian_without_guardian_id_returns_to_the_students_guardian()
    {
        // 元の保護者の ID が無いときは、生徒の（保存したあとの）保護者の編集画面に戻る
        $student = $this->createStudent('A1', '火', 'A1');

        $this->actingAs($this->staff, 'staff')
            ->patch(route('admin.students.update', ['student' => $student, 'from' => 'guardian']), $this->inputFor($student))
            ->assertRedirect(route('admin.guardians.edit', $this->guardian));
    }

    // ---- 再入会 ----

    public function test_rejoin_clears_withdrawal_and_leave_and_sets_new_placement()
    {
        $student = $this->createStudent('A1', '火', 'A1', [
            'name' => '山口 けんた',
            'leave_from' => '2026-07-01',
            'leave_until' => null,
            'withdrawn_on' => '2026-09-30',
        ]);
        $b1 = SchoolClass::where('code', 'B1')->firstOrFail();
        $section = $this->section('B', '土');

        $response = $this->actingAs($this->staff, 'staff')->patch(route('admin.students.rejoin', $student), [
            'grade' => '小3',
            'school_class_id' => $b1->id,
            'section_id' => $section->id,
        ]);

        $response->assertRedirect(route('admin.students.edit', $student));
        $response->assertInertiaFlash('toast', ['type' => 'success', 'message' => '山口 けんたさんを再入会にしました']);

        $student->refresh();
        $this->assertNull($student->withdrawn_on);
        $this->assertNull($student->leave_from);
        $this->assertSame('小3', $student->grade);
        $this->assertSame($b1->id, $student->school_class_id);
        $this->assertSame($section->id, $student->section_id);
    }

    public function test_rejoin_checks_capacity_even_for_the_same_section()
    {
        $student = $this->createStudent('A1', '火', 'A1', ['withdrawn_on' => '2026-09-30']);
        foreach (range(1, 6) as $i) {
            $this->createStudent('A1', '火', 'A1');
        }

        $response = $this->actingAs($this->staff, 'staff')->patch(route('admin.students.rejoin', $student), [
            'grade' => $student->grade,
            'school_class_id' => $student->school_class_id,
            'section_id' => $student->section_id,
        ]);

        $response->assertSessionHasErrors('section_id');
        $this->assertNotNull($student->refresh()->withdrawn_on);
    }

    public function test_rejoin_shows_japanese_message_for_deleted_school_class()
    {
        $student = $this->createStudent('A1', '火', 'A1', ['withdrawn_on' => '2026-09-30']);
        // 再入会のダイアログを開いたあとに、選んだ授業クラスが削除されたとき
        $b1 = SchoolClass::where('code', 'B1')->firstOrFail();
        $section = $this->section('B', '土');
        $b1->delete();

        $this->actingAs($this->staff, 'staff')
            ->patch(route('admin.students.rejoin', $student), [
                'grade' => $student->grade,
                'school_class_id' => $b1->id,
                'section_id' => $section->id,
            ])
            ->assertSessionHasErrors([
                'school_class_id' => '選んだ授業クラスは削除されています。授業クラスを選び直してください。',
            ]);

        $this->assertNotNull($student->refresh()->withdrawn_on);
    }

    public function test_rejoin_is_rejected_for_enrolled_student()
    {
        // 退会日がまだ来ていない生徒は、退会していない
        $student = $this->createStudent('A1', '火', 'A1', ['withdrawn_on' => '2026-12-31']);

        $this->actingAs($this->staff, 'staff')
            ->patch(route('admin.students.rejoin', $student), [
                'grade' => $student->grade,
                'school_class_id' => $student->school_class_id,
                'section_id' => $student->section_id,
            ])
            ->assertSessionHasErrors('student');
    }

    // ---- 削除 ----

    public function test_destroy_soft_deletes_student_and_keeps_attendances()
    {
        $student = $this->createStudent('A1', '火', 'A1', ['name' => '田中 みお']);
        $this->createAttendance($student, '2026-12-01');

        $response = $this->actingAs($this->staff, 'staff')->delete(route('admin.students.destroy', $student));

        $response->assertRedirect(route('admin.students.index'));
        $response->assertInertiaFlash('toast', ['type' => 'success', 'message' => '田中 みおさんを削除しました']);
        $this->assertSoftDeleted($student);
        $this->assertSame(1, Attendance::where('student_id', $student->id)->count());
    }

    public function test_destroy_from_guardian_returns_to_the_guardian_edit_page()
    {
        $student = $this->createStudent('A1', '火', 'A1');

        $this->actingAs($this->staff, 'staff')
            ->delete(route('admin.students.destroy', ['student' => $student, 'from' => 'guardian', 'guardian' => $this->guardian->id]))
            ->assertRedirect(route('admin.guardians.edit', $this->guardian));
    }

    // ---- ヘルパー ----

    private function section(string $name, string $weekday): Section
    {
        return Section::where('name', $name)->where('weekday', $weekday)->firstOrFail();
    }

    /**
     * 指定した授業実施単位・授業クラスの生徒を1人作る（保護者は、ほかに指定がなければ佐藤 陽子さん）
     *
     * @param  array<string, mixed>  $attributes
     */
    private function createStudent(string $sectionName, string $weekday, string $classCode, array $attributes = []): Student
    {
        return Student::factory()->create([
            'guardian_id' => $this->guardian->id,
            'school_class_id' => SchoolClass::where('code', $classCode)->firstOrFail()->id,
            'section_id' => $this->section($sectionName, $weekday)->id,
            ...$attributes,
        ]);
    }

    /**
     * 登録のときに送る、正しい入力（基礎クラス1組・火曜）
     *
     * @return array<string, mixed>
     */
    private function validInput(): array
    {
        return [
            'name' => '佐藤 はると',
            'name_kana' => 'サトウ ハルト',
            'grade' => '年中',
            'gender' => '',
            'guardian_id' => $this->guardian->id,
            'school_class_id' => SchoolClass::where('code', 'A1')->firstOrFail()->id,
            'section_id' => $this->section('A1', '火')->id,
            'note' => '',
            'leave_from' => '',
            'leave_until' => '',
        ];
    }

    /**
     * 編集のときに送る、今の値のままの入力
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function inputFor(Student $student, array $overrides = []): array
    {
        return [
            'name' => $student->name,
            'name_kana' => $student->name_kana,
            'grade' => $student->grade,
            'gender' => $student->gender ?? '',
            'guardian_id' => $student->guardian_id,
            'school_class_id' => $student->school_class_id,
            'section_id' => $student->section_id,
            'note' => $student->note ?? '',
            'leave_from' => $student->leave_from?->format('Y-m') ?? '',
            'leave_until' => $student->leave_until?->format('Y-m') ?? '',
            'withdrawn_on' => $student->withdrawn_on?->toDateString() ?? '',
            ...$overrides,
        ];
    }

    /**
     * その生徒の授業実施単位の、指定した日の授業回に、欠席の記録を作る
     */
    /**
     * 生徒の欠席の記録を作る。補講先の日付を渡したときは、同じ授業実施単位に補講先の授業回も作り、振替にする
     */
    private function createAttendance(Student $student, string $date, ?string $makeupDate = null): Attendance
    {
        if (LessonPlan::count() === 0) {
            $this->seed(LessonPlanSeeder::class);
        }

        $lesson = Lesson::create([
            'lesson_plan_id' => LessonPlan::where('school_class_id', $student->school_class_id)
                ->where('no', Lesson::count() + 1)
                ->firstOrFail()
                ->id,
            'section_id' => $student->section_id,
            'date' => $date,
        ]);

        $makeupLesson = $makeupDate === null ? null : Lesson::create([
            'lesson_plan_id' => LessonPlan::where('school_class_id', $student->school_class_id)
                ->where('no', Lesson::count() + 1)
                ->firstOrFail()
                ->id,
            'section_id' => $student->section_id,
            'date' => $makeupDate,
        ]);

        return Attendance::create([
            'student_id' => $student->id,
            'lesson_id' => $lesson->id,
            'status' => '欠席',
            'makeup_type' => $makeupLesson === null ? '未定' : '振替',
            'makeup_lesson_id' => $makeupLesson?->id,
        ]);
    }
}
