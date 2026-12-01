import { Link, router } from '@inertiajs/react';
import type { InertiaFormProps } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent, MouseEvent } from 'react';
import ConfirmDialog from '@/components/admin/confirm-dialog';
import FieldLabel from '@/components/field-label';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { GuardianFormData } from '@/types';

/**
 * 未保存の変更があるときに、「‹ 戻る」「キャンセル」で画面を離れる前に確認を出す。
 * guard(href) を「戻る」「キャンセル」の onClick に渡し、dialog を画面に置く
 */
export function useUnsavedChangesGuard(isDirty: boolean) {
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
            title="保存せずに戻りますか？"
            message="入力した内容は消えます。"
            cancelLabel="編集を続ける"
            confirmLabel="保存せずに戻る"
            tone="danger"
        />
    );

    return { guard, dialog };
}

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
    const messages = Object.values(form.errors).filter(
        (message): message is string => Boolean(message),
    );

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSubmit();
    }

    return (
        <form onSubmit={submit} noValidate className="grid gap-5">
            {messages.length > 0 && (
                <div
                    id="guardian-form-error"
                    role="alert"
                    className="rounded-lg border border-status-absent bg-status-absent-bg px-3 py-2.5 text-sm text-status-absent-text"
                >
                    {messages.map((message) => (
                        <p key={message}>{message}</p>
                    ))}
                </div>
            )}

            <div className="grid gap-2">
                <FieldLabel htmlFor="name" required>
                    名前
                </FieldLabel>
                <Input
                    id="name"
                    name="name"
                    value={form.data.name}
                    onChange={(event) =>
                        form.setData('name', event.target.value)
                    }
                    required
                    autoComplete="off"
                    placeholder="例：佐藤 陽子"
                    aria-invalid={form.errors.name ? true : undefined}
                />
            </div>

            <div className="grid gap-2">
                <FieldLabel htmlFor="name_kana">名前カナ</FieldLabel>
                <Input
                    id="name_kana"
                    name="name_kana"
                    value={form.data.name_kana}
                    onChange={(event) =>
                        form.setData('name_kana', event.target.value)
                    }
                    autoComplete="off"
                    placeholder="例：サトウ ヨウコ"
                    aria-invalid={form.errors.name_kana ? true : undefined}
                />
            </div>

            <div className="grid gap-2">
                <FieldLabel htmlFor="email">メールアドレス</FieldLabel>
                <Input
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    value={form.data.email}
                    onChange={(event) =>
                        form.setData('email', event.target.value)
                    }
                    autoComplete="off"
                    placeholder="未登録"
                    aria-invalid={form.errors.email ? true : undefined}
                    aria-describedby="email-help"
                />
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
