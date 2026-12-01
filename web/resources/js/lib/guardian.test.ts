import { describe, expect, it } from 'vitest';
import { describeGuardian, formatStudentNames } from '@/lib/guardian';

describe('formatStudentNames（一覧の行の生徒名）', () => {
    it('目安の20文字に収まれば、全員を「、」でつなぐ', () => {
        expect(formatStudentNames(['高橋 そら', '高橋 あかり'])).toBe(
            '高橋 そら、高橋 あかり',
        );
    });

    it('次の1人を足すと20文字を超えるところで止め、残りを「他◯名」にする', () => {
        expect(
            formatStudentNames([
                '佐々木 ひなた',
                '佐々木 あかね',
                '佐々木 みなと',
                '佐々木 ゆず',
            ]),
        ).toBe('佐々木 ひなた、佐々木 あかね、他2名');

        expect(
            formatStudentNames([
                '山本 かえで',
                '山本 れん',
                '山本 ゆうき',
                '山本 さくら',
                '山本 はる',
            ]),
        ).toBe('山本 かえで、山本 れん、山本 ゆうき、他2名');
    });

    it('1人目が長くても、1人目は必ず出す', () => {
        expect(
            formatStudentNames([
                'とてもながいなまえのせいとさんですよね',
                'た',
            ]),
        ).toBe('とてもながいなまえのせいとさんですよね、他1名');
    });
});

describe('describeGuardian（ダイアログの「誰のことか」）', () => {
    it('生徒の名前を付けて、誰の保護者かを出す', () => {
        expect(
            describeGuardian('佐藤 陽子', ['佐藤 はると', '佐藤 あかり']),
        ).toBe('佐藤 陽子さん（佐藤 はるとさん・佐藤 あかりさんの保護者）');
    });

    it('生徒がいないときは名前だけ', () => {
        expect(describeGuardian('佐藤 陽子', [])).toBe('佐藤 陽子さん');
    });
});
