<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class SchoolClass extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'code',
        'display_name',
    ];

    /**
     * @return HasMany<LessonPlan, $this>
     */
    public function lessonPlans(): HasMany
    {
        return $this->hasMany(LessonPlan::class);
    }

    /**
     * @return HasMany<Student, $this>
     */
    public function students(): HasMany
    {
        return $this->hasMany(Student::class);
    }

    /**
     * この授業クラスの授業を行う授業実施単位の名前。
     * 基礎クラスは内部コードと同じ名前（A1 なら「A1」）、応用クラス（B1〜B6）は共用の「B」（要件定義書3章）
     */
    public function sectionName(): string
    {
        return str_starts_with($this->code, 'B') ? Section::ADVANCED_NAME : $this->code;
    }
}
