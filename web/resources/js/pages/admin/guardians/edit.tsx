import { Head, Link, router, useForm } from '@inertiajs/react';
import { ChevronRight, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import ConfirmDialog from '@/components/admin/confirm-dialog';
import GuardianForm, {
    useUnsavedChangesGuard,
} from '@/components/admin/guardian-form';
import IssuedPasswordDialog from '@/components/admin/issued-password-dialog';
import PageHeader from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { describeGuardian } from '@/lib/guardian';
import {
    destroy,
    index,
    reissuePassword,
    update,
} from '@/routes/admin/guardians';
import {
    create as createStudent,
    edit as editStudent,
} from '@/routes/admin/students';
import type { GuardianDetail, GuardianFormData, IssuedPassword } from '@/types';

export default function GuardiansEdit({
    guardian,
}: {
    guardian: GuardianDetail;
}) {
    const form = useForm<GuardianFormData>({
        name: guardian.name,
        name_kana: guardian.name_kana ?? '',
        email: guardian.email ?? '',
    });
    const { guard, dialog } = useUnsavedChangesGuard(form.isDirty);
    const [confirming, setConfirming] = useState<'reissue' | 'delete' | null>(
        null,
    );
    const [processing, setProcessing] = useState(false);

    // 再発行した初期パスワード。画面の状態を残して送るので、同じ画面のまま、フラッシュの知らせで受け取る
    // 見出しが「パスワードを再発行しました」なので、再発行（reissued）のときだけ出す
    // （登録の保存後は一覧に戻るので、この画面では出さない）
    const [issued, setIssued] = useState<IssuedPassword | null>(null);

    useEffect(() => {
        return router.on('flash', (event) => {
            const data = event.detail.flash.issuedPassword;

            if (data?.kind === 'reissued') {
                setIssued(data);
            }
        });
    }, []);

    const backHref = index().url;
    const studentNames = guardian.students.map((student) => student.name);
    const subject = describeGuardian(guardian.name, studentNames);

    function reissue() {
        router.post(
            reissuePassword(guardian.id).url,
            {},
            {
                preserveScroll: true,
                // 基本情報を書き換えて保存していないときも、入力中の内容を消さない
                preserveState: true,
                onStart: () => setProcessing(true),
                onFinish: () => {
                    setProcessing(false);
                    setConfirming(null);
                },
            },
        );
    }

    function remove() {
        router.delete(destroy(guardian.id).url, {
            onStart: () => setProcessing(true),
            // 画面を開いたあとに生徒が登録されたときなど、サーバーで削除できなかったとき
            onError: (errors) => {
                if (errors.guardian) {
                    toast.error(errors.guardian);
                }
            },
            onFinish: () => {
                setProcessing(false);
                setConfirming(null);
            },
        });
    }

    return (
        <>
            <Head title="保護者を編集" />
            <PageHeader
                title="保護者を編集"
                backHref={backHref}
                onBackClick={guard(backHref)}
            />

            {/* ① 確認の箱。表示だけで、入力はできない */}
            <section
                aria-label="保護者の情報"
                className="border-b border-border bg-card"
            >
                <div className="flex items-start justify-between gap-3 px-3 py-3">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-lg font-semibold">
                            {guardian.name}
                        </span>
                        {guardian.name_kana && (
                            <span className="text-sm text-muted-foreground">
                                {guardian.name_kana}
                            </span>
                        )}
                    </p>
                    <p className="shrink-0 pt-1 text-sm text-muted-foreground">
                        会員番号{' '}
                        <span className="font-bold text-foreground tabular-nums">
                            {guardian.member_code}
                        </span>
                    </p>
                </div>

                <div className="border-t border-border">
                    <h2 className="px-3 pt-2.5 text-sm text-muted-foreground">
                        生徒
                    </h2>
                    {guardian.students.length === 0 ? (
                        <p className="px-3 py-2.5 text-sm text-text-faint">
                            未登録
                        </p>
                    ) : (
                        // 押すと生徒の編集画面へ。戻る・保存のあとは、この画面に戻る
                        <ul>
                            {guardian.students.map((student) => (
                                <li key={student.id}>
                                    <Link
                                        href={
                                            editStudent(student.id, {
                                                query: {
                                                    from: 'guardian',
                                                    guardian: guardian.id,
                                                },
                                            }).url
                                        }
                                        onClick={guard(
                                            editStudent(student.id, {
                                                query: {
                                                    from: 'guardian',
                                                    guardian: guardian.id,
                                                },
                                            }).url,
                                        )}
                                        className="flex min-h-11 items-center gap-2 px-3 py-2"
                                    >
                                        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
                                            <span className="text-base">
                                                {student.name}
                                            </span>
                                            {student.withdrawn && (
                                                <span className="rounded-sm bg-status-pending-bg px-1.5 py-0.5 text-xs font-semibold text-status-pending-text">
                                                    退会
                                                </span>
                                            )}
                                        </span>
                                        <span className="text-sm text-muted-foreground">
                                            {[
                                                student.school_class,
                                                student.grade,
                                            ]
                                                .filter(Boolean)
                                                .join('・')}
                                        </span>
                                        <ChevronRight className="size-4 shrink-0 text-text-faint" />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                    <div className="px-3 pt-1 pb-3">
                        <Button
                            asChild
                            variant="outline-primary"
                            className="w-full"
                        >
                            <Link
                                href={
                                    createStudent({
                                        query: {
                                            guardian: guardian.id,
                                            from: 'guardian',
                                        },
                                    }).url
                                }
                                onClick={guard(
                                    createStudent({
                                        query: {
                                            guardian: guardian.id,
                                            from: 'guardian',
                                        },
                                    }).url,
                                )}
                            >
                                <Plus />
                                生徒を追加
                            </Link>
                        </Button>
                    </div>
                </div>
            </section>

            <div className="grid gap-6 px-3 py-4">
                {/* ② パスワード */}
                <section
                    aria-labelledby="password-heading"
                    className="grid gap-2"
                >
                    <h2
                        id="password-heading"
                        className="text-sm font-bold text-muted-foreground"
                    >
                        パスワード
                    </h2>
                    <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() => setConfirming('reissue')}
                    >
                        パスワードを再発行
                    </Button>
                    <p className="text-sm text-muted-foreground">
                        新しい初期パスワードを発行します。今のパスワードではログインできなくなります。
                    </p>
                </section>

                {/* ③ 基本情報 */}
                <section aria-labelledby="basic-heading" className="grid gap-3">
                    <h2
                        id="basic-heading"
                        className="text-sm font-bold text-muted-foreground"
                    >
                        基本情報を直す
                    </h2>
                    <GuardianForm
                        form={form}
                        onSubmit={() => form.patch(update(guardian.id).url)}
                        cancelHref={backHref}
                        onCancelClick={guard(backHref)}
                    />
                </section>

                {/* ④ 削除。保存のボタンから離して、一番下に置く */}
                <section
                    aria-label="削除"
                    className="mt-4 border-t border-border pt-6"
                >
                    {guardian.students.length > 0 ? (
                        <p className="text-sm text-muted-foreground">
                            生徒（退会した生徒を含む）がいる保護者は削除できません。
                        </p>
                    ) : (
                        <Button
                            type="button"
                            variant="danger"
                            className="w-full"
                            onClick={() => setConfirming('delete')}
                        >
                            この保護者を削除する
                        </Button>
                    )}
                </section>
            </div>

            <ConfirmDialog
                open={confirming === 'reissue'}
                onCancel={() => setConfirming(null)}
                onConfirm={reissue}
                processing={processing}
                title="パスワードを再発行しますか？"
                subject={`${subject}・会員番号 ${guardian.member_code}`}
                message="今のパスワードではログインできなくなり、ログイン中の端末もログアウトされます。"
                confirmLabel="再発行する"
            />

            <ConfirmDialog
                open={confirming === 'delete'}
                onCancel={() => setConfirming(null)}
                onConfirm={remove}
                processing={processing}
                title="この保護者を削除しますか？"
                subject={`${subject}・会員番号 ${guardian.member_code}`}
                message="削除すると元に戻せません。この保護者はログインできなくなります。"
                confirmLabel="削除する"
                tone="danger"
            />

            {issued !== null && (
                <IssuedPasswordDialog
                    open
                    onClose={() => setIssued(null)}
                    title="パスワードを再発行しました"
                    subject={subject}
                    memberCode={guardian.member_code}
                    password={issued.password}
                />
            )}

            {dialog}
        </>
    );
}
