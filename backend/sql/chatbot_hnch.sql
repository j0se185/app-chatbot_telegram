-- --------------------------------------------------------
-- Host:                         127.0.0.1
-- Versión del servidor:         8.0.30 - MySQL Community Server - GPL
-- SO del servidor:              Win64
-- HeidiSQL Versión:             12.1.0.6537
-- --------------------------------------------------------

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET NAMES utf8 */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;


-- Volcando estructura de base de datos para chatbot_hnch
CREATE DATABASE IF NOT EXISTS `chatbot_hnch` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;
USE `chatbot_hnch`;

-- Volcando estructura para tabla chatbot_hnch.api_audit_log
CREATE TABLE IF NOT EXISTS `api_audit_log` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `aufechcr` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `metodo` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `route` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `estado` int NOT NULL,
  `duracion_ms` int NOT NULL,
  `ip` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `api_key` tinyint(1) NOT NULL DEFAULT '0',
  `error` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_route` (`route`),
  KEY `idx_estado` (`estado`),
  KEY `idx_fecha` (`aufechcr`)
) ENGINE=InnoDB AUTO_INCREMENT=34 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcando datos para la tabla chatbot_hnch.api_audit_log: ~0 rows (aproximadamente)
DELETE FROM `api_audit_log`;
INSERT INTO `api_audit_log` (`id`, `aufechcr`, `metodo`, `route`, `estado`, `duracion_ms`, `ip`, `user_agent`, `api_key`, `error`) VALUES
	(33, '2026-04-26 21:17:22', 'GET', '/api/ping', 404, 5, '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36', 0, 'Recurso no encontrado');

-- Volcando estructura para tabla chatbot_hnch.citas_cache
CREATE TABLE IF NOT EXISTS `citas_cache` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `cod_perso` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cod_tipod` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nro_documento` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cod_cita` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `co_progci` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cod_epicb` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nrp_epicb` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `paciente` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `historia` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `telefono` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `especialidad` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `actividad` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `medico` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `seguro` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_cita` date NOT NULL,
  `hora_cita` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado_cita` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `origen` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'SIGEHOV2',
  `activo` tinyint DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cita` (`cod_cita`,`co_progci`,`cod_epicb`,`nrp_epicb`),
  KEY `idx_cod_perso` (`cod_perso`),
  KEY `idx_documento` (`nro_documento`),
  KEY `idx_fecha` (`fecha_cita`),
  KEY `idx_activo_fecha` (`activo`,`fecha_cita`)
) ENGINE=InnoDB AUTO_INCREMENT=416077 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcando datos para la tabla chatbot_hnch.citas_cache: ~26 rows (aproximadamente)
DELETE FROM `citas_cache`;
INSERT INTO `citas_cache` (`id`, `cod_perso`, `cod_tipod`, `nro_documento`, `cod_cita`, `co_progci`, `cod_epicb`, `nrp_epicb`, `paciente`, `historia`, `telefono`, `especialidad`, `actividad`, `medico`, `seguro`, `fecha_cita`, `hora_cita`, `estado_cita`, `origen`, `activo`, `created_at`, `updated_at`) VALUES
	(186475, '000001219878', '000002', '07464323', '3392904', '3392904', '0000287', '2026', 'OLGA YOLANDA MEDRANO ESPINOZA', '2365462', '961796166', 'CIRUGIA', 'CONSULTA MEDICA', 'HENRY RAFAEL ACOSTA CASTRO', 'Pagante', '2026-04-27', '07:00', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 00:50:58', '2026-04-27 07:26:21'),
	(186476, '000001255443', '000002', '43633322', '3392903', '3392903', '0000286', '2026', 'KEVIN MARTIN DUEÑAS PÉREZ', '2389314', '952316868', 'CIRUGIA', 'CONSULTA MEDICA', 'HENRY RAFAEL ACOSTA CASTRO', 'Trabajador', '2026-04-29', '07:00', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 00:50:58', '2026-04-27 12:42:30'),
	(186477, '000000008926', '000002', '44041498', '3392913', '3392913', '0000296', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'SIS', '2026-04-29', '07:00', 'NO_ENCONTRADA_SYNC', 'SIGEHOV2', 0, '2026-04-26 00:50:58', '2026-04-26 13:36:41'),
	(192459, '000000127670', '000002', '41991616', '3392818', '3392818', '0000200', '2026', 'JESUS ARTURO MENDIETA CHAVEZ', '1518514', '928138834', 'RADIOLOGIA INTERVENCIONISTA', 'CONSULTA MEDICA', 'WALTER YURI ALIAGA CASTRO', 'SIS', '2026-04-14', '08:00', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192462, '000000031482', '000002', '44654430', '3392819', '3392819', '0000201', '2026', 'JUAN CARLOS VILLON COBEÑAS', '1708308', '993872041', 'CIRUGIA ONCOLOGICA', 'CONSULTA MEDICA', 'SANDRA BEATRIZ ADRIANZEN RODRIGUEZ', 'Trabajador', '2026-04-15', '07:00', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192464, '000000003576', '000002', '44960406', '3392820', '3392820', '0000202', '2026', 'ALICIA MARIA VILLON COVEÑAS', '1486196', '999999999', 'CIRUGIA ONCOLOGICA', 'CONSULTA MEDICA', 'SANDRA BEATRIZ ADRIANZEN RODRIGUEZ', 'Trabajador', '2026-04-15', '07:20', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192466, '000000833062', '000002', '44041499', '3392821', '3392821', '0000203', '2026', 'MARCIO HERBERT VILCAPOMA BRAVO', '2389293', '961796185', 'CIRUGIA ONCOLOGICA', 'CONSULTA MEDICA', 'SANDRA BEATRIZ ADRIANZEN RODRIGUEZ', 'Trabajador', '2026-04-15', '07:40', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192468, '000000242818', '000002', '75429519', '3392822', '3392822', '0000204', '2026', 'DIEGO ALONSO QUISPE MARQUINA', '1496602', '964345732', 'CIRUGIA ONCOLOGICA', 'CONSULTA MEDICA', 'SANDRA BEATRIZ ADRIANZEN RODRIGUEZ', 'SIS', '2026-04-15', '08:00', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192470, '000000833062', '000002', '44041499', '3392823', '3392823', '0000205', '2026', 'MARCIO HERBERT VILCAPOMA BRAVO', '2389293', '961796185', 'CIRUGIA', 'CONSULTA MEDICA', 'HENRY RAFAEL ACOSTA CASTRO', 'Trabajador', '2026-04-21', '07:00', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192471, '000001257093', '000002', '47180861', '3392825', '3392825', '0000208', '2026', 'KEVIN PAUL HUAYHUAS CARIAPAZA', '2389323', NULL, 'CIRUGIA', 'CONSULTA MEDICA', 'HENRY RAFAEL ACOSTA CASTRO', 'SIS', '2026-04-21', '07:30', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192472, '000001219878', '000002', '07464323', '3392881', '3392881', '0000264', '2026', 'OLGA YOLANDA MEDRANO ESPINOZA', '2365462', '961796166', 'CIRUGIA', 'CONSULTA MEDICA', 'HENRY RAFAEL ACOSTA CASTRO', 'Pagante', '2026-04-23', '07:00', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192473, '000001255443', '000002', '43633322', '3392902', '3392902', '0000285', '2026', 'KEVIN MARTIN DUEÑAS PÉREZ', '2389314', '952316868', 'CIRUGIA', 'CONSULTA MEDICA', 'HENRY RAFAEL ACOSTA CASTRO', 'Trabajador', '2026-04-23', '07:15', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192474, '000000002394', '000002', '70799456', '3392885', '3392885', '0000268', '2026', 'PAUL ENRIQUE MORAN MARIÑOS', '0639602', '993667810', 'CIRUGIA', 'CONSULTA MEDICA', 'HENRY RAFAEL ACOSTA CASTRO', 'Trabajador', '2026-04-24', '07:30', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192475, '000000131726', '000002', '72655215', '3392886', '3392886', '0000269', '2026', 'LUIS FERNANDO AYALA AYALA', '1154334', '941458972', 'CIRUGIA', 'CONSULTA MEDICA', 'HENRY RAFAEL ACOSTA CASTRO', 'Trabajador', '2026-04-24', '07:45', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192476, '000000833062', '000002', '44041499', '3392888', '3392888', '0000271', '2026', 'MARCIO HERBERT VILCAPOMA BRAVO', '2389293', '961796185', 'CIRUGIA', 'CONSULTA MEDICA', 'HENRY RAFAEL ACOSTA CASTRO', 'Trabajador', '2026-04-25', '07:00', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192477, '000001219878', '000002', '07464323', '3392898', '3392898', '0000281', '2026', 'OLGA YOLANDA MEDRANO ESPINOZA', '2365462', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'Pagante', '2026-04-25', '07:00', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(192492, '000000008926', '000002', '44041498', '3392907', '3392907', '0000290', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'Pagante', '2026-04-25', '07:17', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-26 01:51:09', '2026-04-26 01:51:09'),
	(208663, '000000008926', '000002', '44041498', '3392914', '3392914', '0000297', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'Otro', '2026-04-30', '07:00', 'NO_ENCONTRADA_SYNC', 'SIGEHOV2', 0, '2026-04-26 13:37:01', '2026-04-26 16:01:53'),
	(210006, '000000008926', '000002', '44041498', '3392915', '3392915', '0000298', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'SIS', '2026-04-29', '07:00', 'NO_ENCONTRADA_SYNC', 'SIGEHOV2', 0, '2026-04-26 13:50:09', '2026-04-26 16:01:53'),
	(221525, '000000008926', '000002', '44041498', '3392916', '3392916', '0000299', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'SIS', '2026-04-28', '07:00', 'NO_ENCONTRADA_SYNC', 'SIGEHOV2', 0, '2026-04-26 14:50:12', '2026-04-26 16:02:03'),
	(222841, '000000008926', '000002', '44041498', '3392917', '3392917', '0000300', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'SIS', '2026-04-27', '07:00', 'NO_ENCONTRADA_SYNC', 'SIGEHOV2', 0, '2026-04-26 14:54:52', '2026-04-26 16:06:53'),
	(247864, '000000008926', '000002', '44041498', '3392918', '3392918', '0000301', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'SIS', '2026-04-30', '07:00', 'NO_ENCONTRADA_SYNC', 'SIGEHOV2', 0, '2026-04-26 16:02:33', '2026-04-26 16:04:23'),
	(248301, '000000008926', '000002', '44041498', '3392919', '3392919', '0000302', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'SIS', '2026-04-29', '07:00', 'NO_ENCONTRADA_SYNC', 'SIGEHOV2', 0, '2026-04-26 16:05:13', '2026-04-26 16:06:43'),
	(248601, '000000008926', '000002', '44041498', '3392920', '3392920', '0000303', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'SIS', '2026-04-30', '07:00', 'NO_ENCONTRADA_SYNC', 'SIGEHOV2', 0, '2026-04-26 16:07:43', '2026-04-26 16:14:53'),
	(249340, '000000008926', '000002', '44041498', '3392921', '3392921', '0000304', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'SIS', '2026-04-30', '07:00', 'NO_ENCONTRADA_SYNC', 'SIGEHOV2', 0, '2026-04-26 16:15:33', '2026-04-27 07:22:21'),
	(250241, '000000008926', '000002', '44041498', '3392922', '3392922', '0000305', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'SIS', '2026-04-29', '07:00', 'NO_ENCONTRADA_SYNC', 'SIGEHOV2', 0, '2026-04-26 16:24:23', '2026-04-27 07:22:31'),
	(414070, '000000008926', '000002', '44041498', '3392923', '3392923', '0000306', '2026', 'JOSE ALBERTO RAMIREZ FLORES', '0562010', '961796166', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'Trabajador', '2026-04-30', '07:00', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-27 07:22:51', '2026-04-27 12:42:30'),
	(414187, '000000832311', '000002', '46959270', '3392924', '3392924', '0000307', '2026', 'JANET EVELYN RODRIGUEZ MEDRANO', '2016004', '930767975', 'NEUROLOGIA', 'TELECONSULTA', 'VICTOR HUBERTH ANCULLE ARAUCO', 'SIS', '2026-04-30', '07:17', 'VIGENTE', 'SIGEHOV2', 1, '2026-04-27 07:23:51', '2026-04-27 12:42:30');

-- Volcando estructura para tabla chatbot_hnch.entrantes
CREATE TABLE IF NOT EXISTS `entrantes` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `canal` varchar(10) DEFAULT NULL,
  `chat_id` bigint DEFAULT NULL,
  `texto` text,
  `username` varchar(120) DEFAULT NULL,
  `ts` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `cod_perso` varchar(20) DEFAULT NULL,
  `cod_tipod` varchar(10) DEFAULT NULL,
  `nro_documento` varchar(20) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `chat_id` (`chat_id`)
) ENGINE=InnoDB AUTO_INCREMENT=1083 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla chatbot_hnch.entrantes: ~8 rows (aproximadamente)
DELETE FROM `entrantes`;
INSERT INTO `entrantes` (`id`, `canal`, `chat_id`, `texto`, `username`, `ts`, `cod_perso`, `cod_tipod`, `nro_documento`) VALUES
	(1074, 'TG', 8563817908, 'Hola', NULL, '2026-04-27 02:13:51', '000000008926', '000002', '44041498'),
	(1075, 'TG', 8563817908, '1', NULL, '2026-04-27 02:13:55', '000000008926', '000002', '44041498'),
	(1076, 'TG', 8563817908, 'Hola', NULL, '2026-04-27 03:15:38', '000000008926', '000002', '44041498'),
	(1077, 'TG', 8563817908, '1', NULL, '2026-04-27 03:17:23', '000000008926', '000002', '44041498'),
	(1078, 'TG', 8563817908, '2', NULL, '2026-04-27 03:17:31', '000000008926', '000002', '44041498'),
	(1079, 'TG', 8563817908, '3', NULL, '2026-04-27 03:17:34', '000000008926', '000002', '44041498'),
	(1080, 'TG', 8563817908, 'hola', NULL, '2026-04-27 07:21:59', '000000008926', '000002', '44041498'),
	(1081, 'TG', 8563817908, '1', NULL, '2026-04-27 07:22:01', '000000008926', '000002', '44041498'),
	(1082, 'TG', 8563817908, 'no gracias', NULL, '2026-04-27 07:22:54', '000000008926', '000002', '44041498');

-- Volcando estructura para tabla chatbot_hnch.notificaciones
CREATE TABLE IF NOT EXISTS `notificaciones` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `chat_id` bigint DEFAULT NULL,
  `coProgci` bigint DEFAULT NULL,
  `codEpicb` bigint DEFAULT NULL,
  `fecha_cita` date DEFAULT NULL,
  `hora_cita` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `servicio` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mensaje` text COLLATE utf8mb4_unicode_ci,
  `estado_envio` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ts` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `cod_perso` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cod_tipod` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nro_documento` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fecha_cita` (`fecha_cita`)
) ENGINE=InnoDB AUTO_INCREMENT=205 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcando datos para la tabla chatbot_hnch.notificaciones: ~2 rows (aproximadamente)
DELETE FROM `notificaciones`;
INSERT INTO `notificaciones` (`id`, `chat_id`, `coProgci`, `codEpicb`, `fecha_cita`, `hora_cita`, `servicio`, `mensaje`, `estado_envio`, `ts`, `cod_perso`, `cod_tipod`, `nro_documento`) VALUES
	(202, 8563817908, 3392921, 304, '2026-04-30', '07:00', 'NEUROLOGIA', '📅 <b>RECORDATORIO DE CITA MÉDICA</b> 📅\n<b>COD CITA:</b> 3392921\n📋 <b>HISTORIA:</b> 0562010\n🧑 <b>PACIENTE:</b> JOSE ALBERTO RAMIREZ FLORES\n🪪 <b>DOC. IDENTIDAD:</b> 44041498\n---------\n🩺 <b>ESPECIALIDAD:</b> NEUROLOGIA\n🏷️ <b>ACTIVIDAD:</b> TELECONSULTA\n👨‍⚕️ <b>MÉDICO:</b> VICTOR HUBERTH ANCULLE ARAUCO\n🔵 <b>SEGURO:</b> SIS\n--------\n<b>CITA PROGRAMADA</b>\n⏰ <b>HORA:</b> 07:00     📅 <b>FECHA:</b> 30/04/2026\n• Por favor, acudir 45 minutos antes a su cita.\n\n---\n\n<b>Código de Cita: 3392921</b>\n¿Podría confirmar su asistencia para la cita de <b>NEUROLOGIA</b>\nel <b>30/04/2026</b> a las <b>07:00</b>?', 'ENVIADO', '2026-04-26 16:15:50', '000000008926', '000002', '44041498'),
	(203, 8563817908, 3392922, 305, '2026-04-29', '07:00', 'NEUROLOGIA', '📅 <b>RECORDATORIO DE CITA MÉDICA</b> 📅\n<b>COD CITA:</b> 3392922\n📋 <b>HISTORIA:</b> 0562010\n🧑 <b>PACIENTE:</b> JOSE ALBERTO RAMIREZ FLORES\n🪪 <b>DOC. IDENTIDAD:</b> 44041498\n---------\n🩺 <b>ESPECIALIDAD:</b> NEUROLOGIA\n🏷️ <b>ACTIVIDAD:</b> TELECONSULTA\n👨‍⚕️ <b>MÉDICO:</b> VICTOR HUBERTH ANCULLE ARAUCO\n🔵 <b>SEGURO:</b> SIS\n--------\n<b>CITA PROGRAMADA</b>\n⏰ <b>HORA:</b> 07:00     📅 <b>FECHA:</b> 29/04/2026\n• Por favor, acudir 45 minutos antes a su cita.\n\n---\n\n<b>Código de Cita: 3392922</b>\n¿Podría confirmar su asistencia para la cita de <b>NEUROLOGIA</b>\nel <b>29/04/2026</b> a las <b>07:00</b>?', 'ENVIADO', '2026-04-26 16:24:50', '000000008926', '000002', '44041498'),
	(204, 8563817908, 3392923, 306, '2026-04-30', '07:00', 'NEUROLOGIA', '📅 <b>RECORDATORIO DE CITA MÉDICA</b> 📅\n<b>COD CITA:</b> 3392923\n📋 <b>HISTORIA:</b> 0562010\n🧑 <b>PACIENTE:</b> JOSE ALBERTO RAMIREZ FLORES\n🪪 <b>DOC. IDENTIDAD:</b> 44041498\n---------\n🩺 <b>ESPECIALIDAD:</b> NEUROLOGIA\n🏷️ <b>ACTIVIDAD:</b> TELECONSULTA\n👨‍⚕️ <b>MÉDICO:</b> VICTOR HUBERTH ANCULLE ARAUCO\n🟠 <b>SEGURO:</b> Trabajador\n--------\n<b>CITA PROGRAMADA</b>\n⏰ <b>HORA:</b> 07:00     📅 <b>FECHA:</b> 30/04/2026\n• Por favor, acudir 45 minutos antes a su cita.\n\n---\n\n<b>Código de Cita: 3392923</b>\n¿Podría confirmar su asistencia para la cita de <b>NEUROLOGIA</b>\nel <b>30/04/2026</b> a las <b>07:00</b>?', 'ENVIADO', '2026-04-27 07:23:18', '000000008926', '000002', '44041498');

