import { Link } from '@inertiajs/react';
import type { InertiaFormProps } from '@inertiajs/react';
import type { FormEvent, MouseEvent } from 'react';
import { StaffRoleTag } from '@/components/admin/staff-badges';
import FieldLabel from '@/components/field-label';
import {
    FieldError,
    FormErrorSummary,
    fieldErrorProps,
} from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { STAFF_ROLES } from '@/lib/staff';
import { cn } from '@/lib/utils';
import type { StaffFormData, StaffRole } from '@/types';

// 欄のあるエラーのキー。ほかのキー（会員番号を使い切った、など）は、バナーに文を出す
const FIELDS = ['name', 'name_kana', 'email', 'role', 'note'] as const;

// スタッフの登録・編集の入力欄（名前・名前カナ・メールアドレス・権限・特記事項）と、［キャンセル］［保存］
export default function StaffForm({
    form,
    onSubmit,
    cancelHref,
    onCancelClick,
    isSelf = false,
}: {
    form: InertiaFormProps<StaffFormData>;
    onSubmit: () => void;
    cancelHref: string;
    onCancelClick: (event: MouseEvent) => void;
    // 自分の編集画面。権限はラジオを出さず、表示だけにする
    isSelf?: boolean;
}) {
    const { errors } = form;

    // 欄を入力し直したら、その欄のエラーを消す
    function update<K extends keyof StaffFormData>(
        key: K,
        value: StaffFormData[K],
    ) {
        form.setData((current) => ({ ...current, [key]: value }));
        form.clearErrors(key);
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSubmit();
    }

    return (
        <form onSubmit={submit} noValidate className="grid gap-5">
            {/* 自分の権限のエラーは欄が無いので、画面の側でトーストに出す */}
            <FormErrorSummary
                errors={errors}
                fields={isSelf ? FIELDS.filter((f) => f !== 'role') : FIELDS}
            />

            <div className="grid gap-2">
                <FieldLabel htmlFor="name" required>
                    名前
                </FieldLabel>
                <Input
                    id="name"
                    name="name"
                    value={form.data.name}
                    onChange={(event) => update('name', event.target.value)}
                    required
                    autoComplete="off"
                    placeholder="例：加藤 隆"
                    {...fieldErrorProps('name', errors.name)}
                />
                <FieldError inputId="name" message={errors.name} />
            </div>

            <div className="grid gap-2">
                <FieldLabel htmlFor="name_kana" required>
                    名前カナ
                </FieldLabel>
                <Input
                    id="name_kana"
                    name="name_kana"
                    value={form.data.name_kana}
                    onChange={(event) =>
                        update('name_kana', event.target.value)
                    }
                    required
                    autoComplete="off"
                    placeholder="例：カトウ タカシ"
                    {...fieldErrorProps('name_kana', errors.name_kana)}
                />
                <FieldError inputId="name_kana" message={errors.name_kana} />
            </div>

            <div className="grid gap-2">
                <FieldLabel htmlFor="email">メールアドレス</FieldLabel>
                <Input
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    value={form.data.email}
                    onChange={(event) => update('email', event.target.value)}
                    autoComplete="off"
                    placeholder="未登録"
                    {...fieldErrorProps('email', errors.email, 'email-help')}
                />
                <FieldError inputId="email" message={errors.email} />
                <p id="email-help" className="text-sm text-muted-foreground">
                    登録しない場合は、本人が初めてログインしたあとに自分で登録できます。
                </p>
            </div>

            {isSelf ? (
                // 自分の権限は変えられないので、表示だけにする（「必須」は付けない）
                <div className="grid gap-2">
                    <p className="text-sm leading-none text-muted-foreground">
                        権限
                    </p>
                    <p>
                        <StaffRoleTag role={form.data.role} />
                    </p>
                    <p className="text-sm text-muted-foreground">
                        自分の権限は変えられません。
                    </p>
                </div>
            ) : (
                <div className="grid gap-2">
                    <FieldLabel htmlFor="role" id="role-label" required>
                        権限
                    </FieldLabel>
                    <RolePicker
                        value={form.data.role}
                        onChange={(role) => update('role', role)}
                        error={errors.role}
                    />
                    <FieldError inputId="role" message={errors.role} />
                </div>
            )}

            <div className="grid gap-2">
                <FieldLabel htmlFor="note">特記事項</FieldLabel>
                <Textarea
                    id="note"
                    name="note"
                    value={form.data.note}
                    onChange={(event) => update('note', event.target.value)}
                    maxLength={1000}
                    {...fieldErrorProps('note', errors.note)}
                />
                <FieldError inputId="note" message={errors.note} />
            </div>

            <div className="flex gap-2">
                <Button asChild variant="outline">
                    <Link href={cancelHref} onClick={onCancelClick}>
                        キャンセル
                    </Link>
                </Button>
                <Button
                    type="submit"
                    className="flex-1"
                    disabled={form.processing}
                >
                    保存
                </Button>
            </div>
        </form>
    );
}

/**
 * 権限を選ぶラジオの行（生徒の「曜日・時間」の行と同じ形）。
 * 行には呼び方と、その下に説明。選択中は濃い枠と黒丸にし、青は使わない
 */
function RolePicker({
    value,
    onChange,
    error,
}: {
    value: StaffRole;
    onChange: (role: StaffRole) => void;
    error?: string;
}) {
    return (
        <div
            id="role"
            role="radiogroup"
            aria-labelledby="role-label"
            {...fieldErrorProps('role', error)}
            className="grid gap-2"
        >
            {STAFF_ROLES.map((role) => {
                const checked = role.value === value;

                return (
                    <label
                        key={role.value}
                        className={cn(
                            'flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-input bg-card px-3 py-2.5',
                            checked &&
                                'border-foreground ring-2 ring-foreground',
                        )}
                    >
                        <input
                            type="radio"
                            name="role"
                            value={role.value}
                            checked={checked}
                            onChange={() => onChange(role.value)}
                            aria-describedby={`role-${role.value}-description`}
                            className="peer sr-only"
                        />
                        {/* 丸。選択中は黒丸 */}
                        <span
                            aria-hidden
                            className={cn(
                                'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-ring',
                                checked ? 'border-foreground' : 'border-input',
                            )}
                        >
                            {checked && (
                                <span className="size-2.5 rounded-full bg-foreground" />
                            )}
                        </span>
                        <span className="grid gap-0.5">
                            <span className="text-base">{role.label}</span>
                            <span
                                id={`role-${role.value}-description`}
                                className="text-sm text-muted-foreground"
                            >
                                {role.description}
                            </span>
                        </span>
                    </label>
                );
            })}
        </div>
    );
}
