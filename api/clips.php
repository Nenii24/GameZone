<?php
require_once __DIR__ . '/../backend/controllers/ClipController.php';

$controlador = new ClipController();
$controlador->manejarPeticion();
