import { staffRoleLabel } from '@/lib/staff';
import type { StaffRole } from '@/types';

// 権限のタグ。白地に枠線（生徒一覧の「1月から休会」と同じ形）。両方の権限に付け、色で分けない
export function StaffRoleTag({ role }: { role: StaffRole }) {
    return (
        <span className="inline-block rounded-sm border border-border bg-card px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
            {staffRoleLabel(role)}
        </span>
    );
}

// 自分の行・自分の編集画面で、名前のすぐ後ろに出す灰色のバッジ
export function SelfBadge() {
    return (
        <span className="rounded-sm bg-status-pending-bg px-1.5 py-0.5 text-xs font-semibold text-status-pending-text">
            あなた
        </span>
    );
}
