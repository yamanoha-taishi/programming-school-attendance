import { Head, useForm } from '@inertiajs/react';
import { useUnsavedChangesGuard } from '@/components/admin/guardian-form';
import PageHeader from '@/components/admin/page-header';
import StudentForm from '@/components/admin/student-form';
import { fromGuardianQuery, omitKeys } from '@/lib/student';
import { edit as editGuardian } from '@/routes/admin/guardians';
import { index, store } from '@/routes/admin/students';
import type { StudentFormData, StudentFormOptions } from '@/types';

export default function StudentsCreate({
    guardianId,
    fromGuardianId,
    ...options
}: StudentFormOptions & {
    // 保護者の編集画面の「＋ 生徒を追加」から来たときの保護者（選んだ状態で始める）
    guardianId: number | null;
    // 保護者の編集画面から来たときの、開いた元の保護者。戻る・保存のあとはこの保護者の編集画面へ戻す
    // （登録で別の保護者を選んでも、元の保護者に戻る）
    fromGuardianId: number | null;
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

    const backHref =
        fromGuardianId !== null
            ? editGuardian(fromGuardianId).url
            : index().url;

    function submit() {
        form.transform((data) => omitKeys(data, ['withdrawn_on']));
        form.post(store({ query: fromGuardianQuery(fromGuardianId) }).url);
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
                    creating
                />
            </div>

            {dialog}
        </>
    );
}
