import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import ConfirmDialog from '@/components/admin/confirm-dialog';
import { useUnsavedChangesGuard } from '@/components/admin/guardian-form';
import IssuedPasswordDialog from '@/components/admin/issued-password-dialog';
import PageHeader from '@/components/admin/page-header';
import { SelfBadge } from '@/components/admin/staff-badges';
import StaffForm from '@/components/admin/staff-form';
import { Button } from '@/components/ui/button';
import { destroy, index, reissuePassword, update } from '@/routes/admin/staff';
import { edit as editProfile } from '@/routes/profile';
import type { IssuedPassword, StaffDetail, StaffFormData } from '@/types';

export default function StaffEdit({ staff }: { staff: StaffDetail }) {
    const form = useForm<StaffFormData>({
        name: staff.name,
        name_kana: staff.name_kana,
        email: staff.email ?? '',
        role: staff.role,
        note: staff.note ?? '',
    });
    const { guard, dialog } = useUnsavedChangesGuard(form.isDirty);
    const [confirming, setConfirming] = useState<'reissue' | 'delete' | null>(
        null,
    );
    const [processing, setProcessing] = useState(false);

    // 再発行した初期パスワード。画面の状態を残して送るので、同じ画面のまま、フラッシュの知らせで受け取る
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
    const profileHref = editProfile().url;
    const subject = `${staff.name}さん・会員番号 ${staff.member_code}`;

    function save() {
        form.patch(update(staff.id).url, {
            // 自分の権限の欄は無いので、送られてエラーになったときはトーストで知らせる
            onError: (errors) => {
                if (staff.is_self && errors.role) {
                    toast.error(errors.role);
                    form.clearErrors('role');
                }
            },
        });
    }

    // 自分を再発行・削除しようとしてサーバーで止められたとき（画面では出していない）
    function showStaffError(errors: Record<string, string>) {
        if (errors.staff) {
            toast.error(errors.staff);
        }
    }

    function reissue() {
        router.post(
            reissuePassword(staff.id).url,
            {},
            {
                preserveScroll: true,
                // 基本情報を書き換えて保存していないときも、入力中の内容を消さない
                preserveState: true,
                onStart: () => setProcessing(true),
                onError: showStaffError,
                onFinish: () => {
                    setProcessing(false);
                    setConfirming(null);
                },
            },
        );
    }

    function remove() {
        router.delete(destroy(staff.id).url, {
            onStart: () => setProcessing(true),
            onError: showStaffError,
            onFinish: () => {
                setProcessing(false);
                setConfirming(null);
            },
        });
    }

    return (
        <>
            <Head title="スタッフを編集" />
            <PageHeader
                title="スタッフを編集"
                backHref={backHref}
                onBackClick={guard(backHref)}
            />

            {/* ① 確認の箱。表示だけで、入力はできない。権限は下の入力と重なるので出さない */}
            <section
                aria-label="スタッフの情報"
                className="border-b border-border bg-card"
            >
                <div className="flex items-start justify-between gap-3 px-3 py-3">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                        <span className="flex items-center gap-1.5">
                            <span className="text-lg font-semibold">
                                {staff.name}
                            </span>
                            {staff.is_self && <SelfBadge />}
                        </span>
                        <span className="text-sm text-muted-foreground">
                            {staff.name_kana}
                        </span>
                    </p>
                    <p className="shrink-0 pt-1 text-sm text-muted-foreground">
                        会員番号{' '}
                        <span className="font-bold text-foreground tabular-nums">
                            {staff.member_code}
                        </span>
                    </p>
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
                    {staff.is_self ? (
                        // 自分を再発行すると、その場でログアウトされるため、プロフィール設定へ案内する
                        <p className="text-sm text-muted-foreground">
                            自分のパスワードは、
                            <Link
                                href={profileHref}
                                onClick={guard(profileHref)}
                                className="text-primary underline underline-offset-2"
                            >
                                プロフィール設定
                            </Link>
                            で変更できます。
                        </p>
                    ) : (
                        <>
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
                        </>
                    )}
                </section>

                {/* ③ 基本情報 */}
                <section aria-labelledby="basic-heading" className="grid gap-3">
                    <h2
                        id="basic-heading"
                        className="text-sm font-bold text-muted-foreground"
                    >
                        基本情報
                    </h2>
                    <StaffForm
                        form={form}
                        onSubmit={save}
                        cancelHref={backHref}
                        onCancelClick={guard(backHref)}
                        isSelf={staff.is_self}
                    />
                </section>

                {/* ④ 削除。保存のボタンから離して、一番下に置く */}
                <section
                    aria-label="削除"
                    className="mt-4 border-t border-border pt-6"
                >
                    {staff.is_self ? (
                        <p className="text-sm text-muted-foreground">
                            自分は削除できません。
                        </p>
                    ) : (
                        <Button
                            type="button"
                            variant="danger"
                            className="w-full"
                            onClick={() => setConfirming('delete')}
                        >
                            このスタッフを削除する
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
                subject={subject}
                message="今のパスワードではログインできなくなり、ログイン中の端末もログアウトされます。"
                confirmLabel="再発行する"
            />

            <ConfirmDialog
                open={confirming === 'delete'}
                onCancel={() => setConfirming(null)}
                onConfirm={remove}
                processing={processing}
                title="このスタッフを削除しますか？"
                subject={subject}
                message="削除すると元に戻せません。このスタッフはログインできなくなります。これまでの出席記録には、記録した人として名前が残ります。"
                confirmLabel="削除する"
                tone="danger"
            />

            {issued !== null && (
                <IssuedPasswordDialog
                    open
                    onClose={() => setIssued(null)}
                    title="パスワードを再発行しました"
                    subject={`${staff.name}さん`}
                    memberCode={staff.member_code}
                    password={issued.password}
                />
            )}

            {dialog}
        </>
    );
}
