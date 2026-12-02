<?php

namespace App\Support;

use Carbon\CarbonInterface;

/**
 * 生徒の休会の月・退会日で選べる範囲。
 * 画面の選択肢と、入力チェック（StudentRequest）で同じものを使う。
 *
 * - 休会の月：先月から1年先の同じ月まで（「2026-12」の形）。開始月だけ、先々月から1年前まで（「もっと前の月」）も選べる
 * - 退会日：先月末から1年先の月末まで
 * - すでに保存されている値は、範囲の外でも選べるようにする（開き直したときに消えないように）
 */
final class StudentPeriods
{
    /** 今月から何か月先まで選べるか */
    private const MONTHS_AHEAD = 12;

    /** 休会の開始月の「もっと前の月」で、先月からさらに何か月前まで選べるか（先々月〜1年前の11か月） */
    private const EARLIER_MONTHS = 11;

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
     * 休会の開始月の、ふだんの選択肢（古い順）。終了月と同じ先月から1年先までだが、
     * 先月より前の保存済みの値は、こちらではなく earlierLeaveMonths()（「もっと前の月」）に入れる
     *
     * @return list<string>
     */
    public static function leaveFromMonths(?CarbonInterface $saved = null): array
    {
        $isEarlier = $saved !== null && $saved->format('Y-m') < self::lastMonth()->format('Y-m');

        return self::leaveMonths($isEarlier ? null : $saved);
    }

    /**
     * 休会の開始月の「もっと前の月」の選択肢（新しい順、「2026-10」の形）。先々月から1年前まで。
     * 先月より前の保存済みの値が、それよりさらに前なら、その値も残す
     *
     * @return list<string>
     */
    public static function earlierLeaveMonths(?CarbonInterface $saved = null): array
    {
        $lastMonth = self::lastMonth();
        $months = array_map(
            fn (int $offset) => $lastMonth->copy()->subMonthsNoOverflow($offset)->format('Y-m'),
            range(1, self::EARLIER_MONTHS),
        );

        if ($saved !== null && $saved->format('Y-m') < $lastMonth->format('Y-m')) {
            $months[] = $saved->format('Y-m');
        }

        $months = array_values(array_unique($months));
        rsort($months);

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
        $first = self::lastMonth();

        return array_map(
            fn (int $offset) => $first->copy()->addMonthsNoOverflow($offset),
            range(0, self::MONTHS_AHEAD + 1),
        );
    }

    /**
     * 先月の1日
     */
    private static function lastMonth(): CarbonInterface
    {
        return today()->startOfMonth()->subMonthNoOverflow();
    }
}
