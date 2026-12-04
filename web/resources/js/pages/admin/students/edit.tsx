import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { toast } from 'sonner';
import ConfirmDialog from '@/components/admin/confirm-dialog';
import { useUnsavedChangesGuard } from '@/components/admin/guardian-form';
import PageHeader from '@/components/admin/page-header';
import RejoinDialog from '@/components/admin/rejoin-dialog';
import StudentForm, { Notice } from '@/components/admin/student-form';
import { Button } from '@/components/ui/button';
import { formatFullDate, fromGuardianQuery, omitKeys } from '@/lib/student';
import { edit as editGuardian } from '@/routes/admin/guardians';
import { destroy, index, update } from '@/routes/admin/students';
import type {
    StudentDetail,
    StudentFormData,
    StudentFormOptions,
    UpcomingAttendance,
} from '@/types';

type Props = StudentFormOptions & {
    student: StudentDetail;
    // その生徒の、元の授業回か補講先の日付が今日以降の出席記録（元の授業回の日付の古い順）
    upcomingAttendanceDates: UpcomingAttendance[];
    // 保護者の編集画面から来たときの、開いた元の保護者。戻る・保存・削除のあとはこの保護者の編集画面へ戻す
    // （編集で保護者を変えても、元の保護者に戻る）
    fromGuardianId: number | null;
    // 退会日の月末の選択肢と、「日付を指定する」で選べる範囲
    withdrawalMonthEnds: string[];
    withdrawalRange: [string, string];
    today: string;
};

export default function StudentsEdit(props: Props) {
    // 再入会のあとは、選べる欄（授業・休会・退会）が変わるので、入力欄を作り直す
    return <StudentEditor key={String(props.student.withdrawn)} {...props} />;
}

function StudentEditor({
    student,
    upcomingAttendanceDates,
    fromGuardianId,
    withdrawalMonthEnds,
    withdrawalRange,
    today,
    ...options
}: Props) {
    const form = useForm<StudentFormData>({
        name: student.name,
        name_kana: student.name_kana,
        grade: student.grade,
        gender: student.gender ?? '',
        guardian_id: student.guardian_id,
        school_class_id: student.school_class_id,
        section_id: student.section_id,
        note: student.note ?? '',
        leave_from: student.leave_from ?? '',
        leave_until: student.leave_until ?? '',
        withdrawn_on: student.withdrawn_on ?? '',
    });
    const { guard, dialog } = useUnsavedChangesGuard(form.isDirty);
    const [confirming, setConfirming] = useState<'delete' | 'rejoin' | null>(
        null,
    );
    const [processing, setProcessing] = useState(false);

    const fromQuery = fromGuardianQuery(fromGuardianId);
    // 戻り先：保護者の編集画面から来たら、開いた元の保護者の編集画面へ。
    // 退会した生徒は、退会した生徒の一覧へ（同じ側に戻す）
    const backHref =
        fromGuardianId !== null
            ? editGuardian(fromGuardianId).url
            : index({
                  query: student.withdrawn ? { status: 'withdrawn' } : {},
              }).url;

    const schoolClass = options.schoolClasses.find(
        (item) => item.id === student.school_class_id,
    );
    const weekday = schoolClass?.sections.find(
        (section) => section.id === student.section_id,
    )?.weekday;
    const deleteSubject = `${student.name}さん（${[
        student.grade,
        schoolClass?.display_name,
        weekday === undefined ? undefined : `${weekday}曜`,
    ]
        .filter(Boolean)
        .join('・')}）`;

    function submit() {
        // 退会した生徒は、授業・休会・退会日を送らない（再入会で選び直す）
        form.transform((data) =>
            student.withdrawn
                ? omitKeys(data, [
                      'school_class_id',
                      'section_id',
                      'leave_from',
                      'leave_until',
                      'withdrawn_on',
                  ])
                : data,
        );
        form.patch(update(student.id, { query: fromQuery }).url);
    }

    function remove() {
        router.delete(destroy(student.id, { query: fromQuery }).url, {
            onStart: () => setProcessing(true),
            onError: () => toast.error('削除できませんでした'),
            onFinish: () => {
                setProcessing(false);
                setConfirming(null);
            },
        });
    }

    return (
        <>
            <Head title="生徒を編集" />
            <PageHeader
                title="生徒を編集"
                backHref={backHref}
                onBackClick={guard(backHref)}
            />

            {/* 退会した生徒：一番上にお知らせと［再入会する］ */}
            {student.withdrawn && student.withdrawn_on !== null && (
                <div className="grid gap-2 border-b border-border bg-muted px-3 py-3">
                    <Notice>
                        {formatFullDate(student.withdrawn_on)}で退会しました。
                    </Notice>
                    <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() => setConfirming('rejoin')}
                    >
                        再入会する
                    </Button>
                </div>
            )}

            <div className="grid gap-6 px-3 py-4">
                <StudentForm
                    form={form}
                    options={options}
                    onSubmit={submit}
                    cancelHref={backHref}
                    onCancelClick={guard(backHref)}
                    withdrawn={student.withdrawn}
                    withdrawal={{
                        monthEnds: withdrawalMonthEnds,
                        range: withdrawalRange,
                        today,
                    }}
                    original={{
                        schoolClassId: student.school_class_id,
                        sectionId: student.section_id,
                    }}
                    upcomingAttendanceDates={upcomingAttendanceDates}
                />

                {/* 削除。保存のボタンから離して、一番下に置く */}
                <section
                    aria-label="削除"
                    className="mt-4 grid gap-2 border-t border-border pt-6"
                >
                    <Button
                        type="button"
                        variant="danger"
                        className="w-full"
                        onClick={() => setConfirming('delete')}
                    >
                        この生徒を削除
                    </Button>
                    <p className="text-sm text-muted-foreground">
                        まちがえて登録した生徒を消すときに使います。退会は「退会日」で設定してください。
                    </p>
                </section>
            </div>

            <ConfirmDialog
                open={confirming === 'delete'}
                onCancel={() => setConfirming(null)}
                onConfirm={remove}
                processing={processing}
                title="この生徒を削除しますか？"
                subject={deleteSubject}
                message="削除すると元に戻せません。出席記録・一覧に出なくなります。"
                confirmLabel="削除する"
                tone="danger"
            />

            {student.withdrawn && student.withdrawn_on !== null && (
                <RejoinDialog
                    open={confirming === 'rejoin'}
                    onClose={() => setConfirming(null)}
                    studentId={student.id}
                    subject={`${student.name}さん（${formatFullDate(student.withdrawn_on)}で退会）`}
                    grades={options.grades}
                    schoolClasses={options.schoolClasses}
                    capacity={options.capacity}
                    initial={{
                        grade: student.grade,
                        school_class_id: student.school_class_id,
                        section_id: student.section_id,
                    }}
                    fromGuardianId={fromGuardianId}
                />
            )}

            {dialog}
        </>
    );
}
