<?php

namespace Tests\Feature\Settings;

use App\Models\Guardian;
use App\Models\Staff;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProfileUpdateTest extends TestCase
{
    use RefreshDatabase;

    public function test_profile_page_is_displayed()
    {
        $guardian = Guardian::factory()->create();

        $response = $this
            ->actingAs($guardian, 'guardian')
            ->get(route('profile.edit'));

        $response->assertOk();
    }

    public function test_staff_can_also_view_the_profile_page()
    {
        $staff = Staff::factory()->create();

        $response = $this
            ->actingAs($staff, 'staff')
            ->get(route('profile.edit'));

        $response->assertOk();
    }

    public function test_settings_profile_reflects_the_most_recently_logged_in_guard_when_both_are_authenticated()
    {
        // 同一ブラウザで保護者としてログイン中に、スタッフとしてログイン
        // し直した場合、設定画面はスタッフ自身のプロフィールを表示・
        // 編集対象にすべき（旧実装はauth:guardian,staffの判定順が固定で
        // 常にguardianが優先されてしまっていた）。
        $guardian = Guardian::factory()->create();
        $staff = Staff::factory()->create();

        $this->post(route('login'), [
            'member_code' => $guardian->member_code,
            'password' => 'password',
        ]);

        $this->post(route('login'), [
            'member_code' => $staff->member_code,
            'password' => 'password',
        ]);

        $response = $this->get(route('profile.edit'));

        $response->assertOk();

        $updateResponse = $this->patch(route('profile.update'), [
            'name' => 'スタッフ更新後の氏名',
            'name_kana' => $staff->name_kana,
            'email' => $staff->email,
        ]);

        $updateResponse->assertSessionHasNoErrors();

        $this->assertSame('スタッフ更新後の氏名', $staff->fresh()->name);
        $this->assertSame($guardian->name, $guardian->fresh()->name);
    }

    public function test_profile_information_can_be_updated()
    {
        $guardian = Guardian::factory()->create();

        $response = $this
            ->actingAs($guardian, 'guardian')
            ->patch(route('profile.update'), [
                'name' => 'Test Guardian',
                'email' => 'test-guardian@example.com',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('profile.edit'));

        $guardian->refresh();

        $this->assertSame('Test Guardian', $guardian->name);
        $this->assertSame('test-guardian@example.com', $guardian->email);
    }

    public function test_profile_email_must_be_unique_among_the_same_guard()
    {
        $guardian = Guardian::factory()->create();
        $otherGuardian = Guardian::factory()->create();

        $response = $this
            ->actingAs($guardian, 'guardian')
            ->patch(route('profile.update'), [
                'name' => $guardian->name,
                'email' => $otherGuardian->email,
            ]);

        $response->assertSessionHasErrors('email');
    }

    public function test_profile_email_can_match_an_account_in_the_other_guard()
    {
        // guardianとstaffが同じメールアドレスを共有することは仕様上許容されているため、
        // 一意性チェックが誤ってブロックしないことを確認する。
        $guardian = Guardian::factory()->create();
        $staff = Staff::factory()->create();

        $response = $this
            ->actingAs($guardian, 'guardian')
            ->patch(route('profile.update'), [
                'name' => $guardian->name,
                'email' => $staff->email,
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('profile.edit'));

        $this->assertSame($staff->email, $guardian->fresh()->email);
    }

    public function test_profile_email_can_be_reused_after_the_previous_owner_is_soft_deleted()
    {
        // guardian・staffはSoftDeletesを使っているため、退会済みアカウントの
        // 行はDBに残り続ける。そのメールアドレスを別の新しいguardianが
        // 使えることを確認する（バリデーション・DBのユニークインデックス
        // 両方が論理削除済みの行を除外できている必要がある）。
        $deletedGuardian = Guardian::factory()->create(['email' => 'reused@example.com']);
        $deletedGuardian->delete();

        $guardian = Guardian::factory()->create();

        $response = $this
            ->actingAs($guardian, 'guardian')
            ->patch(route('profile.update'), [
                'name' => $guardian->name,
                'email' => 'reused@example.com',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('profile.edit'));

        $this->assertSame('reused@example.com', $guardian->fresh()->email);
    }

    public function test_profile_page_passes_the_staff_profile()
    {
        $staff = Staff::factory()->create([
            'member_code' => '5003',
            'name' => '加藤 隆',
            'name_kana' => 'カトウ タカシ',
            'email' => null,
            'role' => 'attendance_only',
            'note' => '内部のメモ',
        ]);

        $this->actingAs($staff, 'staff')
            ->get(route('profile.edit'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('settings/profile')
                ->where('profile', [
                    'name' => '加藤 隆',
                    'name_kana' => 'カトウ タカシ',
                    'email' => null,
                    'member_code' => '5003',
                    'role' => 'attendance_only',
                ])
                ->has('passwordRules'));
    }

    public function test_profile_page_passes_no_role_for_a_guardian()
    {
        $guardian = Guardian::factory()->create();

        $this->actingAs($guardian, 'guardian')
            ->get(route('profile.edit'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('profile.member_code', $guardian->member_code)
                ->where('profile.role', null));
    }

    public function test_staff_name_and_kana_are_normalized_before_saving()
    {
        $staff = Staff::factory()->create();

        $this->actingAs($staff, 'staff')
            ->patch(route('profile.update'), [
                'name' => '　加藤　　隆 ',
                'name_kana' => 'かとう　ﾀｶｼ',
                'email' => '',
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('profile.edit'))
            ->assertInertiaFlash('toast', ['type' => 'success', 'message' => 'プロフィールを保存しました']);

        $staff->refresh();

        $this->assertSame('加藤 隆', $staff->name);
        $this->assertSame('カトウ タカシ', $staff->name_kana);
    }

    public function test_staff_name_kana_is_required()
    {
        $staff = Staff::factory()->create();

        $this->actingAs($staff, 'staff')
            ->patch(route('profile.update'), [
                'name' => $staff->name,
                'name_kana' => '　',
                'email' => '',
            ])
            ->assertSessionHasErrors(['name_kana' => '名前カナを入力してください。']);
    }

    public function test_name_kana_must_be_katakana()
    {
        $staff = Staff::factory()->create();

        $this->actingAs($staff, 'staff')
            ->patch(route('profile.update'), [
                'name' => $staff->name,
                'name_kana' => 'Kato',
                'email' => '',
            ])
            ->assertSessionHasErrors(['name_kana' => '名前カナは全角カタカナで入力してください。']);
    }

    public function test_guardian_name_kana_is_optional()
    {
        $guardian = Guardian::factory()->create();

        $this->actingAs($guardian, 'guardian')
            ->patch(route('profile.update'), [
                'name' => $guardian->name,
                'name_kana' => '',
                'email' => '',
            ])
            ->assertSessionHasNoErrors();

        $this->assertNull($guardian->fresh()->name_kana);
    }

    public function test_staff_can_clear_the_email()
    {
        $staff = Staff::factory()->create(['email' => 'kato@example.com']);

        $this->actingAs($staff, 'staff')
            ->patch(route('profile.update'), [
                'name' => $staff->name,
                'name_kana' => $staff->name_kana,
                'email' => '',
            ])
            ->assertSessionHasNoErrors();

        $this->assertNull($staff->fresh()->email);
    }

    public function test_staff_email_must_be_unique_among_staff()
    {
        $staff = Staff::factory()->create();
        $other = Staff::factory()->create(['email' => 'taken@example.com']);

        $this->actingAs($staff, 'staff')
            ->patch(route('profile.update'), [
                'name' => $staff->name,
                'name_kana' => $staff->name_kana,
                'email' => $other->email,
            ])
            ->assertSessionHasErrors(['email' => 'このメールアドレスは、ほかのスタッフが使っています。']);
    }

    public function test_staff_cannot_change_their_own_role_or_member_code()
    {
        $staff = Staff::factory()->create(['member_code' => '5004', 'role' => 'attendance_only']);

        $this->actingAs($staff, 'staff')
            ->patch(route('profile.update'), [
                'name' => $staff->name,
                'name_kana' => $staff->name_kana,
                'email' => '',
                'role' => 'full_access',
                'member_code' => '5999',
            ])
            ->assertSessionHasNoErrors();

        $staff->refresh();

        $this->assertSame('attendance_only', $staff->role);
        $this->assertSame('5004', $staff->member_code);
    }

    public function test_account_deletion_and_appearance_routes_do_not_exist()
    {
        $this->assertFalse(Route::has('profile.destroy'));
        $this->assertFalse(Route::has('appearance.edit'));
    }
}
