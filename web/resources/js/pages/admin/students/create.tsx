import { Head, useForm } from '@inertiajs/react';
import { useUnsavedChangesGuard } from '@/components/admin/guardian-form';
import PageHeader from '@/components/admin/page-header';
import StudentForm from '@/components/admin/student-form';
import { omitKeys } from '@/lib/student';
import { edit as editGuardian } from '@/routes/admin/guardians';
import { index, store } from '@/routes/admin/students';
import type { StudentFormData, StudentFormOptions } from '@/types';

export default function StudentsCreate({
    guardianId,
    from,
    ...options
}: StudentFormOptions & {
    // 保護者の編集画面の「＋ 生徒を追加」から来たときの保護者
    guardianId: number | null;
    // 保護者の編集画面から来たか（戻る・保存のあとに保護者の編集画面へ戻す）
    from: 'guardian' | null;
}) {
    const form = useForm<StudentFormData>({
        name: '',
        name_kana: '',
        grade: '',
        gender: '',
        guardian_id: guardianId,
        school_class_id: null,
        section_id: null,
        note: '',
        leave_from: '',
        leave_until: '',
        // 退会日は登録のときには送らない（下の transform で外す）
        withdrawn_on: '',
    });
    const { guard, dialog } = useUnsavedChangesGuard(form.isDirty);

    const fromGuardian = from === 'guardian' && guardianId !== null;
    const backHref = fromGuardian ? editGuardian(guardianId).url : index().url;

    function submit() {
        form.transform((data) => omitKeys(data, ['withdrawn_on']));
        form.post(
            store({ query: fromGuardian ? { from: 'guardian' } : {} }).url,
        );
    }

    return (
        <>
            <Head title="生徒を登録" />
            <PageHeader
                title="生徒を登録"
                backHref={backHref}
                onBackClick={guard(backHref)}
            />

            <div className="px-3 py-4">
                <StudentForm
                    form={form}
                    options={options}
                    onSubmit={submit}
                    cancelHref={backHref}
                    onCancelClick={guard(backHref)}
                />
            </div>

            {dialog}
        </>
    );
}