-- Volcando estructura para tabla chatbot_hnch.pacientes
CREATE TABLE IF NOT EXISTS `pacientes` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `chat_id` bigint NOT NULL,
  `username` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `first_name` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `last_name` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `consent` tinyint DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `cod_perso` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cod_tipod` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nro_documento` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `chat_id` (`chat_id`),
  KEY `idx_pacientes_cod_perso` (`cod_perso`)
) ENGINE=InnoDB AUTO_INCREMENT=166 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcando datos para la tabla chatbot_hnch.pacientes: ~4 rows (aproximadamente)
DELETE FROM `pacientes`;
INSERT INTO `pacientes` (`id`, `chat_id`, `username`, `first_name`, `last_name`, `phone`, `consent`, `created_at`, `cod_perso`, `cod_tipod`, `nro_documento`) VALUES
	(162, 8563817908, NULL, NULL, NULL, NULL, 1, '2026-04-26 02:37:32', NULL, NULL, '44041498'),
	(163, 8563817908, NULL, NULL, NULL, NULL, 1, '2026-04-26 02:37:56', NULL, NULL, '44041498'),
	(164, 8563817908, NULL, NULL, NULL, NULL, 1, '2026-04-26 13:29:51', NULL, NULL, '07464323'),
	(165, 8563817908, NULL, NULL, NULL, NULL, 1, '2026-04-26 13:41:48', NULL, NULL, '44041498');

