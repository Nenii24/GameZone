<?php
require_once __DIR__ . '/../backend/controllers/AuthController.php';

$controlador = new AuthController();
$controlador->manejarPeticion();
