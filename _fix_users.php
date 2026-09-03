<?php

$path = 'resources/js/pages/admin/users.tsx';
$lines = file($path);
// Find the second `import { Users,` line which marks the start of the old duplicate
$startOld = null;
for ($i = 1; $i < count($lines); $i++) {
    if (str_contains($lines[$i], 'import { Users, Search, MoreHorizontal, UserX, GraduationCap, Building2 }')) {
        $startOld = $i;
        break;
    }
}
if ($startOld !== null) {
    $keep = array_slice($lines, 0, $startOld);
    file_put_contents($path, implode('', $keep));
    echo 'Done. Lines kept: '.count($keep)."\n";
} else {
    echo "Old duplicate not found — file may already be clean.\n";
}
