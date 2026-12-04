<?php

namespace Tests\Feature\Admin;

use App\Models\Guardian;
use App\Models\Staff;
use App\Models\Student;
use Database\Seeders\SchoolClassSeeder;
use Database\Seeders\SectionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * 保護者一覧・登録編集画面（admin.guardians.*）のテスト。
 * 権限（full_access のみ）は AdminAuthorizationTest で確認している。
 */
class GuardianTest extends TestCase
{
    use RefreshDatabase;

    private Staff $staff;

    protected function setUp(): void
    {
        parent::setUp();

        $this->staff = Staff::factory()->create(['role' => 'full_access']);
    }

    // ---- 一覧 ----

    public function test_index_lists_guardians_in_member_code_order_with_their_students()
    {
        $this->seed([SectionSeeder::class, SchoolClassSeeder::class]);
        $second = Guardian::factory()->create(['member_code' => '0002', 'name' => '鈴木 大輔']);
        $first = Guardian::factory()->create(['member_code' => '0001', 'name' => '佐藤 直子']);
        Student::factory()->create(['guardian_id' => $first->id, 'name' => '佐藤はると']);
        Student::factory()->create(['guardian_id' => $first->id, 'name' => '佐藤あかり'])->delete();
        // 退会日を過ぎた生徒は出さない（退会日の当日までは出す）
        Student::factory()->create(['guardian_id' => $first->id, 'name' => '佐藤そら', 'withdrawn_on' => today()->subDay()->toDateString()]);
        Student::factory()->create(['guardian_id' => $first->id, 'name' => '佐藤みお', 'withdrawn_on' => today()->toDateString()]);

        $response = $this->actingAs($this->staff, 'staff')->get(route('admin.guardians.index'));

        $response->assertInertia(fn (Assert $page) => $page
            ->component('admin/guardians/index')
            ->where('total', 2)
            ->where('search', '')
            ->has('guardians', 2)
            ->where('guardians.0.id', $first->id)
            // 削除した生徒と、退会日を過ぎた生徒は出さない
            ->where('guardians.0.students', ['佐藤はると', '佐藤みお'])
            ->where('guardians.1.id', $second->id)
            ->where('guardians.1.students', []));
    }

    public function test_index_does_not_list_deleted_guardians()
    {
        Guardian::factory()->create();
        Guardian::factory()->create()->delete();

        $response = $this->actingAs($this->staff, 'staff')->get(route('admin.guardians.index'));

        $response->assertInertia(fn (Assert $page) => $page
            ->where('total', 1)
            ->has('guardians', 1));
    }

    public function test_index_searches_name_kana_member_code_and_student_name()
    {
        $this->seed([SectionSeeder::class, SchoolClassSeeder::class]);
        $sato = Guardian::factory()->create(['member_code' => '0001', 'name' => '佐藤 直子', 'name_kana' => 'サトウ ナオコ']);
        $suzuki = Guardian::factory()->create(['member_code' => '0002', 'name' => '鈴木 大輔', 'name_kana' => 'スズキ ダイスケ']);
        Student::factory()->create(['guardian_id' => $suzuki->id, 'name' => '鈴木ゆい', 'name_kana' => 'スズキユイ']);

        $search = fn (string $q) => $this->actingAs($this->staff, 'staff')
            ->get(route('admin.guardians.index', ['q' => $q]));

        // 名前
        $search('佐藤')->assertInertia(fn (Assert $page) => $page
            ->where('search', '佐藤')
            ->where('total', 2)
            ->has('guardians', 1)
            ->where('guardians.0.id', $sato->id));

        // 名前カナ（ひらがなで入力しても見つかる）
        $search('すずき')->assertInertia(fn (Assert $page) => $page
            ->has('guardians', 1)
            ->where('guardians.0.id', $suzuki->id));

        // 会員番号
        $search('0001')->assertInertia(fn (Assert $page) => $page
            ->has('guardians', 1)
            ->where('guardians.0.id', $sato->id));

        // 生徒の名前
        $search('ゆい')->assertInertia(fn (Assert $page) => $page
            ->has('guardians', 1)
            ->where('guardians.0.id', $suzuki->id));

        // 生徒のカナ（半角カナで入力しても見つかる）
        $search('ｽｽﾞｷﾕｲ')->assertInertia(fn (Assert $page) => $page
            ->has('guardians', 1)
            ->where('guardians.0.id', $suzuki->id));

        // どれにも当たらない
        $search('山田')->assertInertia(fn (Assert $page) => $page
            ->where('total', 2)
            ->has('guardians', 0));
    }