-- Volcando estructura para tabla chatbot_hnch.pendientes
CREATE TABLE IF NOT EXISTS `pendientes` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `cod_cita` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `chat_id` bigint NOT NULL,
  `fecha_cita` date DEFAULT NULL,
  `hora_cita` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `servicio` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `codEpicb` varchar(7) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estado` varchar(1) COLLATE utf8mb4_unicode_ci NOT NULL,
  `respuesta` enum('SI','NO') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_envio` datetime DEFAULT CURRENT_TIMESTAMP,
  `fecha_cierre` datetime DEFAULT NULL,
  `error_detalle` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_registro` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `medico` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `especialidad` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nro_cel` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `actividad` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cod_perso` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cod_tipod` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nro_documento` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_chat_estado` (`chat_id`,`estado`),
  KEY `idx_cita` (`cod_cita`),
  KEY `idx_fecha_cita` (`fecha_cita`),
  KEY `idx_pendientes_cod_perso_estado` (`cod_perso`,`estado`)
) ENGINE=InnoDB AUTO_INCREMENT=200 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcando datos para la tabla chatbot_hnch.pendientes: ~3 rows (aproximadamente)
DELETE FROM `pendientes`;
INSERT INTO `pendientes` (`id`, `cod_cita`, `chat_id`, `fecha_cita`, `hora_cita`, `servicio`, `codEpicb`, `estado`, `respuesta`, `fecha_envio`, `fecha_cierre`, `error_detalle`, `fecha_registro`, `medico`, `especialidad`, `nro_cel`, `actividad`, `cod_perso`, `cod_tipod`, `nro_documento`) VALUES
	(197, '3392921', 8563817908, '2026-04-30', '07:00', 'NEUROLOGIA', '0000304', 'C', 'SI', '2026-04-26 11:15:50', '2026-04-26 11:16:12', NULL, '2026-04-26 16:15:50', 'VICTOR HUBERTH ANCULLE ARAUCO', 'NEUROLOGIA', '961796166', 'TELECONSULTA', '000000008926', '000002', '44041498'),
	(198, '3392922', 8563817908, '2026-04-29', '07:00', 'NEUROLOGIA', '0000305', 'C', 'NO', '2026-04-26 11:24:50', '2026-04-26 11:24:59', NULL, '2026-04-26 16:24:50', 'VICTOR HUBERTH ANCULLE ARAUCO', 'NEUROLOGIA', '961796166', 'TELECONSULTA', '000000008926', '000002', '44041498'),
	(199, '3392923', 8563817908, '2026-04-30', '07:00', 'NEUROLOGIA', '0000306', 'C', NULL, '2026-04-27 02:23:18', '2026-04-27 07:35:48', NULL, '2026-04-27 07:23:18', 'VICTOR HUBERTH ANCULLE ARAUCO', 'NEUROLOGIA', '961796166', 'TELECONSULTA', '000000008926', '000002', '44041498');

