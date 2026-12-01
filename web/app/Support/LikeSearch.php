<?php

namespace App\Support;

/**
 * 一覧の検索で使う LIKE の部品（保護者・生徒・スタッフの一覧で共通に使う）。
 *
 * 検索の文字に `%`・`_`・`\` が入っていても、その文字そのものとして比べる。
 * SQLite の LIKE は、何も指定しないと `\` をエスケープの文字として扱わないため、
 * SQL には必ず ESCAPE を付ける（PostgreSQL・SQLite のどちらでも同じ動きになる）。
 *
 *     $query->whereRaw('name '.LikeSearch::LIKE, [LikeSearch::contains($keyword)]);
 */
final class LikeSearch
{
    /**
     * LIKE と、エスケープの文字（`\`）の指定。列の後ろにつなげて使う
     */
    public const LIKE = "like ? escape '\\'";

    /**
     * 「どこかに含む」の LIKE のパターン。`\`・`%`・`_` をエスケープしてから、前後に `%` を付ける
     */
    public static function contains(string $value): string
    {
        return '%'.self::escape($value).'%';
    }

    /**
     * LIKE で特別な意味を持つ文字（`\`・`%`・`_`）の前に `\` を付ける
     */
    public static function escape(string $value): string
    {
        return addcslashes($value, '\\%_');
    }
}