    public function test_index_search_treats_percent_underscore_and_backslash_as_plain_characters()
    {
        $underscore = Guardian::factory()->create(['member_code' => '0001', 'name' => 'A_B', 'name_kana' => null]);
        Guardian::factory()->create(['member_code' => '0002', 'name' => 'AxB', 'name_kana' => null]);
        $percent = Guardian::factory()->create(['member_code' => '0003', 'name' => 'C%D', 'name_kana' => null]);
        Guardian::factory()->create(['member_code' => '0004', 'name' => 'CzD', 'name_kana' => null]);
        $backslash = Guardian::factory()->create(['member_code' => '0005', 'name' => 'E\\F', 'name_kana' => null]);

        $search = fn (string $q) => $this->actingAs($this->staff, 'staff')
            ->get(route('admin.guardians.index', ['q' => $q]));

        // 「_」「%」は、何にでも当たる記号ではなく、その文字として比べる（全員は当たらない）
        $search('_')->assertInertia(fn (Assert $page) => $page
            ->has('guardians', 1)
            ->where('guardians.0.id', $underscore->id));
        $search('A_B')->assertInertia(fn (Assert $page) => $page
            ->has('guardians', 1)
            ->where('guardians.0.id', $underscore->id));
        $search('%')->assertInertia(fn (Assert $page) => $page
            ->has('guardians', 1)
            ->where('guardians.0.id', $percent->id));
        $search('\\')->assertInertia(fn (Assert $page) => $page
            ->has('guardians', 1)
            ->where('guardians.0.id', $backslash->id));
    }

    public function test_index_search_ignores_spaces()
    {
        $this->seed([SectionSeeder::class, SchoolClassSeeder::class]);
        $sato = Guardian::factory()->create(['name' => '佐藤 陽子', 'name_kana' => 'サトウ ヨウコ']);
        $suzuki = Guardian::factory()->create(['name' => '鈴木 大輔', 'name_kana' => 'スズキ ダイスケ']);
        Student::factory()->create(['guardian_id' => $suzuki->id, 'name' => '鈴木　ゆい', 'name_kana' => 'スズキ ユイ']);

        $search = fn (string $q) => $this->actingAs($this->staff, 'staff')
            ->get(route('admin.guardians.index', ['q' => $q]));

        // 保存された名前に空白があっても、詰めて打てば当たる
        foreach (['佐藤陽子', '佐藤 陽子', '佐藤　陽子', 'さとうようこ', 'サトウ　ヨウコ'] as $q) {
            $search($q)->assertInertia(fn (Assert $page) => $page
                ->has('guardians', 1)
                ->where('guardians.0.id', $sato->id));
        }

        // 生徒の名前（全角の空白入り）・カナも同じ
        foreach (['鈴木ゆい', 'すずき ゆい'] as $q) {
            $search($q)->assertInertia(fn (Assert $page) => $page
                ->has('guardians', 1)
                ->where('guardians.0.id', $suzuki->id));
        }

        // 画面には、入力した文字をそのまま返す（全角の空白は半角にそろえる）
        $search('佐藤　陽子')->assertInertia(fn (Assert $page) => $page
            ->where('search', '佐藤 陽子'));
    }

    // ---- 登録 ----

    public function test_create_page_is_rendered()
    {
        $this->actingAs($this->staff, 'staff')
            ->get(route('admin.guardians.create'))
            ->assertInertia(fn (Assert $page) => $page->component('admin/guardians/create'));
    }

    public function test_store_issues_member_code_and_initial_password()
    {
        Guardian::factory()->create(['member_code' => '0007']);

        $response = $this->actingAs($this->staff, 'staff')->post(route('admin.guardians.store'), [
            'name' => '山田 花子',
            'name_kana' => 'ヤマダ ハナコ',
            'email' => 'hanako@example.com',
        ]);

        $guardian = Guardian::where('name', '山田 花子')->firstOrFail();

        $this->assertSame('0008', $guardian->member_code);
        $this->assertSame('ヤマダ ハナコ', $guardian->name_kana);
        $this->assertSame('hanako@example.com', $guardian->email);

        // 保存したら一覧に戻す（編集画面の「パスワードを再発行」で迷わせないため）。
        // 初期パスワードは一度だけのフラッシュで渡し、データベースにはハッシュだけを残す。
        // 一覧の上でダイアログを出すので、誰の会員番号・名前かも一緒に渡す
        $response->assertRedirect(route('admin.guardians.index'));
        $flash = session('inertia.flash_data');
        $this->assertSame('created', $flash['issuedPassword']['kind']);
        $this->assertSame('0008', $flash['issuedPassword']['member_code']);
        $this->assertSame('山田 花子', $flash['issuedPassword']['name']);
        $password = $flash['issuedPassword']['password'];
        $this->assertMatchesRegularExpression('/^[A-Za-z0-9]{10}$/', $password);
        $this->assertNotSame($password, $guardian->password);
        $this->assertTrue(Hash::check($password, $guardian->password));
    }

