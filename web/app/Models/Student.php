<?php

namespace App\Models;

use Database\Factories\StudentFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Student extends Model
{
    /** @use HasFactory<StudentFactory> */
    use HasFactory, SoftDeletes;

    /** 学年を低い順に並べたもの。学年順の並べ替えに使う */
    public const GRADES = ['年中', '年長', '小1', '小2', '小3', '小4', '小5', '小6', '中1', '中2', '中3'];

    protected $fillable = [
        'guardian_id',
        'school_class_id',
        'section_id',
        'grade',
        'gender',
        'name',
        'name_kana',
        'note',
        'leave_from',
        'leave_until',
        'withdrawn_on',
    ];

    protected $casts = [
        'leave_from' => 'date',
        'leave_until' => 'date',
        'withdrawn_on' => 'date',
    ];

    /** 1つの授業実施単位（曜日・時間）に入れる生徒の数。要件定義書3章 */
    public const SECTION_CAPACITY = 6;

    /** 性別の値と、画面に出す言葉 */
    public const GENDERS = ['male' => '男の子', 'female' => '女の子'];

    /**
     * @return BelongsTo<Guardian, $this>
     */
    public function guardian(): BelongsTo
    {
        return $this->belongsTo(Guardian::class);
    }

    /**
     * @return BelongsTo<SchoolClass, $this>
     */
    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class);
    }

    /**
     * @return BelongsTo<Section, $this>
     */
    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    /**
     * @return HasMany<Attendance, $this>
     */
    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    /**
     * 学年の並び順（年中が0、中3が10）を返す。
     * GRADESに無い学年の場合は、一番後ろに並ぶよう最大値を返す。
     */
    public function gradeOrder(): int
    {
        $index = array_search($this->grade, self::GRADES, true);

        return $index === false ? PHP_INT_MAX : $index;
    }

    /**
     * 指定した日に休会中か。休会開始日を過ぎていて、休会終了日が無い／まだ過ぎていなければ休会中。
     * 判定のしかたは scopeNotOnLeave() と同じ。
     */
    public function isOnLeave(string $date): bool
    {
        return $this->leave_from !== null
            && $this->leave_from->toDateString() <= $date
            && ($this->leave_until === null || $this->leave_until->toDateString() >= $date);
    }

    /**
     * 指定した日に休会中ではない生徒に絞り込む。
     * 休会開始日が無い／まだ来ていない／休会終了日が過ぎている、のいずれかなら休会中ではない。
     *
     * @param  Builder<Student>  $query
     */
    public function scopeNotOnLeave(Builder $query, string $date): void
    {
        $query->where(function (Builder $query) use ($date) {
            $query->whereNull('leave_from')
                ->orWhereDate('leave_from', '>', $date)
                ->orWhereDate('leave_until', '<', $date);
        });
    }

    /**
     * 指定した日に在籍しているか。退会日が無いか、退会日がその日か後なら在籍中（退会日の当日までは在籍）。
     * 判定のしかたは scopeEnrolledOn() と同じ。
     */
    public function isEnrolledOn(string $date): bool
    {
        return $this->withdrawn_on === null || $this->withdrawn_on->toDateString() >= $date;
    }

    /**
     * 指定した日に在籍している生徒に絞り込む（退会日が無いか、退会日がその日か後）。
     *
     * @param  Builder<Student>  $query
     */
    public function scopeEnrolledOn(Builder $query, string $date): void
    {
        $query->where(function (Builder $query) use ($date) {
            $query->whereNull('withdrawn_on')
                ->orWhereDate('withdrawn_on', '>=', $date);
        });
    }

    /**
     * 指定した日より前に退会した生徒に絞り込む（退会日がその日より前）。
     *
     * @param  Builder<Student>  $query
     */
    public function scopeWithdrawnBefore(Builder $query, string $date): void
    {
        $query->whereNotNull('withdrawn_on')->whereDate('withdrawn_on', '<', $date);
    }
}
