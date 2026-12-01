import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';

// 「✓ コピーしました」を出しておく時間（ミリ秒）
const COPIED_DURATION = 3000;

// 発行した初期パスワードを、一度だけ見せるダイアログ（保護者の登録の保存後・パスワードの再発行のあと）。
// スタッフの画面でも同じ形にする。押し間違えで閉じないよう、外を押しても・Escでも閉じず、×も出さない
export default function IssuedPasswordDialog({
    open,
    onClose,
    title,
    subject,
    memberCode,
    password,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    // 誰のパスワードか（例：「佐藤 陽子さん（佐藤 はるとさんの保護者）」）
    subject: string;
    memberCode: string;
    password: string;
}) {
    // コピーしたら「✓ コピーしました」を3秒出し、そのあと「コピー」に戻す
    const [copied, setCopied] = useState(false);
    const timer = useRef<number | undefined>(undefined);

    function stopTimer() {
        window.clearTimeout(timer.current);
        timer.current = undefined;
    }

    // ダイアログを閉じたとき・この部品が消えるときは、タイマーを止める
    useEffect(() => {
        if (!open) {
            stopTimer();
        }
    }, [open]);

    useEffect(() => stopTimer, []);

    async function copy() {
        try {
            await navigator.clipboard.writeText(password);
        } catch {
            // コピーできない環境（http のページなど）では何もしない。画面の文字を見て伝えてもらう
            return;
        }

        // トーストはダイアログの後ろに隠れるので、ボタンの文字を変えて知らせる。
        // ボタンは押せるままにして、3秒の間にもう一度押したら、コピーし直して3秒を数え直す
        setCopied(true);
        stopTimer();
        timer.current = window.setTimeout(() => {
            timer.current = undefined;
            setCopied(false);
        }, COPIED_DURATION);
    }

    function close() {
        stopTimer();
        setCopied(false);
        onClose();
    }

    return (
        <Dialog open={open}>
            <DialogContent
                showCloseButton={false}
                onInteractOutside={(event) => event.preventDefault()}
                onEscapeKeyDown={(event) => event.preventDefault()}
                className="gap-3 bg-card p-4"
            >
                <div className="grid gap-1">
                    <DialogTitle className="text-base">{title}</DialogTitle>
                    <DialogDescription>{subject}</DialogDescription>
                </div>

                <p className="text-sm text-muted-foreground">
                    会員番号{' '}
                    <span className="font-bold text-foreground tabular-nums">
                        {memberCode}
                    </span>
                </p>

                <div className="grid gap-1">
                    <p className="text-sm text-muted-foreground">
                        初期パスワード
                    </p>
                    {/* パスワードは1行で中央寄せ。「コピー」はその下に、箱の幅いっぱいに置く */}
                    <div className="grid gap-2 rounded-lg bg-background px-3 py-3">
                        <span
                            data-testid="issued-password"
                            className="text-center font-mono text-[26px] font-bold tracking-wider whitespace-nowrap"
                        >
                            {password}
                        </span>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={copy}
                            className={
                                copied
                                    ? 'w-full border-status-attend bg-status-attend-bg text-status-attend-text hover:bg-status-attend-bg hover:text-status-attend-text'
                                    : 'w-full'
                            }
                        >
                            {copied ? '✓ コピーしました' : 'コピー'}
                        </Button>
                        {/* ボタンの文字が変わったことを、読み上げソフトにも伝える（画面には出さない） */}
                        <span
                            role="status"
                            aria-live="polite"
                            className="sr-only"
                        >
                            {copied ? 'コピーしました' : ''}
                        </span>
                    </div>
                </div>

                <p className="rounded-lg bg-brand-accent-tint px-3 py-2 text-sm font-bold text-brand-accent-text">
                    閉じると、もう表示できません。コピーかメモをしてから閉じてください。
                </p>

                <Button type="button" onClick={close}>
                    閉じる
                </Button>
            </DialogContent>
        </Dialog>
    );
}
