<?php

namespace Tests\Feature\Admin;

use App\Models\Guardian;
use App\Models\Staff;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * スタッフ一覧・登録編集画面（admin.staff.*）のテスト。
 * 権限（full_access のみ）は AdminAuthorizationTest で確認している。
 */
class StaffTest extends TestCase
{
    use RefreshDatabase;

    // ログインして操作するスタッフ（自分）
    private Staff $me;

    protected function setUp(): void
    {
        parent::setUp();

        $this->me = Staff::factory()->create([
            'member_code' => '5001',
            'name' => '山田 太郎',
            'name_kana' => 'ヤマダ タロウ',
            'role' => 'full_access',
        ]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function validInput(array $overrides = []): array
    {
        return [
            'name' => '加藤 隆',
            'name_kana' => 'カトウ タカシ',
            'email' => '',
            'role' => 'attendance_only',
            'note' => '',
            ...$overrides,
        ];
    }

    // ---- 一覧 ----

    public function test_index_lists_staff_in_member_code_order_and_marks_self()
    {
        $other = Staff::factory()->create(['member_code' => '5003', 'role' => 'attendance_only']);
        $second = Staff::factory()->create(['member_code' => '5002', 'role' => 'full_access']);
        Staff::factory()->create(['member_code' => '5004'])->delete();

        $response = $this->actingAs($this->me, 'staff')->get(route('admin.staff.index'));

        $response->assertInertia(fn (Assert $page) => $page
            ->component('admin/staff/index')
            ->where('total', 3)
            ->where('search', '')
            ->has('staff', 3)
            ->where('staff.0', [
                'id' => $this->me->id,
                'member_code' => '5001',
                'name' => '山田 太郎',
                'name_kana' => 'ヤマダ タロウ',
                'role' => 'full_access',
                'is_self' => true,
            ])
            ->where('staff.1.id', $second->id)
            ->where('staff.1.is_self', false)
            ->where('staff.2.id', $other->id)
            ->where('staff.2.role', 'attendance_only'));
    }

    public function test_index_searches_name_kana_and_member_code()
    {
        $kato = Staff::factory()->create(['member_code' => '5002', 'name' => '加藤 隆', 'name_kana' => 'カトウ タカシ']);

        $search = fn (string $q) => $this->actingAs($this->me, 'staff')
            ->get(route('admin.staff.index', ['q' => $q]));

        // 名前（空白を無視する）
        $search('加藤隆')->assertInertia(fn (Assert $page) => $page
            ->where('search', '加藤隆')
            ->where('total', 2)
            ->has('staff', 1)
            ->where('staff.0.id', $kato->id));

        // 名前カナ（ひらがな・半角カナで入力しても見つかる）
        $search('かとう たかし')->assertInertia(fn (Assert $page) => $page
            ->has('staff', 1)
            ->where('staff.0.id', $kato->id));
        $search('ﾔﾏﾀﾞ')->assertInertia(fn (Assert $page) => $page
            ->has('staff', 1)
            ->where('staff.0.id', $this->me->id));

        // 会員番号
        $search('5002')->assertInertia(fn (Assert $page) => $page
            ->has('staff', 1)
            ->where('staff.0.id', $kato->id));

        // 「%」「_」はその文字として比べる
        $search('_')->assertInertia(fn (Assert $page) => $page->has('staff', 0));

        // どれにも当たらない
        $search('鈴木')->assertInertia(fn (Assert $page) => $page
            ->where('total', 2)
            ->has('staff', 0));
    }

    // ---- 登録 ----

    public function test_create_page_is_rendered()
    {
        $this->actingAs($this->me, 'staff')
            ->get(route('admin.staff.create'))
            ->assertInertia(fn (Assert $page) => $page->component('admin/staff/create'));
    }

    public function test_store_issues_member_code_and_initial_password()
    {
        Staff::factory()->create(['member_code' => '5007'])->delete();

        $response = $this->actingAs($this->me, 'staff')->post(route('admin.staff.store'), $this->validInput([
            'email' => 'kato@example.com',
            'role' => 'full_access',
            'note' => '土曜日の担当',
        ]));

        $staff = Staff::where('name', '加藤 隆')->firstOrFail();

        // 削除したスタッフの番号は使い回さない
        $this->assertSame('5008', $staff->member_code);
        $this->assertSame('カトウ タカシ', $staff->name_kana);
        $this->assertSame('kato@example.com', $staff->email);
        $this->assertSame('full_access', $staff->role);
        $this->assertSame('土曜日の担当', $staff->note);

        // 保存したら一覧に戻し、一覧の上で初期パスワードを一度だけ出す
        $response->assertRedirect(route('admin.staff.index'));
        $flash = session('inertia.flash_data');
        $this->assertSame('created', $flash['issuedPassword']['kind']);
        $this->assertSame('5008', $flash['issuedPassword']['member_code']);
        $this->assertSame('加藤 隆', $flash['issuedPassword']['name']);
        $password = $flash['issuedPassword']['password'];
        $this->assertMatchesRegularExpression('/^[A-Za-z0-9]{10}$/', $password);
        $this->assertTrue(Hash::check($password, $staff->password));
    }

    public function test_store_ignores_guardian_member_codes()
    {
        Guardian::factory()->create(['member_code' => '0001']);

        $this->actingAs($this->me, 'staff')->post(route('admin.staff.store'), $this->validInput());

        $this->assertSame('5002', Staff::where('name', '加藤 隆')->value('member_code'));
    }

    public function test_store_requires_name_kana_and_role()
    {
        $this->actingAs($this->me, 'staff')
            ->post(route('admin.staff.store'), $this->validInput(['name' => '', 'name_kana' => '', 'role' => '']))
            ->assertSessionHasErrors([
                'name' => '名前を入力してください。',
                'name_kana' => '名前カナを入力してください。',
                'role' => '権限を選んでください。',
            ]);

        $this->actingAs($this->me, 'staff')
            ->post(route('admin.staff.store'), $this->validInput(['role' => 'admin']))
            ->assertSessionHasErrors(['role' => '権限は、選択肢の中から選んでください。']);

        $this->assertDatabaseMissing('staff', ['name' => '加藤 隆']);
    }

    public function test_store_keeps_email_and_note_optional()
    {
        $this->actingAs($this->me, 'staff')
            ->post(route('admin.staff.store'), $this->validInput())
            ->assertSessionHasNoErrors();

        $staff = Staff::where('name', '加藤 隆')->firstOrFail();
        $this->assertNull($staff->email);
        $this->assertNull($staff->note);
    }

    public function test_store_limits_note_to_1000_characters()
    {
        $this->actingAs($this->me, 'staff')
            ->post(route('admin.staff.store'), $this->validInput(['note' => str_repeat('あ', 1001)]))
            ->assertSessionHasErrors('note');

        $this->actingAs($this->me, 'staff')
            ->post(route('admin.staff.store'), $this->validInput(['note' => str_repeat('あ', 1000)]))
            ->assertSessionHasNoErrors();
    }

    public function test_store_normalizes_name_and_kana()
    {
        $this->actingAs($this->me, 'staff')
            ->post(route('admin.staff.store'), $this->validInput(['name' => '　加藤　　隆 ', 'name_kana' => 'かとう　ﾀｶｼ']))
            ->assertSessionHasNoErrors();

        $this->assertSame('カトウ タカシ', Staff::where('name', '加藤 隆')->value('name_kana'));

        $this->actingAs($this->me, 'staff')
            ->post(route('admin.staff.store'), $this->validInput(['name' => '佐藤 健', 'name_kana' => 'Sato']))
            ->assertSessionHasErrors(['name_kana' => '名前カナは全角カタカナで入力してください。']);
    }

    public function test_store_rejects_email_used_by_another_active_staff_but_allows_guardian_email()
    {
        Staff::factory()->create(['email' => 'used@example.com']);
        Staff::factory()->create(['email' => 'deleted@example.com'])->delete();
        Guardian::factory()->create(['email' => 'guardian@example.com']);

        $this->actingAs($this->me, 'staff')
            ->post(route('admin.staff.store'), $this->validInput(['email' => 'used@example.com']))
            ->assertSessionHasErrors(['email' => 'このメールアドレスは、ほかのスタッフが使っています。']);

        // 削除したスタッフのメールアドレスは使える
        $this->actingAs($this->me, 'staff')
            ->post(route('admin.staff.store'), $this->validInput(['email' => 'deleted@example.com']))
            ->assertSessionHasNoErrors();

        // 保護者と同じアドレスも登録できる
        $this->actingAs($this->me, 'staff')
            ->post(route('admin.staff.store'), $this->validInput(['name' => '佐藤 健', 'email' => 'guardian@example.com']))
            ->assertSessionHasNoErrors();
    }

    // ---- 編集 ----

    public function test_edit_page_shows_staff()
    {
        $staff = Staff::factory()->create([
            'member_code' => '5002',
            'email' => null,
            'role' => 'attendance_only',
            'note' => '土曜日の担当',
        ]);

        $response = $this->actingAs($this->me, 'staff')->get(route('admin.staff.edit', $staff));

        $response->assertInertia(fn (Assert $page) => $page
            ->component('admin/staff/edit')
            ->where('staff', [
                'id' => $staff->id,
                'member_code' => '5002',
                'name' => $staff->name,
                'name_kana' => $staff->name_kana,
                'email' => null,
                'role' => 'attendance_only',
                'note' => '土曜日の担当',
                'is_self' => false,
            ]));
    }

    public function test_edit_page_marks_self()
    {
        $this->actingAs($this->me, 'staff')
            ->get(route('admin.staff.edit', $this->me))
            ->assertInertia(fn (Assert $page) => $page->where('staff.is_self', true));
    }

    public function test_update_changes_fields_but_not_member_code()
    {
        $staff = Staff::factory()->create(['member_code' => '5002', 'email' => 'old@example.com', 'role' => 'attendance_only']);

        $response = $this->actingAs($this->me, 'staff')->patch(route('admin.staff.update', $staff), [
            ...$this->validInput(['role' => 'full_access', 'note' => 'メモ']),
            'member_code' => '5999',
        ]);

        $response->assertRedirect(route('admin.staff.index'));
        $response->assertInertiaFlash('toast', ['type' => 'success', 'message' => '保存しました']);

        $staff->refresh();
        $this->assertSame('加藤 隆', $staff->name);
        $this->assertNull($staff->email);
        $this->assertSame('full_access', $staff->role);
        $this->assertSame('メモ', $staff->note);
        $this->assertSame('5002', $staff->member_code);
    }

    public function test_update_allows_keeping_own_email()
    {
        $staff = Staff::factory()->create(['email' => 'mine@example.com']);

        $this->actingAs($this->me, 'staff')
            ->patch(route('admin.staff.update', $staff), $this->validInput(['email' => 'mine@example.com', 'role' => $staff->role]))
            ->assertSessionHasNoErrors();
    }

    public function test_update_self_can_change_name_but_not_role()
    {
        $this->actingAs($this->me, 'staff')
            ->patch(route('admin.staff.update', $this->me), $this->validInput(['role' => 'full_access']))
            ->assertSessionHasNoErrors();

        $this->assertSame('加藤 隆', $this->me->refresh()->name);

        $this->actingAs($this->me, 'staff')
            ->patch(route('admin.staff.update', $this->me), $this->validInput(['name' => '山田 次郎', 'role' => 'attendance_only']))
            ->assertSessionHasErrors(['role' => '自分の権限は変えられません。']);

        $this->me->refresh();
        $this->assertSame('full_access', $this->me->role);
        $this->assertSame('加藤 隆', $this->me->name);
    }

    public function test_lowered_staff_stays_logged_in_but_cannot_open_admin_pages()
    {
        $staff = Staff::factory()->create(['role' => 'full_access']);
        $this->insertSession('staff-phone', $staff->id);

        $this->actingAs($this->me, 'staff')
            ->patch(route('admin.staff.update', $staff), $this->validInput(['role' => 'attendance_only']))
            ->assertSessionHasNoErrors();

        // 権限は下がるが、ログイン中のセッションは消さない（ログアウトさせない）
        $this->assertSame('attendance_only', $staff->refresh()->role);
        $this->assertDatabaseHas('sessions', ['id' => 'staff-phone']);

        // 次に管理画面を開くと 403。出席記録・一覧はそのまま使える
        $this->actingAs($staff, 'staff')->get(route('admin.staff.index'))->assertForbidden();
        $this->actingAs($staff, 'staff')->get(route('admin.attendances.index'))->assertOk();
    }

    // ---- 削除 ----

    public function test_destroy_soft_deletes_staff_and_blocks_login()
    {
        $staff = Staff::factory()->create();

        $response = $this->actingAs($this->me, 'staff')->delete(route('admin.staff.destroy', $staff));

        $response->assertRedirect(route('admin.staff.index'));
        $response->assertInertiaFlash('toast', ['type' => 'success', 'message' => '削除しました']);
        $this->assertSoftDeleted($staff);

        // 削除したスタッフは会員番号でログインできない
        $this->post('/login', ['member_code' => $staff->member_code, 'password' => 'password'])
            ->assertSessionHasErrors();
    }

    public function test_destroy_self_is_rejected()
    {
        $response = $this->actingAs($this->me, 'staff')->delete(route('admin.staff.destroy', $this->me));

        $response->assertSessionHasErrors(['staff' => '自分は削除できません。']);
        $this->assertNotSoftDeleted($this->me);
    }

    // ---- パスワードの再発行 ----

    public function test_reissue_password_issues_new_password_and_ends_staff_sessions()
    {
        $staff = Staff::factory()->create();
        $oldHash = $staff->password;

        $this->insertSession('staff-phone', $staff->id);
        $this->insertSession('my-pc', $this->me->id);

        $response = $this->actingAs($this->me, 'staff')->post(route('admin.staff.reissue-password', $staff));

        // 再発行のあとは、編集画面のままダイアログを出す
        $response->assertRedirect(route('admin.staff.edit', $staff));
        $flash = session('inertia.flash_data');
        $this->assertSame('reissued', $flash['issuedPassword']['kind']);
        $this->assertSame($staff->member_code, $flash['issuedPassword']['member_code']);
        $this->assertSame($staff->name, $flash['issuedPassword']['name']);

        $staff->refresh();
        $this->assertNotSame($oldHash, $staff->password);
        $this->assertTrue(Hash::check($flash['issuedPassword']['password'], $staff->password));

        // そのスタッフのセッションだけを消す
        $this->assertDatabaseMissing('sessions', ['id' => 'staff-phone']);
        $this->assertDatabaseHas('sessions', ['id' => 'my-pc']);
    }

    public function test_reissue_own_password_is_rejected()
    {
        $oldHash = $this->me->password;

        $response = $this->actingAs($this->me, 'staff')->post(route('admin.staff.reissue-password', $this->me));

        $response->assertSessionHasErrors(['staff' => '自分のパスワードは、プロフィール設定で変更できます。']);
        $this->assertSame($oldHash, $this->me->refresh()->password);
        $this->assertAuthenticatedAs($this->me, 'staff');
    }

    private function insertSession(string $id, int $staffId): void
    {
        DB::table('sessions')->insert([
            'id' => $id,
            'guardian_id' => null,
            'staff_id' => $staffId,
            'payload' => base64_encode(serialize([])),
            'last_activity' => now()->timestamp,
        ]);
    }
}
