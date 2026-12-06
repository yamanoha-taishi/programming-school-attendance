import { Head, router, useForm } from '@inertiajs/react';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import ConfirmDialog from '@/components/admin/confirm-dialog';
import { useUnsavedChangesGuard } from '@/components/admin/guardian-form';
import PageHeader from '@/components/admin/page-header';
import { StaffRoleTag } from '@/components/admin/staff-badges';
import FieldLabel from '@/components/field-label';
import {
    FieldError,
    FormErrorSummary,
    fieldErrorProps,
} from '@/components/form-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTabGuard } from '@/layouts/staff-layout';
import { logout } from '@/routes';
import { update } from '@/routes/profile';
import { update as updatePassword } from '@/routes/profile/password';
import type { StaffRole } from '@/types';

// ログイン中の本人の情報（ProfileController@edit）
type ProfileData = {
    name: string;
    name_kana: string | null;
    email: string | null;
    member_code: string;
    // スタッフのときだけ（保護者は null）
    role: StaffRole | null;
};

type PageProps = {
    profile: ProfileData;
    passwordRules: string;
};

type BasicFormData = {
    name: string;
    name_kana: string;
    email: string;
};

type PasswordFormData = {
    current_password: string;
    password: string;
    password_confirmation: string;
};

// 欄のあるエラーのキー（基本情報・パスワードの変更）
const BASIC_FIELDS = ['name', 'name_kana', 'email'] as const;
const PASSWORD_FIELDS = [
    'current_password',
    'password',
    'password_confirmation',
] as const;

function basicFormData(profile: ProfileData): BasicFormData {
    return {
        name: profile.name,
        name_kana: profile.name_kana ?? '',
        email: profile.email ?? '',
    };
}

/**
 * プロフィール設定画面（運営向け）。保護者向けの中身は Phase 4 で作る。
 * 上から、確認の箱・基本情報・パスワードを変更・ログアウト
 */
