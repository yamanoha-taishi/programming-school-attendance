<?php

use App\Http\Controllers\Settings\ProfileController;
use Illuminate\Support\Facades\Route;

// プロフィール設定（運営向け・保護者向けの共通の1画面）
Route::middleware(['auth:guardian,staff'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::put('settings/profile/password', [ProfileController::class, 'updatePassword'])->name('profile.password.update');
});
