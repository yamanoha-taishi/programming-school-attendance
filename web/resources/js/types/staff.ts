// スタッフの権限。画面では full_access を「出席記録＋管理」、attendance_only を「出席記録のみ」と呼ぶ
export type StaffRole = 'full_access' | 'attendance_only';

// スタッフ一覧の行（admin.staff.index）
export type StaffListItem = {
    id: number;
    member_code: string;
    name: string;
    name_kana: string;
    role: StaffRole;
    // ログイン中の本人か（「あなた」のバッジを出す）
    is_self: boolean;
};

// スタッフの編集画面（admin.staff.edit）
export type StaffDetail = {
    id: number;
    member_code: string;
    name: string;
    name_kana: string;
    email: string | null;
    role: StaffRole;
    note: string | null;
    // ログイン中の本人か（権限は表示だけにし、パスワードの再発行と削除を出さない）
    is_self: boolean;
};

// 登録・編集のフォームで送るもの
export type StaffFormData = {
    name: string;
    name_kana: string;
    email: string;
    role: StaffRole;
    note: string;
};