-- Volcando estructura para tabla chatbot_hnch.sesiones_telegram
CREATE TABLE IF NOT EXISTS `sesiones_telegram` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `chat_id` bigint NOT NULL,
  `telefono` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `validado` tinyint(1) NOT NULL DEFAULT '0',
  `fecha_validacion` datetime DEFAULT NULL,
  `ultimo_acceso` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `ultima_interaccion` timestamp NULL DEFAULT NULL,
  `cod_perso` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cod_tipod` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nro_documento` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_chat_id` (`chat_id`),
  KEY `idx_telefono` (`telefono`),
  KEY `idx_sesiones_cod_perso` (`cod_perso`)
) ENGINE=InnoDB AUTO_INCREMENT=204 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Volcando datos para la tabla chatbot_hnch.sesiones_telegram: ~1 rows (aproximadamente)
DELETE FROM `sesiones_telegram`;
INSERT INTO `sesiones_telegram` (`id`, `chat_id`, `telefono`, `validado`, `fecha_validacion`, `ultimo_acceso`, `created_at`, `updated_at`, `ultima_interaccion`, `cod_perso`, `cod_tipod`, `nro_documento`) VALUES
	(202, 8563817908, '51961796166', 1, NULL, NULL, '2026-04-26 13:41:48', '2026-04-27 07:22:54', '2026-04-27 07:22:54', '000000008926', '000002', '44041498');

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;
