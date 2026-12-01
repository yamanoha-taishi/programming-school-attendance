import { Head, useForm } from '@inertiajs/react';
import { Info } from 'lucide-react';
import GuardianForm, {
    useUnsavedChangesGuard,
} from '@/components/admin/guardian-form';
import PageHeader from '@/components/admin/page-header';
import { index, store } from '@/routes/admin/guardians';
import type { GuardianFormData } from '@/types';

export default function GuardiansCreate() {
    const form = useForm<GuardianFormData>({
        name: '',
        name_kana: '',
        email: '',
    });
    const { guard, dialog } = useUnsavedChangesGuard(form.isDirty);
    const backHref = index().url;

    return (
        <>
            <Head title="保護者を登録" />
            <PageHeader
                title="保護者を登録"
                backHref={backHref}
                onBackClick={guard(backHref)}
            />

            <p className="flex items-start gap-1.5 border-b border-border bg-muted px-3 py-2 text-sm text-foreground">
                <Info className="mt-0.5 size-4 shrink-0" />
                保存すると、会員番号と初期パスワードが発行されます。
            </p>

            <div className="px-3 py-4">
                <GuardianForm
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
