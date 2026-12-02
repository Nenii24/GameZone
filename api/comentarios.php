<?php
require_once __DIR__ . '/../backend/controllers/ComentarioController.php';

$controlador = new ComentarioController();
$controlador->manejarPeticion();
