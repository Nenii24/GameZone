<?php
require_once __DIR__ . '/../backend/controllers/UsuarioController.php';

$controlador = new UsuarioController();
$controlador->manejarPeticion();
