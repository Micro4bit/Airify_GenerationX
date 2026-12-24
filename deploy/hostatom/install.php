<?php
namespace AFGX;
if (PHP_SAPI!=='cli') exit(1);
require __DIR__.'/member.php';
$db=database();
foreach (explode(';',file_get_contents(__DIR__.'/schema.sql')) as $sql) {
    if (trim($sql)!=='') $db->exec($sql);
}
echo "Airify schema ready\n";
