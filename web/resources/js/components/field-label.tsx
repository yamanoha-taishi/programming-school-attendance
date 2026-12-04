import { Label } from '@/components/ui/label';

// 「必須」の小さなラベル（bg-brand-accent-tint＋text-brand-accent-text、12px・600）。
// 入力欄のラベルのほか、入力が1つだけでラベルを置かないまとまりの見出し（生徒の「保護者」）にも付ける
export function RequiredBadge() {
    return (
        <span className="rounded-sm bg-brand-accent-tint px-1.5 py-0.5 text-xs font-semibold tracking-[0.04em] text-brand-accent-text">
            必須
        </span>
    );
}

// 入力欄のラベル。必須の項目は右に「必須」の小さなラベル、任意の項目は後ろに「（任意）」を付ける。
// ログイン・パスワードの再設定のように、項目が少なく全部必須の画面では使わない（ふつうの Label にする）
export default function FieldLabel({
    htmlFor,
    id,
    children,
    required = false,
}: {
    htmlFor: string;
    // ラベルの id（入力欄ではない要素から aria-labelledby で指すとき。曜日・時間のラジオの並びなど）
    id?: string;
    children: string;
    required?: boolean;
}) {
    if (!required) {
        return (
            <Label htmlFor={htmlFor} id={id}>
                {children}（任意）
            </Label>
        );
    }

    return (
        <Label htmlFor={htmlFor} id={id} className="flex items-center gap-1.5">
            {children}
            <RequiredBadge />
        </Label>
    );
}
