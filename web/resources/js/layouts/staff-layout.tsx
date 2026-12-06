import { Link, usePage } from '@inertiajs/react';
import { CircleUserRound, ClipboardList, Users } from 'lucide-react';
import { createContext, useContext, useEffect, useRef } from 'react';
import type { MouseEvent, ReactNode, RefObject } from 'react';
import { menu } from '@/routes/admin';
import { index as attendancesIndex } from '@/routes/admin/attendances';
import { edit as profileEdit } from '@/routes/profile';

type Tab = {
    label: string;
    href: string;
    icon: typeof ClipboardList;
    activePrefixes: string[];
    fullAccessOnly?: boolean;
};

const tabs: Tab[] = [
    {
        label: '出席記録',
        href: attendancesIndex().url,
        icon: ClipboardList,
        activePrefixes: ['/admin/attendances'],
    },
    {
        label: '管理',
        href: menu().url,
        icon: Users,
        // 管理メニューから開く保護者・生徒・スタッフの画面でも「管理」を選択中にする
        activePrefixes: [
            '/admin/menu',
            '/admin/guardians',
            '/admin/students',
            '/admin/staff',
        ],
        fullAccessOnly: true,
    },
    {
        label: 'プロフィール',
        href: profileEdit().url,
        icon: CircleUserRound,
        activePrefixes: ['/settings'],
    },
];

// 下のタブバーを押したときに、ページの側で止めるための関数（未保存の変更があれば確認を出す）
type TabGuard = (href: string) => (event: MouseEvent) => void;

const TabGuardContext = createContext<RefObject<TabGuard | null> | null>(null);

/**
 * 下のタブバーで別の画面へ移る前に、ページの側で止める（プロフィール設定の未保存の確認）。
 * タブバーはレイアウトの中にあるので、ページから関数を預けておき、タブを押したときにレイアウトが呼ぶ
 */
export function useTabGuard(guard: TabGuard) {
    const guardRef = useContext(TabGuardContext);

    // 入力のたびに関数が変わるので、描画のたびに預け直す
    useEffect(() => {
        if (guardRef === null) {
            return;
        }

        guardRef.current = guard;

        return () => {
            guardRef.current = null;
        };
    });
}

export default function StaffLayout({ children }: { children: ReactNode }) {
    const { url, props } = usePage();
    const guardRef = useRef<TabGuard | null>(null);
    const visibleTabs = tabs.filter(
        (tab) => !tab.fullAccessOnly || props.auth.role === 'full_access',
    );

    return (
        <div className="min-h-dvh bg-background">
            <TabGuardContext value={guardRef}>
                <main className="pb-16">{children}</main>
            </TabGuardContext>

            <nav className="fixed inset-x-0 bottom-0 flex border-t border-border bg-card">
                {visibleTabs.map((tab) => {
                    const isActive = tab.activePrefixes.some((prefix) =>
                        url.startsWith(prefix),
                    );
                    const Icon = tab.icon;

                    return (
                        <Link
                            key={tab.label}
                            href={tab.href}
                            onClick={(event) =>
                                guardRef.current?.(tab.href)(event)
                            }
                            className={`flex flex-1 flex-col items-center gap-1 pt-2.5 pb-2 text-[10px] ${
                                isActive
                                    ? 'font-bold text-primary'
                                    : 'text-text-faint'
                            }`}
                        >
                            <Icon className="size-[22px]" />
                            {tab.label}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
