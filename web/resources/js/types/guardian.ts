// 保護者一覧の行（admin.guardians.index）
export type GuardianListItem = {
    id: number;
    member_code: string;
    name: string;
    name_kana: string | null;
    // 削除されていない生徒の名前
    students: string[];
};

// 保護者の編集画面（admin.guardians.edit）
export type GuardianDetail = {
    id: number;
    member_code: string;
    name: string;
    name_kana: string | null;
    email: string | null;
    students: {
        id: number;
        name: string;
        school_class: string | null;
        grade: string;
        // 退会日（"2026-09-30"）。退会していなければ null
        withdrawn_on: string | null;
        // 退会日が今日より前か（「退会」のバッジを出す）
        withdrawn: boolean;
    }[];
};

// 登録・編集のフォームで送るもの
export type GuardianFormData = {
    name: string;
    name_kana: string;
    email: string;
};

// 発行した初期パスワード。一度だけのフラッシュで受け取る。
// 登録の保存後は一覧の上で出すので、誰の会員番号・名前かも一緒に受け取る
export type IssuedPassword = {
    kind: 'created' | 'reissued';
    password: string;
    member_code: string;
    name: string;
};
