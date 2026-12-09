<?php

use App\Providers\AppServiceProvider;
use App\Providers\FortifyServiceProvider;
use VoltTest\Laravel\VoltTestServiceProvider;

$providers = [
    AppServiceProvider::class,
    FortifyServiceProvider::class,
];

// Production --no-dev installs lack VoltTest; local/runner installs may load it.
if (class_exists(VoltTestServiceProvider::class)) {
    $providers[] = VoltTestServiceProvider::class;
}

return $providers;
