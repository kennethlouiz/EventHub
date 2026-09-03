<?php

$path = 'app/Http/Controllers/Admin/UserController.php';
$lines = file($path);
$keep = array_slice($lines, 0, 134);
file_put_contents($path, implode('', $keep));
echo 'Done. Lines kept: '.count($keep)."\n";
