<?php

use App\Providers\AppServiceProvider;
use App\Providers\FortifyServiceProvider;
use VoltTest\Laravel\VoltTestServiceProvider;

$providers = [
    AppServiceProvider::class,
    FortifyServiceProvider::class,
];

if (class_exists(VoltTestServiceProvider::class)) {
    $providers[] = VoltTestServiceProvider::class;
}

return $providers;
