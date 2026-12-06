import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import AppLayout from '@/layouts/app-layout';
import StaffLayout from '@/layouts/staff-layout';

// プロフィール設定画面（運営向け・保護者向けの共通の1画面）のレイアウト。
// スタッフは下のタブバーのあるスタッフのレイアウトにする。
// 保護者のレイアウトは Phase 4 で作るので、それまではスターターキットのレイアウトのままにする
export default function ProfileLayout({ children }: { children: ReactNode }) {
    const { auth } = usePage().props;

    if (auth.role !== null) {
        return <StaffLayout>{children}</StaffLayout>;
    }

    return <AppLayout>{children}</AppLayout>;
}
