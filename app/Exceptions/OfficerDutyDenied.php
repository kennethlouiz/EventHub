<?php

namespace App\Exceptions;

use App\Models\Event;
use App\Support\OfficerDuties;
use Symfony\Component\HttpKernel\Exception\HttpException;

class OfficerDutyDenied extends HttpException
{
    public function __construct(public readonly string $duty, public readonly ?Event $event = null)
    {
        parent::__construct(403, 'You haven’t been assigned the '.OfficerDuties::LABELS[$duty].' duty. Contact your organization’s administrator to update your access.');
    }
}