export default function Profile({ profile, passwordRules }: PageProps) {
    const basic = useForm<BasicFormData>(basicFormData(profile));
    const password = useForm<PasswordFormData>({
        current_password: '',
        password: '',
        password_confirmation: '',
    });
    const [confirmingLogout, setConfirmingLogout] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    // 基本情報を変えて保存していないときに、下のタブバーで移ろうとしたら確認を出す（パスワードの欄は見ない）
    const { guard, dialog } = useUnsavedChangesGuard(basic.isDirty, {
        title: '保存せずに移りますか？',
        confirmLabel: '保存せずに移る',
    });
    useTabGuard(guard);

    // 欄を入力し直したら、その欄のエラーを消す
    function updateBasic(key: keyof BasicFormData, value: string) {
        basic.setData(key, value);
        basic.clearErrors(key);
    }

    function updatePasswordField(key: keyof PasswordFormData, value: string) {
        password.setData(key, value);
        password.clearErrors(key);
    }

    function saveBasic(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        basic.patch(update().url, {
            preserveScroll: true,
            // 保存した値（名前・カナはサーバーでそろえたもの）を、欄と「変更なし」の基準にする
            onSuccess: (page) => {
                const saved = basicFormData(
                    (page.props as unknown as PageProps).profile,
                );
                basic.setDefaults(saved);
                basic.setData(saved);
            },
        });
    }

    function changePassword(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        password.put(updatePassword().url, {
            preserveScroll: true,
            // 変更したら3つの欄を空に戻す。エラーのときも、打ち直してもらうため空に戻す
            onSuccess: () => password.reset(),
            onError: () =>
                password.reset(
                    'current_password',
                    'password',
                    'password_confirmation',
                ),
        });
    }

    function confirmLogout() {
        router.post(
            logout().url,
            {},
            {
                onStart: () => setLoggingOut(true),
                onFinish: () => setLoggingOut(false),
            },
        );
    }

    return (
        <>
            <Head title="プロフィール設定" />
            <PageHeader title="プロフィール設定" />

            {/* ① 確認の箱。表示だけで、入力はできない */}
            <section
                aria-label="あなたの情報"
                className="border-b border-border bg-card"
            >
                <div className="flex items-start justify-between gap-3 px-3 py-3">
                    <div className="grid gap-1.5">
                        <p className="flex flex-wrap items-baseline gap-x-2">
                            <span className="text-lg font-semibold">
                                {profile.name}
                            </span>
                            {profile.name_kana !== null && (
                                <span className="text-sm text-muted-foreground">
                                    {profile.name_kana}
                                </span>
                            )}
                        </p>
                        {profile.role !== null && (
                            <p>
                                <StaffRoleTag role={profile.role} />
                            </p>
                        )}
                    </div>
                    <p className="shrink-0 pt-1 text-sm text-muted-foreground">
                        会員番号{' '}
                        <span className="font-bold text-foreground tabular-nums">
                            {profile.member_code}
                        </span>
                    </p>
                </div>
            </section>

            <div className="grid gap-6 px-3 py-4">
                {/* ② 基本情報 */}
                <section aria-labelledby="basic-heading" className="grid gap-3">
                    <h2
                        id="basic-heading"
                        className="text-sm font-bold text-muted-foreground"
                    >
                        基本情報
                    </h2>
                    <form
                        onSubmit={saveBasic}
                        noValidate
                        className="grid gap-5"
                    >
                        <FormErrorSummary
                            errors={basic.errors}
                            fields={BASIC_FIELDS}
                        />

                        <div className="grid gap-2">
                            <FieldLabel htmlFor="name" required>
                                名前
                            </FieldLabel>
                            <Input
                                id="name"
                                name="name"
                                value={basic.data.name}
                                onChange={(event) =>
                                    updateBasic('name', event.target.value)
                                }
                                required
                                autoComplete="name"
                                placeholder="例：加藤 隆"
                                {...fieldErrorProps('name', basic.errors.name)}
                            />
                            <FieldError
                                inputId="name"
                                message={basic.errors.name}
                            />
                        </div>

                        <div className="grid gap-2">
                            <FieldLabel htmlFor="name_kana" required>
                                名前カナ
                            </FieldLabel>
                            <Input
                                id="name_kana"
                                name="name_kana"
                                value={basic.data.name_kana}
                                onChange={(event) =>
                                    updateBasic('name_kana', event.target.value)
                                }
                                required
                                autoComplete="off"
                                placeholder="例：カトウ タカシ"
                                {...fieldErrorProps(
                                    'name_kana',
                                    basic.errors.name_kana,
                                )}
                            />
                            <FieldError
                                inputId="name_kana"
                                message={basic.errors.name_kana}
                            />
                        </div>

                        <div className="grid gap-2">
                            <FieldLabel htmlFor="email">
                                メールアドレス
                            </FieldLabel>
                            <Input
                                id="email"
                                name="email"
                                type="email"
                                inputMode="email"
                                value={basic.data.email}
                                onChange={(event) =>
                                    updateBasic('email', event.target.value)
                                }
                                autoComplete="email"
                                placeholder="未登録"
                                {...fieldErrorProps(
                                    'email',
                                    basic.errors.email,
                                    'email-help',
                                )}
                            />
                            <FieldError
                                inputId="email"
                                message={basic.errors.email}
                            />
                            <p
                                id="email-help"
                                className="text-sm text-muted-foreground"
                            >
                                登録すると、パスワードを忘れたときに、自分でメールから再設定できます。登録しない場合は、教室の責任者に再発行を頼んでください。
                            </p>
                        </div>

                        <Button
                            type="submit"
                            className="w-full"
                            disabled={basic.processing}
                        >
                            保存する
                        </Button>
                    </form>
                </section>

                {/* ③ パスワードを変更。項目が少なく全部必須なので「必須」のラベルは付けない */}
                <section
                    aria-labelledby="password-heading"
                    className="grid gap-3"
                >
                    <h2
                        id="password-heading"
                        className="text-sm font-bold text-muted-foreground"
                    >
                        パスワードを変更
                    </h2>
                    <form
                        onSubmit={changePassword}
                        noValidate
                        className="grid gap-5"
                    >
                        <FormErrorSummary
                            errors={password.errors}
                            fields={PASSWORD_FIELDS}
                        />

                        <div className="grid gap-2">
                            <Label htmlFor="current_password">
                                今のパスワード
                            </Label>
                            <PasswordInput
                                id="current_password"
                                name="current_password"
                                value={password.data.current_password}
                                onChange={(event) =>
                                    updatePasswordField(
                                        'current_password',
                                        event.target.value,
                                    )
                                }
                                required
                                autoComplete="current-password"
                                {...fieldErrorProps(
                                    'current_password',
                                    password.errors.current_password,
                                )}
                            />
                            <FieldError
                                inputId="current_password"
                                message={password.errors.current_password}
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="password">新しいパスワード</Label>
                            <PasswordInput
                                id="password"
                                name="password"
                                value={password.data.password}
                                onChange={(event) =>
                                    updatePasswordField(
                                        'password',
                                        event.target.value,
                                    )
                                }
                                required
                                autoComplete="new-password"
                                passwordrules={passwordRules}
                                {...fieldErrorProps(
                                    'password',
                                    password.errors.password,
                                    'password-hint',
                                )}
                            />
                            <FieldError
                                inputId="password"
                                message={password.errors.password}
                            />
                            <p
                                id="password-hint"
                                className="text-sm text-muted-foreground"
                            >
                                8文字以上で、英字と数字を含めてください
                            </p>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="password_confirmation">
                                新しいパスワード（確認用）
                            </Label>
                            <PasswordInput
                                id="password_confirmation"
                                name="password_confirmation"
                                value={password.data.password_confirmation}
                                onChange={(event) =>
                                    updatePasswordField(
                                        'password_confirmation',
                                        event.target.value,
                                    )
                                }
                                required
                                autoComplete="new-password"
                                passwordrules={passwordRules}
                                {...fieldErrorProps(
                                    'password_confirmation',
                                    password.errors.password_confirmation,
                                )}
                            />
                            <FieldError
                                inputId="password_confirmation"
                                message={password.errors.password_confirmation}
                            />
                        </div>

                        <Button
                            type="submit"
                            className="w-full"
                            disabled={password.processing}
                        >
                            変更する
                        </Button>
                    </form>
                </section>

                {/* ④ ログアウト。保存・変更のボタンから離して、一番下に置く */}
                <section
                    aria-label="ログアウト"
                    className="mt-4 border-t border-border pt-6"
                >
                    <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() => setConfirmingLogout(true)}
                    >
                        <LogOut aria-hidden />
                        ログアウトする
                    </Button>
                </section>
            </div>

            <ConfirmDialog
                open={confirmingLogout}
                onCancel={() => setConfirmingLogout(false)}
                onConfirm={confirmLogout}
                processing={loggingOut}
                title="ログアウトしますか？"
                // 基本情報を変えて保存していないときだけ、消えることを伝える（確認のダイアログは重ねない）
                message={
                    basic.isDirty ? '保存していない変更は消えます。' : undefined
                }
                confirmLabel="ログアウトする"
            />

            {dialog}
        </>
    );
}
