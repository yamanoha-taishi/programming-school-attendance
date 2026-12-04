// 生徒一覧の行（admin.students.index）
export type StudentListItem = {
    id: number;
    name: string;
    name_kana: string;
    grade: string;
    school_class: string | null;
    // 授業実施単位の曜日（「火」など）
    weekday: string | null;
    // 日付は "2026-12-01" の形
    leave_from: string | null;
    leave_until: string | null;
    withdrawn_on: string | null;
};

// 保護者を選ぶシートの行
export type GuardianOption = {
    id: number;
    member_code: string;
    name: string;
    name_kana: string | null;
    // 在籍中の生徒の名前
    students: string[];
};

// 授業クラスの曜日・時間（授業実施単位）
export type SectionOption = {
    id: number;
    weekday: string;
    start_time: string; // "15:00"
    end_time: string;
    // 在籍中の人数（休会中の生徒も数える）
    count: number;
};

export type SchoolClassOption = {
    id: number;
    display_name: string;
    sections: SectionOption[];
};

// 登録・編集画面で選ぶもの（サーバーから受け取る）
export type StudentFormOptions = {
    guardians: GuardianOption[];
    schoolClasses: SchoolClassOption[];
    grades: string[];
    capacity: number;
    // 休会の月の選択肢（"2026-12" の形。先月から1年先まで、古い順）
    leaveFromMonths: string[];
    // 休会の開始月の「もっと前の月」の選択肢（1年前から先々月まで、古い順）
    leaveEarlierMonths: string[];
    leaveUntilMonths: string[];
};

// 編集画面（admin.students.edit）の生徒
export type StudentDetail = {
    id: number;
    name: string;
    name_kana: string;
    grade: string;
    gender: 'male' | 'female' | null;
    guardian_id: number;
    school_class_id: number;
    section_id: number;
    note: string | null;
    leave_from: string | null; // "2026-12"
    leave_until: string | null;
    withdrawn_on: string | null; // "2026-12-31"
    // 退会日が今日より前か
    withdrawn: boolean;
};

// 生徒の出席記録のうち、元の授業回か補講先の授業回の日付が今日以降のもの（記録1件につき1つ）
export type UpcomingAttendance = {
    lesson_date: string; // 元の授業回の日付 "2026-12-08"
    makeup_lesson_date: string | null; // 補講先の授業回の日付（無ければ null）
};

// 登録・編集のフォームで送るもの。選んでいない項目は空の文字・null
export type StudentFormData = {
    name: string;
    name_kana: string;
    grade: string;
    gender: string;
    guardian_id: number | null;
    school_class_id: number | null;
    section_id: number | null;
    note: string;
    leave_from: string;
    leave_until: string;
    withdrawn_on: string;
};
