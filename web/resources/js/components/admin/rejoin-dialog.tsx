import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import SectionPicker from '@/components/admin/section-picker';
import FieldLabel from '@/components/field-label';
import {
    FieldError,
    FormErrorSummary,
    fieldErrorProps,
} from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { fromGuardianQuery } from '@/lib/student';
import { rejoin } from '@/routes/admin/students';
import type { SchoolClassOption } from '@/types';

type RejoinFormData = {
    grade: string;
    school_class_id: number | null;
    section_id: number | null;
};

// 欄のあるエラーのキー。ほかのキー（「この生徒は退会していません」など）は、バナーに文を出す
const FIELDS = ['grade', 'school_class_id', 'section_id'] as const;

/**
 * 退会した生徒の再入会。学年・授業クラス・曜日・時間を選び直す（デザイントークン定義書「再入会のダイアログ」）。
 * 保存したら編集画面のまま、トーストで知らせる（サーバーから）
 */
export default function RejoinDialog({
    open,
    onClose,
    studentId,
    subject,
    grades,
    schoolClasses,
    capacity,
    initial,
    fromGuardianId,
}: {
    open: boolean;
    onClose: () => void;
    studentId: number;
    // 灰色の箱に出す文（「山口 けんたさん（2026年9月30日で退会）」）
    subject: string;
    grades: string[];
    schoolClasses: SchoolClassOption[];
    capacity: number;
    // 選び直す欄の、はじめの値（退会したときの学年・授業クラス・曜日・時間）
    initial: RejoinFormData;
    // 保護者の編集画面から来たときの、開いた元の保護者（戻り先を持ち回す）
    fromGuardianId: number | null;
}) {
    const form = useForm<RejoinFormData>(initial);
    const { data, setData, errors } = form;
    const schoolClass = schoolClasses.find(
        (item) => item.id === data.school_class_id,
    );

    function changeSchoolClass(value: string) {
        const id = Number(value);
        const next = schoolClasses.find((item) => item.id === id);
        const keepSection = next?.sections.some(
            (section) => section.id === data.section_id,
        );

        setData((current) => ({
            ...current,
            school_class_id: id,
            section_id: keepSection ? current.section_id : null,
        }));
        form.clearErrors('school_class_id');
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.patch(
            rejoin(studentId, {
                query: fromGuardianQuery(fromGuardianId),
            }).url,
            {
                preserveScroll: true,
                onSuccess: () => onClose(),
            },
        );
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    form.clearErrors();
                    onClose();
                }
            }}
        >
            <DialogContent className="max-h-[90vh] gap-3 overflow-y-auto bg-card p-4">
                <DialogTitle className="text-base">
                    再入会しますか？
                </DialogTitle>
                <p className="rounded-lg bg-background px-3 py-2 text-xs text-muted-foreground">
                    {subject}
                </p>
                <DialogDescription className="sr-only">
                    学年・授業クラス・曜日・時間を選び直します。退会日と休会の期間は消えます。
                </DialogDescription>

                <form onSubmit={submit} noValidate className="grid gap-4">
                    <FormErrorSummary errors={errors} fields={FIELDS} />

                    <div className="grid gap-2">
                        <FieldLabel htmlFor="rejoin-grade" required>
                            学年
                        </FieldLabel>
                        <Select
                            value={data.grade}
                            onValueChange={(value) => {
                                setData('grade', value);
                                form.clearErrors('grade');
                            }}
                        >
                            <SelectTrigger
                                id="rejoin-grade"
                                className="w-full"
                                {...fieldErrorProps(
                                    'rejoin-grade',
                                    errors.grade,
                                )}
                            >
                                <SelectValue placeholder="選んでください" />
                            </SelectTrigger>
                            <SelectContent>
                                {grades.map((grade) => (
                                    <SelectItem key={grade} value={grade}>
                                        {grade}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FieldError
                            inputId="rejoin-grade"
                            message={errors.grade}
                        />
                    </div>

                    <div className="grid gap-2">
                        <FieldLabel htmlFor="rejoin-school-class" required>
                            授業クラス
                        </FieldLabel>
                        <Select
                            value={
                                data.school_class_id === null
                                    ? ''
                                    : String(data.school_class_id)
                            }
                            onValueChange={changeSchoolClass}
                        >
                            <SelectTrigger
                                id="rejoin-school-class"
                                className="w-full"
                                {...fieldErrorProps(
                                    'rejoin-school-class',
                                    errors.school_class_id,
                                )}
                            >
                                <SelectValue placeholder="選んでください" />
                            </SelectTrigger>
                            <SelectContent>
                                {schoolClasses.map((item) => (
                                    <SelectItem
                                        key={item.id}
                                        value={String(item.id)}
                                    >
                                        {item.display_name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FieldError
                            inputId="rejoin-school-class"
                            message={errors.school_class_id}
                        />
                    </div>

                    <div className="grid gap-2">
                        <FieldLabel
                            htmlFor="rejoin-section"
                            id="rejoin-section-label"
                            required
                        >
                            曜日・時間
                        </FieldLabel>
                        <SectionPicker
                            name="rejoin_section_id"
                            id="rejoin-section"
                            labelledBy="rejoin-section-label"
                            sections={schoolClass?.sections ?? null}
                            value={data.section_id}
                            onChange={(id) => {
                                setData('section_id', id);
                                form.clearErrors('section_id');
                            }}
                            capacity={capacity}
                            error={errors.section_id}
                        />
                    </div>

                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            className="flex-1"
                            onClick={() => {
                                form.clearErrors();
                                onClose();
                            }}
                        >
                            キャンセル
                        </Button>
                        <Button
                            type="submit"
                            className="flex-1"
                            disabled={form.processing}
                        >
                            再入会する
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