    public function test_store_does_not_reuse_member_code_of_deleted_guardian()
    {
        Guardian::factory()->create(['member_code' => '0003']);
        Guardian::factory()->create(['member_code' => '0004'])->delete();

        $this->actingAs($this->staff, 'staff')->post(route('admin.guardians.store'), ['name' => '山田 花子']);

        $this->assertSame('0005', Guardian::where('name', '山田 花子')->value('member_code'));
    }

    public function test_store_starts_from_0001_and_ignores_staff_member_codes()
    {
        Staff::factory()->create(['member_code' => '5001']);

        $this->actingAs($this->staff, 'staff')->post(route('admin.guardians.store'), ['name' => '山田 花子']);

        $this->assertSame('0001', Guardian::where('name', '山田 花子')->value('member_code'));
    }

    public function test_store_compares_member_codes_as_numbers()
    {
        // 4桁の0埋めになっていない番号があっても、数字として一番大きい番号の次を振る
        // （文字列のまま比べると「9」が「15」より大きくなる）
        Guardian::factory()->create(['member_code' => '9']);
        Guardian::factory()->create(['member_code' => '15'])->delete();
        Guardian::factory()->create(['member_code' => '0012']);

        $this->actingAs($this->staff, 'staff')->post(route('admin.guardians.store'), ['name' => '山田 花子']);

        $this->assertSame('0016', Guardian::where('name', '山田 花子')->value('member_code'));
    }

    public function test_store_fails_when_member_codes_run_out()
    {
        Guardian::factory()->create(['member_code' => '4999']);

        $response = $this->actingAs($this->staff, 'staff')->post(route('admin.guardians.store'), ['name' => '山田 花子']);

        $response->assertSessionHasErrors('member_code');
        $this->assertDatabaseMissing('guardians', ['name' => '山田 花子']);
    }

    public function test_store_requires_name_and_keeps_kana_and_email_optional()
    {
        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.guardians.store'), ['name' => '', 'name_kana' => '', 'email' => ''])
            ->assertSessionHasErrors(['name' => '名前を入力してください。'])
            ->assertSessionDoesntHaveErrors(['name_kana', 'email']);

        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.guardians.store'), ['name' => '山田 花子', 'name_kana' => '', 'email' => ''])
            ->assertSessionHasNoErrors();

        $guardian = Guardian::where('name', '山田 花子')->firstOrFail();
        $this->assertNull($guardian->name_kana);
        $this->assertNull($guardian->email);
    }

    public function test_store_converts_hiragana_kana_to_katakana_and_rejects_other_characters()
    {
        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.guardians.store'), ['name' => '山田 花子', 'name_kana' => ' やまだ　はなこ '])
            ->assertSessionHasNoErrors();

        $this->assertSame('ヤマダ ハナコ', Guardian::where('name', '山田 花子')->value('name_kana'));

        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.guardians.store'), ['name' => '山田 太郎', 'name_kana' => 'Yamada'])
            ->assertSessionHasErrors(['name_kana' => '名前カナは全角カタカナで入力してください。']);
    }

    public function test_store_squishes_spaces_in_name_to_single_half_width_space()
    {
        // 全角の空白・続いた空白・前後の空白
        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.guardians.store'), ['name' => '　山田　　花子 ', 'name_kana' => ' ヤマダ 　ハナコ　'])
            ->assertSessionHasNoErrors();

        $guardian = Guardian::where('name', '山田 花子')->firstOrFail();
        $this->assertSame('ヤマダ ハナコ', $guardian->name_kana);

        // 空白だけのときは、名前は未入力のエラーになり、名前カナは未入力として扱う
        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.guardians.store'), ['name' => '　 ', 'name_kana' => '　'])
            ->assertSessionHasErrors(['name' => '名前を入力してください。'])
            ->assertSessionDoesntHaveErrors(['name_kana']);
    }

