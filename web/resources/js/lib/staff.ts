import type { StaffRole } from '@/types';

// 権限の呼び方と説明（デザイントークン定義書「スタッフの権限の呼び方」「スタッフの権限の入力」）
export const STAFF_ROLES: {
    value: StaffRole;
    label: string;
    description: string;
}[] = [
    {
        value: 'full_access',
        label: '出席記録＋管理',
        description:
            '出席の記録に加えて、管理タブで保護者・生徒・スタッフの登録・編集・削除ができます。',
    },
    {
        value: 'attendance_only',
        label: '出席記録のみ',
        description: '出席の記録だけできます。管理タブは出ません。',
    },
];

export function staffRoleLabel(role: StaffRole): string {
    return STAFF_ROLES.find((item) => item.value === role)?.label ?? role;
}
