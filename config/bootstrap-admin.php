<?php

return [
    // One-time, explicit AdminSeeder inputs. No account is provisioned on startup.
    // Remove the password from the protected environment and refresh config cache
    // after provisioning; never expose these values through Inertia/Vite props.
    'name' => env('BOOTSTRAP_ADMIN_NAME', 'ICTU Administrator'),
    'email' => env('BOOTSTRAP_ADMIN_EMAIL'),
    'password' => env('BOOTSTRAP_ADMIN_PASSWORD'),
];
