// 一覧の行に出す生徒名の目安（全角の文字数）。これを超える分は「他◯名」にまとめる
const STUDENT_NAMES_LIMIT = 20;

/**
 * 一覧の行の「生徒：」の後ろに出す文。先頭から名前を足していき、
 * 次の1人を足すと目安を超えるところで止め、残りを「他◯名」にする（1人目は必ず出す）
 */
export function formatStudentNames(
    names: string[],
    limit = STUDENT_NAMES_LIMIT,
): string {
    const shown: string[] = [];
    let length = 0;

    for (const name of names) {
        const next = length + (shown.length > 0 ? 1 : 0) + name.length;

        if (shown.length > 0 && next > limit) {
            break;
        }

        shown.push(name);
        length = next;
    }

    const rest = names.length - shown.length;

    return rest > 0 ? `${shown.join('、')}、他${rest}名` : shown.join('、');
}

/**
 * ダイアログで、誰のことかを示す文（例：「佐藤 陽子さん（佐藤 はるとさん・佐藤 あかりさんの保護者）」）。
 * 生徒がいないときは名前だけ
 */
export function describeGuardian(name: string, studentNames: string[]): string {
    if (studentNames.length === 0) {
        return `${name}さん`;
    }

    return `${name}さん（${studentNames.map((student) => `${student}さん`).join('・')}の保護者）`;
}