    public function test_update_squishes_spaces_in_name_to_single_half_width_space()
    {
        $guardian = Guardian::factory()->create(['name' => '山田 花子', 'name_kana' => 'ヤマダ ハナコ']);

        $this->actingAs($this->staff, 'staff')
            ->patch(route('admin.guardians.update', $guardian), ['name' => '山田　　春子　', 'name_kana' => 'やまだ　はるこ'])
            ->assertSessionHasNoErrors();

        $guardian->refresh();
        $this->assertSame('山田 春子', $guardian->name);
        $this->assertSame('ヤマダ ハルコ', $guardian->name_kana);
    }

    public function test_store_rejects_email_used_by_another_active_guardian()
    {
        Guardian::factory()->create(['email' => 'used@example.com']);
        Guardian::factory()->create(['email' => 'deleted@example.com'])->delete();

        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.guardians.store'), ['name' => '山田 花子', 'email' => 'used@example.com'])
            ->assertSessionHasErrors(['email' => 'このメールアドレスは、ほかの保護者が使っています。']);

        // 削除した保護者のメールアドレスは使える
        $this->actingAs($this->staff, 'staff')
            ->post(route('admin.guardians.store'), ['name' => '山田 太郎', 'email' => 'deleted@example.com'])
            ->assertSessionHasNoErrors();
    }

    // ---- 編集 ----

    public function test_edit_page_shows_guardian_and_students()
    {
        $this->seed([SectionSeeder::class, SchoolClassSeeder::class]);
        $guardian = Guardian::factory()->create(['member_code' => '0001', 'name_kana' => null]);
        $student = Student::factory()->create(['guardian_id' => $guardian->id, 'name' => '佐藤はると', 'grade' => '小4']);
        $withdrawn = Student::factory()->create([
            'guardian_id' => $guardian->id,
            'name' => '佐藤あかり',
            'grade' => '小6',
            'withdrawn_on' => today()->subDay()->toDateString(),
        ]);

        $response = $this->actingAs($this->staff, 'staff')->get(route('admin.guardians.edit', $guardian));

        $response->assertInertia(fn (Assert $page) => $page
            ->component('admin/guardians/edit')
            ->where('guardian.id', $guardian->id)
            ->where('guardian.member_code', '0001')
            ->where('guardian.name_kana', null)
            ->where('guardian.email', $guardian->email)
            // 退会した生徒も出し、画面で「退会」のバッジを付ける
            ->where('guardian.students', [
                [
                    'id' => $student->id,
                    'name' => '佐藤はると',
                    'school_class' => $student->schoolClass->display_name,
                    'grade' => '小4',
                    'withdrawn_on' => null,
                    'withdrawn' => false,
                ],
                [
                    'id' => $withdrawn->id,
                    'name' => '佐藤あかり',
                    'school_class' => $withdrawn->schoolClass->display_name,
                    'grade' => '小6',
                    'withdrawn_on' => today()->subDay()->toDateString(),
                    'withdrawn' => true,
                ],
            ])
            // パスワードは渡さない
            ->missing('guardian.password'));
    }

    public function test_update_changes_name_kana_and_email_but_not_member_code()
    {
        $guardian = Guardian::factory()->create(['member_code' => '0001', 'email' => 'old@example.com']);

        $response = $this->actingAs($this->staff, 'staff')->patch(route('admin.guardians.update', $guardian), [
            'name' => '佐藤 陽子',
            'name_kana' => 'サトウ ヨウコ',
            'email' => '',
            'member_code' => '0999',
        ]);

        $response->assertRedirect(route('admin.guardians.index'));
        $response->assertInertiaFlash('toast', ['type' => 'success', 'message' => '保存しました']);

        $guardian->refresh();
        $this->assertSame('佐藤 陽子', $guardian->name);
        $this->assertSame('サトウ ヨウコ', $guardian->name_kana);
        $this->assertNull($guardian->email);
        $this->assertSame('0001', $guardian->member_code);
    }

    public function test_update_allows_keeping_own_email()
    {
        $guardian = Guardian::factory()->create(['email' => 'mine@example.com']);

        $this->actingAs($this->staff, 'staff')
            ->patch(route('admin.guardians.update', $guardian), ['name' => '佐藤 陽子', 'email' => 'mine@example.com'])
            ->assertSessionHasNoErrors();
    }

