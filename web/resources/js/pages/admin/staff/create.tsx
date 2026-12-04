import { Head, useForm } from '@inertiajs/react';
import { Info } from 'lucide-react';
import { useUnsavedChangesGuard } from '@/components/admin/guardian-form';
import PageHeader from '@/components/admin/page-header';
import StaffForm from '@/components/admin/staff-form';
import { index, store } from '@/routes/admin/staff';
import type { StaffFormData } from '@/types';

export default function StaffCreate() {
    const form = useForm<StaffFormData>({
        name: '',
        name_kana: '',
        email: '',
        // 強い権限をうっかり付けないよう、「出席記録のみ」を選んだ状態から始める
        role: 'attendance_only',
        note: '',
    });
    const { guard, dialog } = useUnsavedChangesGuard(form.isDirty);
    const backHref = index().url;

    return (
        <>
            <Head title="スタッフを登録" />
            <PageHeader
                title="スタッフを登録"
                backHref={backHref}
                onBackClick={guard(backHref)}
            />

            <p className="flex items-start gap-1.5 border-b border-border bg-muted px-3 py-2 text-sm text-foreground">
                <Info className="mt-0.5 size-4 shrink-0" />
                保存すると、会員番号と初期パスワードが発行されます。
            </p>

            <div className="px-3 py-4">
                <StaffForm
                    form={form}
                    // 保存したら一覧に戻り、一覧の上で初期パスワードを一度だけ見せる
                    onSubmit={() => form.post(store().url)}
                    cancelHref={backHref}
                    onCancelClick={guard(backHref)}
                />
            </div>

            {dialog}
        </>
    );
}
