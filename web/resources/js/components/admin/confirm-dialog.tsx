import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';

// 確認のダイアログ（パスワードの再発行・削除・未保存のまま戻る・ログアウト）。
// 出席記録・一覧の確認のダイアログと同じ形：見出し、灰色の箱に誰のものか、説明、同じ幅の2つのボタン
export default function ConfirmDialog({
    open,
    onCancel,
    onConfirm,
    title,
    subject,
    message,
    cancelLabel = 'キャンセル',
    confirmLabel,
    tone = 'primary',
    processing = false,
}: {
    open: boolean;
    onCancel: () => void;
    onConfirm: () => void;
    title: string;
    // 誰のものか（ダイアログの裏が見えなくなるため）。渡さなければ箱を出さない
    subject?: ReactNode;
    // 説明。渡さなければ出さない（ログアウト）
    message?: string;
    cancelLabel?: string;
    confirmLabel: string;
    // danger：削除・保存せずに戻るなど、元に戻せない操作（淡い赤系）
    tone?: 'primary' | 'danger';
    processing?: boolean;
}) {
    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    onCancel();
                }
            }}
        >
            <DialogContent
                className="gap-3 bg-card p-4"
                // 説明が無いときは、説明が無いことを伝える（Radix の警告を出さないため）
                {...(message === undefined && {
                    'aria-describedby': undefined,
                })}
            >
                <DialogTitle className="text-base">{title}</DialogTitle>
                {subject !== undefined && (
                    <p className="rounded-lg bg-background px-3 py-2 text-xs text-muted-foreground">
                        {subject}
                    </p>
                )}
                {message !== undefined && (
                    <DialogDescription>{message}</DialogDescription>
                )}
                <DialogFooter className="flex-row gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        className="flex-1"
                        onClick={onCancel}
                    >
                        {cancelLabel}
                    </Button>
                    <Button
                        type="button"
                        variant={tone === 'danger' ? 'danger' : 'default'}
                        className="flex-1"
                        disabled={processing}
                        onClick={onConfirm}
                    >
                        {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