    // ---- 削除 ----

    public function test_destroy_soft_deletes_guardian_without_students()
    {
        $guardian = Guardian::factory()->create();

        $response = $this->actingAs($this->staff, 'staff')->delete(route('admin.guardians.destroy', $guardian));

        $response->assertRedirect(route('admin.guardians.index'));
        $response->assertInertiaFlash('toast', ['type' => 'success', 'message' => '削除しました']);
        $this->assertSoftDeleted($guardian);
    }

    public function test_destroy_is_rejected_while_guardian_has_students()
    {
        $this->seed([SectionSeeder::class, SchoolClassSeeder::class]);
        $guardian = Guardian::factory()->create();
        Student::factory()->create(['guardian_id' => $guardian->id]);

        $response = $this->actingAs($this->staff, 'staff')->delete(route('admin.guardians.destroy', $guardian));

        $response->assertSessionHasErrors('guardian');
        $this->assertNotSoftDeleted($guardian);
    }

    public function test_destroy_is_rejected_while_guardian_has_withdrawn_students()
    {
        $this->seed([SectionSeeder::class, SchoolClassSeeder::class]);
        $guardian = Guardian::factory()->create();
        Student::factory()->withdrawn()->create(['guardian_id' => $guardian->id]);

        $response = $this->actingAs($this->staff, 'staff')->delete(route('admin.guardians.destroy', $guardian));

        $response->assertSessionHasErrors(['guardian' => '生徒（退会した生徒を含む）がいる保護者は削除できません。']);
        $this->assertNotSoftDeleted($guardian);
    }

    public function test_destroy_is_allowed_after_students_are_deleted()
    {
        $this->seed([SectionSeeder::class, SchoolClassSeeder::class]);
        $guardian = Guardian::factory()->create();
        Student::factory()->create(['guardian_id' => $guardian->id])->delete();

        $this->actingAs($this->staff, 'staff')->delete(route('admin.guardians.destroy', $guardian));

        $this->assertSoftDeleted($guardian);
    }

    // ---- パスワードの再発行 ----

    public function test_reissue_password_issues_new_password_and_ends_guardian_sessions()
    {
        $guardian = Guardian::factory()->create();
        $otherGuardian = Guardian::factory()->create();
        $oldHash = $guardian->password;

        $this->insertSession('guardian-phone', guardianId: $guardian->id);
        $this->insertSession('other-guardian', guardianId: $otherGuardian->id);
        $this->insertSession('staff-pc', staffId: $this->staff->id);

        $response = $this->actingAs($this->staff, 'staff')->post(route('admin.guardians.reissue-password', $guardian));

        // 再発行のあとは、編集画面のままダイアログを出す
        $response->assertRedirect(route('admin.guardians.edit', $guardian));
        $flash = session('inertia.flash_data');
        $this->assertSame('reissued', $flash['issuedPassword']['kind']);
        $this->assertSame($guardian->member_code, $flash['issuedPassword']['member_code']);
        $this->assertSame($guardian->name, $flash['issuedPassword']['name']);

        $guardian->refresh();
        $this->assertNotSame($oldHash, $guardian->password);
        $this->assertTrue(Hash::check($flash['issuedPassword']['password'], $guardian->password));

        // その保護者のセッションだけを消す
        $this->assertDatabaseMissing('sessions', ['id' => 'guardian-phone']);
        $this->assertDatabaseHas('sessions', ['id' => 'other-guardian']);
        $this->assertDatabaseHas('sessions', ['id' => 'staff-pc']);
    }

    public function test_reissue_password_logs_out_only_the_guardian_in_the_current_session()
    {
        $guardian = Guardian::factory()->create();

        // 同じブラウザで、スタッフと保護者の両方としてログインしている
        $this->actingAs($guardian, 'guardian');
        $this->actingAs($this->staff, 'staff')->post(route('admin.guardians.reissue-password', $guardian));

        $this->assertGuest('guardian');
        $this->assertAuthenticatedAs($this->staff, 'staff');
    }

    private function insertSession(string $id, ?int $guardianId = null, ?int $staffId = null): void
    {
        DB::table('sessions')->insert([
            'id' => $id,
            'guardian_id' => $guardianId,
            'staff_id' => $staffId,
            'payload' => base64_encode(serialize([])),
            'last_activity' => now()->timestamp,
        ]);
    }
}
