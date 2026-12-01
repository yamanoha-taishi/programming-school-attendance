<?php

namespace Tests\Unit;

use App\Actions\IssueInitialPassword;
use PHPUnit\Framework\TestCase;

class IssueInitialPasswordTest extends TestCase
{
    public function test_generated_password_avoids_confusing_characters()
    {
        for ($i = 0; $i < 200; $i++) {
            $password = IssueInitialPassword::generate();

            $this->assertSame(10, strlen($password));
            // 口で伝えるため、見分けにくい文字は使わない
            $this->assertDoesNotMatchRegularExpression('/[0O1lIoiZ2S5B8]/', $password);
            $this->assertMatchesRegularExpression('/[a-z]/', $password);
            $this->assertMatchesRegularExpression('/[A-Z]/', $password);
            $this->assertMatchesRegularExpression('/[0-9]/', $password);
        }
    }
}
