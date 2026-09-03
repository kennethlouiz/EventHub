<?php

$path = 'resources/js/pages/admin/reports.tsx';
$lines = file($path);
$keep = array_slice($lines, 0, 392);
file_put_contents($path, implode('', $keep));
echo 'Done. Lines kept: '.count($keep)."\n";
