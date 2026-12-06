import { Link, router } from '@inertiajs/react';
import type { InertiaFormProps } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent, MouseEvent } from 'react';
import ConfirmDialog from '@/components/admin/confirm-dialog';
import FieldLabel from '@/components/field-label';
import {
    FieldError,
    FormErrorSummary,
    fieldErrorProps,
} from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { GuardianFormData } from '@/types';

/**
 * 未保存の変更があるときに、「‹ 戻る」「キャンセル」で画面を離れる前に確認を出す。
 * guard(href) を「戻る」「キャンセル」の onClick に渡し、dialog を画面に置く。
 * 「戻る」ではなく別の画面へ移るとき（プロフィール設定の下のタブバー）は、text で見出しとボタンの文を変える
 */
export function useUnsavedChangesGuard(
    isDirty: boolean,
    text: { title: string; confirmLabel: string } = {
        title: '保存せずに戻りますか？',
        confirmLabel: '保存せずに戻る',
    },
) {
    const [pendingHref, setPendingHref] = useState<string | null>(null);

    function guard(href: string) {
        return (event: MouseEvent) => {
            if (!isDirty) {
                return;
            }

            event.preventDefault();
            setPendingHref(href);
        };
    }

    const dialog = (
        <ConfirmDialog
            open={pendingHref !== null}
            onCancel={() => setPendingHref(null)}
            onConfirm={() => {
                if (pendingHref !== null) {
                    router.visit(pendingHref);
                }

                setPendingHref(null);
            }}
            title={text.title}
            message="入力した内容は消えます。"
            cancelLabel="編集を続ける"
            confirmLabel={text.confirmLabel}
            tone="danger"
        />
    );

    return { guard, dialog };
}

// 欄のあるエラーのキー。ほかのキー（会員番号を使い切った、など）は、バナーに文を出す
const FIELDS = ['name', 'name_kana', 'email'] as const;

// 保護者の登録・編集の入力欄（名前・名前カナ・メールアドレス）と、［キャンセル］［保存］
export default function GuardianForm({
    form,
    onSubmit,
    cancelHref,
    onCancelClick,
}: {
    form: InertiaFormProps<GuardianFormData>;
    onSubmit: () => void;
    cancelHref: string;
    onCancelClick: (event: MouseEvent) => void;
}) {
    const { errors } = form;

    // 欄を入力し直したら、その欄のエラーを消す
    function update(key: keyof GuardianFormData, value: string) {
        form.setData(key, value);
        form.clearErrors(key);
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSubmit();
    }

    return (
        <form onSubmit={submit} noValidate className="grid gap-5">
            <FormErrorSummary errors={errors} fields={FIELDS} />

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
                    placeholder="例：佐藤 陽子"
                    {...fieldErrorProps('name', errors.name)}
                />
                <FieldError inputId="name" message={errors.name} />
            </div>

            <div className="grid gap-2">
                <FieldLabel htmlFor="name_kana">名前カナ</FieldLabel>
                <Input
                    id="name_kana"
                    name="name_kana"
                    value={form.data.name_kana}
                    onChange={(event) =>
                        update('name_kana', event.target.value)
                    }
                    autoComplete="off"
                    placeholder="例：サトウ ヨウコ"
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
                    登録しない場合は、保護者が初めてログインしたあとに自分で登録できます。
                </p>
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
