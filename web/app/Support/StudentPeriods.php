<?php

namespace App\Support;

use Carbon\CarbonInterface;

/**
 * 生徒の休会の月・退会日で選べる範囲。
 * 画面の選択肢と、入力チェック（StudentRequest）で同じものを使う。
 *
 * - 休会の月：先月から1年先の月まで（「2026-12」の形）
 * - 退会日：先月末から1年先の月末まで
 * - すでに保存されている値は、範囲の外でも選べるようにする（開き直したときに消えないように）
 */
final class StudentPeriods
{
    /** 今月から何か月先まで選べるか */
    private const MONTHS_AHEAD = 12;

    /**
     * 休会の月の選択肢（古い順）
     *
     * @return list<string>
     */
    public static function leaveMonths(?CarbonInterface $saved = null): array
    {
        $months = array_map(
            fn (CarbonInterface $month) => $month->format('Y-m'),
            self::months(),
        );

        if ($saved !== null) {
            $months[] = $saved->format('Y-m');
        }

        $months = array_values(array_unique($months));
        sort($months);

        return $months;
    }

    /**
     * 退会日の選択肢のうち、月末のもの（古い順、「2026-12-31」の形）
     *
     * @return list<string>
     */
    public static function withdrawalMonthEnds(?CarbonInterface $saved = null): array
    {
        $dates = array_map(
            fn (CarbonInterface $month) => $month->endOfMonth()->toDateString(),
            self::months(),
        );

        // 保存済みの退会日が範囲の外の月末なら、その日も選択肢に残す
        if ($saved !== null && $saved->isLastOfMonth()) {
            $dates[] = $saved->toDateString();
        }

        $dates = array_values(array_unique($dates));
        sort($dates);

        return $dates;
    }

    /**
     * 退会日に選べる範囲（先月末と1年先の月末、「2026-12-31」の形）
     *
     * @return array{0: string, 1: string}
     */
    public static function withdrawalRange(): array
    {
        $months = self::months();

        return [
            $months[0]->endOfMonth()->toDateString(),
            $months[count($months) - 1]->endOfMonth()->toDateString(),
        ];
    }

    /**
     * 先月から1年先の月までの、各月の1日
     *
     * @return list<CarbonInterface>
     */
    private static function months(): array
    {
        $first = today()->startOfMonth()->subMonthNoOverflow();

        return array_map(
            fn (int $offset) => $first->copy()->addMonthsNoOverflow($offset),
            range(0, self::MONTHS_AHEAD + 1),
        );
    }
}
