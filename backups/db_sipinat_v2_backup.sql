-- MySQL dump 10.13  Distrib 8.4.13, for Linux (x86_64)
--
-- Host: localhost    Database: db_sipinat_v2
-- ------------------------------------------------------
-- Server version	8.4.13

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `db_sipinat_v2`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `db_sipinat_v2` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `db_sipinat_v2`;

--
-- Table structure for table `alembic_version`
--

DROP TABLE IF EXISTS `alembic_version`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `alembic_version` (
  `version_num` varchar(32) NOT NULL,
  PRIMARY KEY (`version_num`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `alembic_version`
--

LOCK TABLES `alembic_version` WRITE;
/*!40000 ALTER TABLE `alembic_version` DISABLE KEYS */;
INSERT INTO `alembic_version` VALUES ('0001_initial_sipinat_v2');
/*!40000 ALTER TABLE `alembic_version` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `student_grades`
--

DROP TABLE IF EXISTS `student_grades`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `student_grades` (
  `id` int NOT NULL AUTO_INCREMENT,
  `student_id` int NOT NULL,
  `course_code` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `letter_grade` varchar(4) COLLATE utf8mb4_unicode_ci NOT NULL,
  `grade_points` decimal(4,2) NOT NULL,
  `normalized_score` decimal(6,2) NOT NULL,
  `source` enum('MANUAL','EXCEL','PDF') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'MANUAL',
  `updated_at` datetime NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_student_course` (`student_id`,`course_code`),
  CONSTRAINT `student_grades_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=65 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `student_grades`
--

LOCK TABLES `student_grades` WRITE;
/*!40000 ALTER TABLE `student_grades` DISABLE KEYS */;
INSERT INTO `student_grades` VALUES (33,3,'21B01C105','A',4.00,100.00,'EXCEL','2026-11-26 23:42:09'),(34,3,'21B01C104','A-',3.75,93.75,'EXCEL','2026-11-26 23:42:09'),(35,3,'21B01C103','A',4.00,100.00,'EXCEL','2026-11-26 23:42:09'),(36,3,'21B01C108','B+',3.25,81.25,'EXCEL','2026-11-26 23:42:09'),(37,3,'21B01C102','A',4.00,100.00,'EXCEL','2026-11-26 23:42:09'),(38,3,'21B01C107','B+',3.25,81.25,'EXCEL','2026-11-26 23:42:09'),(39,3,'21B10C101','B-',2.75,68.75,'EXCEL','2026-11-26 23:42:09'),(40,3,'21B01C106','A-',3.75,93.75,'EXCEL','2026-11-26 23:42:09'),(41,3,'21B01C202','A-',3.75,93.75,'EXCEL','2026-11-26 23:42:09'),(42,3,'21B01C207','B',3.00,75.00,'EXCEL','2026-11-26 23:42:09'),(43,3,'21B01C201','B',3.00,75.00,'EXCEL','2026-11-26 23:42:09'),(44,3,'21B01C206','A',4.00,100.00,'EXCEL','2026-11-26 23:42:09'),(45,3,'21B01C205','A',4.00,100.00,'EXCEL','2026-11-26 23:42:09'),(46,3,'21B01C204','A',4.00,100.00,'EXCEL','2026-11-26 23:42:09'),(47,3,'21B01C203','A-',3.75,93.75,'EXCEL','2026-11-26 23:42:09'),(48,3,'21B01C208','B+',3.25,81.25,'EXCEL','2026-11-26 23:42:09'),(49,3,'21B01C305','B+',3.25,81.25,'EXCEL','2026-11-26 23:42:09'),(50,3,'21B01C304','A-',3.75,93.75,'EXCEL','2026-11-26 23:42:09'),(51,3,'21B01C303','A',4.00,100.00,'EXCEL','2026-11-26 23:42:09'),(52,3,'21B01C308','B+',3.25,81.25,'EXCEL','2026-11-26 23:42:09'),(53,3,'21B01C302','C+',2.25,56.25,'EXCEL','2026-11-26 23:42:09'),(54,3,'21B01C307','A-',3.75,93.75,'EXCEL','2026-11-26 23:42:09'),(55,3,'21B01C301','A',4.00,100.00,'EXCEL','2026-11-26 23:42:09'),(56,3,'21B01C306','A',4.00,100.00,'EXCEL','2026-11-26 23:42:09'),(57,3,'21B01C402','A-',3.75,93.75,'EXCEL','2026-11-26 23:42:09'),(58,3,'21B01C407','B+',3.25,81.25,'EXCEL','2026-11-26 23:42:09'),(59,3,'21B01C401','A',4.00,100.00,'EXCEL','2026-11-26 23:42:09'),(60,3,'21B01C406','A-',3.75,93.75,'EXCEL','2026-11-26 23:42:09'),(61,3,'21B01C405','B',3.00,75.00,'EXCEL','2026-11-26 23:42:09'),(62,3,'21B01C404','B-',2.75,68.75,'EXCEL','2026-11-26 23:42:09'),(63,3,'21B01C403','B+',3.25,81.25,'EXCEL','2026-11-26 23:42:09'),(64,3,'21B01C408','A',4.00,100.00,'EXCEL','2026-11-26 23:42:09');
/*!40000 ALTER TABLE `student_grades` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `student_recommendations`
--

DROP TABLE IF EXISTS `student_recommendations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `student_recommendations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `student_id` int NOT NULL,
  `specialization_code` varchar(16) COLLATE utf8mb4_unicode_ci NOT NULL,
  `academic_score` decimal(7,4) NOT NULL,
  `competency_score` decimal(7,4) NOT NULL,
  `suitability_score` decimal(8,5) NOT NULL,
  `rank_position` int NOT NULL,
  `reason` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `advice` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `trace_json` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `calculated_at` datetime NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_student_spec_rec` (`student_id`,`specialization_code`),
  CONSTRAINT `student_recommendations_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `student_recommendations`
--

LOCK TABLES `student_recommendations` WRITE;
/*!40000 ALTER TABLE `student_recommendations` DISABLE KEYS */;
INSERT INTO `student_recommendations` VALUES (4,3,'SC-02',89.9241,50.0000,84.44450,1,'Skor akademik 89.92 dan skor tes 50.00 mengaktifkan aturan R8 (1.00) dengan nilai kesesuaian 84.44%.','Nilai mata kuliah Sistem Cerdas sudah tinggi (89.92), namun hasil tes kompetensinya masih rendah (50.00).','{\"academicInput\": 89.92, \"competencyInput\": 50.0, \"suitabilityScore\": 84.44, \"memberships\": {\"academic\": {\"LOW\": 0.0, \"MEDIUM\": 0.0, \"HIGH\": 1.0}, \"competency\": {\"LOW\": 0.0, \"MEDIUM\": 1.0, \"HIGH\": 0.0}}, \"ruleActivations\": [{\"ruleCode\": \"R1\", \"academicSet\": \"LOW\", \"competencySet\": \"LOW\", \"outputSet\": \"LOW\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Rendah AND Tes Rendah -> Kesesuaian Rendah\"}, {\"ruleCode\": \"R2\", \"academicSet\": \"LOW\", \"competencySet\": \"MEDIUM\", \"outputSet\": \"LOW\", \"academicDegree\": 0.0, \"competencyDegree\": 1.0, \"alpha\": 0.0, \"description\": \"Akademik Rendah AND Tes Sedang -> Kesesuaian Rendah\"}, {\"ruleCode\": \"R3\", \"academicSet\": \"LOW\", \"competencySet\": \"HIGH\", \"outputSet\": \"MEDIUM\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Rendah AND Tes Tinggi -> Kesesuaian Sedang\"}, {\"ruleCode\": \"R4\", \"academicSet\": \"MEDIUM\", \"competencySet\": \"LOW\", \"outputSet\": \"LOW\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Sedang AND Tes Rendah -> Kesesuaian Rendah\"}, {\"ruleCode\": \"R5\", \"academicSet\": \"MEDIUM\", \"competencySet\": \"MEDIUM\", \"outputSet\": \"MEDIUM\", \"academicDegree\": 0.0, \"competencyDegree\": 1.0, \"alpha\": 0.0, \"description\": \"Akademik Sedang AND Tes Sedang -> Kesesuaian Sedang\"}, {\"ruleCode\": \"R6\", \"academicSet\": \"MEDIUM\", \"competencySet\": \"HIGH\", \"outputSet\": \"HIGH\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Sedang AND Tes Tinggi -> Kesesuaian Tinggi\"}, {\"ruleCode\": \"R7\", \"academicSet\": \"HIGH\", \"competencySet\": \"LOW\", \"outputSet\": \"MEDIUM\", \"academicDegree\": 1.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Tinggi AND Tes Rendah -> Kesesuaian Sedang\"}, {\"ruleCode\": \"R8\", \"academicSet\": \"HIGH\", \"competencySet\": \"MEDIUM\", \"outputSet\": \"HIGH\", \"academicDegree\": 1.0, \"competencyDegree\": 1.0, \"alpha\": 1.0, \"description\": \"Akademik Tinggi AND Tes Sedang -> Kesesuaian Tinggi\"}, {\"ruleCode\": \"R9\", \"academicSet\": \"HIGH\", \"competencySet\": \"HIGH\", \"outputSet\": \"HIGH\", \"academicDegree\": 1.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Tinggi AND Tes Tinggi -> Kesesuaian Tinggi\"}], \"centroidNumerator\": 2533.335, \"centroidDenominator\": 30.0, \"samplingStep\": 0.1, \"aggregatedCurve\": {\"z\": [0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 10.0, 11.0, 12.0, 13.0, 14.0, 15.0, 16.0, 17.0, 18.0, 19.0, 20.0, 21.0, 22.0, 23.0, 24.0, 25.0, 26.0, 27.0, 28.0, 29.0, 30.0, 31.0, 32.0, 33.0, 34.0, 35.0, 36.0, 37.0, 38.0, 39.0, 40.0, 41.0, 42.0, 43.0, 44.0, 45.0, 46.0, 47.0, 48.0, 49.0, 50.0, 51.0, 52.0, 53.0, 54.0, 55.0, 56.0, 57.0, 58.0, 59.0, 60.0, 61.0, 62.0, 63.0, 64.0, 65.0, 66.0, 67.0, 68.0, 69.0, 70.0, 71.0, 72.0, 73.0, 74.0, 75.0, 76.0, 77.0, 78.0, 79.0, 80.0, 81.0, 82.0, 83.0, 84.0, 85.0, 86.0, 87.0, 88.0, 89.0, 90.0, 91.0, 92.0, 93.0, 94.0, 95.0, 96.0, 97.0, 98.0, 99.0, 100.0], \"mu\": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]}}','2026-11-26 15:42:38'),(5,3,'JDF-03',86.8551,40.0000,83.11119,2,'Skor akademik 86.86 dan skor tes 40.00 mengaktifkan aturan R8 (0.67) dengan nilai kesesuaian 83.11%.','Nilai mata kuliah Jaringan & Digital Forensik sudah tinggi (86.86), namun hasil tes kompetensinya masih rendah (40.00).','{\"academicInput\": 86.86, \"competencyInput\": 40.0, \"suitabilityScore\": 83.11, \"memberships\": {\"academic\": {\"LOW\": 0.0, \"MEDIUM\": 0.0, \"HIGH\": 1.0}, \"competency\": {\"LOW\": 0.0, \"MEDIUM\": 0.6667, \"HIGH\": 0.0}}, \"ruleActivations\": [{\"ruleCode\": \"R1\", \"academicSet\": \"LOW\", \"competencySet\": \"LOW\", \"outputSet\": \"LOW\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Rendah AND Tes Rendah -> Kesesuaian Rendah\"}, {\"ruleCode\": \"R2\", \"academicSet\": \"LOW\", \"competencySet\": \"MEDIUM\", \"outputSet\": \"LOW\", \"academicDegree\": 0.0, \"competencyDegree\": 0.6667, \"alpha\": 0.0, \"description\": \"Akademik Rendah AND Tes Sedang -> Kesesuaian Rendah\"}, {\"ruleCode\": \"R3\", \"academicSet\": \"LOW\", \"competencySet\": \"HIGH\", \"outputSet\": \"MEDIUM\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Rendah AND Tes Tinggi -> Kesesuaian Sedang\"}, {\"ruleCode\": \"R4\", \"academicSet\": \"MEDIUM\", \"competencySet\": \"LOW\", \"outputSet\": \"LOW\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Sedang AND Tes Rendah -> Kesesuaian Rendah\"}, {\"ruleCode\": \"R5\", \"academicSet\": \"MEDIUM\", \"competencySet\": \"MEDIUM\", \"outputSet\": \"MEDIUM\", \"academicDegree\": 0.0, \"competencyDegree\": 0.6667, \"alpha\": 0.0, \"description\": \"Akademik Sedang AND Tes Sedang -> Kesesuaian Sedang\"}, {\"ruleCode\": \"R6\", \"academicSet\": \"MEDIUM\", \"competencySet\": \"HIGH\", \"outputSet\": \"HIGH\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Sedang AND Tes Tinggi -> Kesesuaian Tinggi\"}, {\"ruleCode\": \"R7\", \"academicSet\": \"HIGH\", \"competencySet\": \"LOW\", \"outputSet\": \"MEDIUM\", \"academicDegree\": 1.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Tinggi AND Tes Rendah -> Kesesuaian Sedang\"}, {\"ruleCode\": \"R8\", \"academicSet\": \"HIGH\", \"competencySet\": \"MEDIUM\", \"outputSet\": \"HIGH\", \"academicDegree\": 1.0, \"competencyDegree\": 0.6667, \"alpha\": 0.6667, \"description\": \"Akademik Tinggi AND Tes Sedang -> Kesesuaian Tinggi\"}, {\"ruleCode\": \"R9\", \"academicSet\": \"HIGH\", \"competencySet\": \"HIGH\", \"outputSet\": \"HIGH\", \"academicDegree\": 1.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Tinggi AND Tes Tinggi -> Kesesuaian Tinggi\"}], \"centroidNumerator\": 1846.9106, \"centroidDenominator\": 22.2222, \"samplingStep\": 0.1, \"aggregatedCurve\": {\"z\": [0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 10.0, 11.0, 12.0, 13.0, 14.0, 15.0, 16.0, 17.0, 18.0, 19.0, 20.0, 21.0, 22.0, 23.0, 24.0, 25.0, 26.0, 27.0, 28.0, 29.0, 30.0, 31.0, 32.0, 33.0, 34.0, 35.0, 36.0, 37.0, 38.0, 39.0, 40.0, 41.0, 42.0, 43.0, 44.0, 45.0, 46.0, 47.0, 48.0, 49.0, 50.0, 51.0, 52.0, 53.0, 54.0, 55.0, 56.0, 57.0, 58.0, 59.0, 60.0, 61.0, 62.0, 63.0, 64.0, 65.0, 66.0, 67.0, 68.0, 69.0, 70.0, 71.0, 72.0, 73.0, 74.0, 75.0, 76.0, 77.0, 78.0, 79.0, 80.0, 81.0, 82.0, 83.0, 84.0, 85.0, 86.0, 87.0, 88.0, 89.0, 90.0, 91.0, 92.0, 93.0, 94.0, 95.0, 96.0, 97.0, 98.0, 99.0, 100.0], \"mu\": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667, 0.6667]}}','2026-11-26 15:42:38'),(6,3,'ES-01',85.6486,20.0000,50.00000,3,'Skor akademik 85.65 dan skor tes 20.00 mengaktifkan aturan R7 (1.00) dengan nilai kesesuaian 50.00%.','Nilai mata kuliah Embedded System sudah tinggi (85.65), namun hasil tes kompetensinya masih rendah (20.00).','{\"academicInput\": 85.65, \"competencyInput\": 20.0, \"suitabilityScore\": 50.0, \"memberships\": {\"academic\": {\"LOW\": 0.0, \"MEDIUM\": 0.0, \"HIGH\": 1.0}, \"competency\": {\"LOW\": 1.0, \"MEDIUM\": 0.0, \"HIGH\": 0.0}}, \"ruleActivations\": [{\"ruleCode\": \"R1\", \"academicSet\": \"LOW\", \"competencySet\": \"LOW\", \"outputSet\": \"LOW\", \"academicDegree\": 0.0, \"competencyDegree\": 1.0, \"alpha\": 0.0, \"description\": \"Akademik Rendah AND Tes Rendah -> Kesesuaian Rendah\"}, {\"ruleCode\": \"R2\", \"academicSet\": \"LOW\", \"competencySet\": \"MEDIUM\", \"outputSet\": \"LOW\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Rendah AND Tes Sedang -> Kesesuaian Rendah\"}, {\"ruleCode\": \"R3\", \"academicSet\": \"LOW\", \"competencySet\": \"HIGH\", \"outputSet\": \"MEDIUM\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Rendah AND Tes Tinggi -> Kesesuaian Sedang\"}, {\"ruleCode\": \"R4\", \"academicSet\": \"MEDIUM\", \"competencySet\": \"LOW\", \"outputSet\": \"LOW\", \"academicDegree\": 0.0, \"competencyDegree\": 1.0, \"alpha\": 0.0, \"description\": \"Akademik Sedang AND Tes Rendah -> Kesesuaian Rendah\"}, {\"ruleCode\": \"R5\", \"academicSet\": \"MEDIUM\", \"competencySet\": \"MEDIUM\", \"outputSet\": \"MEDIUM\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Sedang AND Tes Sedang -> Kesesuaian Sedang\"}, {\"ruleCode\": \"R6\", \"academicSet\": \"MEDIUM\", \"competencySet\": \"HIGH\", \"outputSet\": \"HIGH\", \"academicDegree\": 0.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Sedang AND Tes Tinggi -> Kesesuaian Tinggi\"}, {\"ruleCode\": \"R7\", \"academicSet\": \"HIGH\", \"competencySet\": \"LOW\", \"outputSet\": \"MEDIUM\", \"academicDegree\": 1.0, \"competencyDegree\": 1.0, \"alpha\": 1.0, \"description\": \"Akademik Tinggi AND Tes Rendah -> Kesesuaian Sedang\"}, {\"ruleCode\": \"R8\", \"academicSet\": \"HIGH\", \"competencySet\": \"MEDIUM\", \"outputSet\": \"HIGH\", \"academicDegree\": 1.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Tinggi AND Tes Sedang -> Kesesuaian Tinggi\"}, {\"ruleCode\": \"R9\", \"academicSet\": \"HIGH\", \"competencySet\": \"HIGH\", \"outputSet\": \"HIGH\", \"academicDegree\": 1.0, \"competencyDegree\": 0.0, \"alpha\": 0.0, \"description\": \"Akademik Tinggi AND Tes Tinggi -> Kesesuaian Tinggi\"}], \"centroidNumerator\": 1500.0, \"centroidDenominator\": 30.0, \"samplingStep\": 0.1, \"aggregatedCurve\": {\"z\": [0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 10.0, 11.0, 12.0, 13.0, 14.0, 15.0, 16.0, 17.0, 18.0, 19.0, 20.0, 21.0, 22.0, 23.0, 24.0, 25.0, 26.0, 27.0, 28.0, 29.0, 30.0, 31.0, 32.0, 33.0, 34.0, 35.0, 36.0, 37.0, 38.0, 39.0, 40.0, 41.0, 42.0, 43.0, 44.0, 45.0, 46.0, 47.0, 48.0, 49.0, 50.0, 51.0, 52.0, 53.0, 54.0, 55.0, 56.0, 57.0, 58.0, 59.0, 60.0, 61.0, 62.0, 63.0, 64.0, 65.0, 66.0, 67.0, 68.0, 69.0, 70.0, 71.0, 72.0, 73.0, 74.0, 75.0, 76.0, 77.0, 78.0, 79.0, 80.0, 81.0, 82.0, 83.0, 84.0, 85.0, 86.0, 87.0, 88.0, 89.0, 90.0, 91.0, 92.0, 93.0, 94.0, 95.0, 96.0, 97.0, 98.0, 99.0, 100.0], \"mu\": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0333, 0.0667, 0.1, 0.1333, 0.1667, 0.2, 0.2333, 0.2667, 0.3, 0.3333, 0.3667, 0.4, 0.4333, 0.4667, 0.5, 0.5333, 0.5667, 0.6, 0.6333, 0.6667, 0.7, 0.7333, 0.7667, 0.8, 0.8333, 0.8667, 0.9, 0.9333, 0.9667, 1.0, 0.9667, 0.9333, 0.9, 0.8667, 0.8333, 0.8, 0.7667, 0.7333, 0.7, 0.6667, 0.6333, 0.6, 0.5667, 0.5333, 0.5, 0.4667, 0.4333, 0.4, 0.3667, 0.3333, 0.3, 0.2667, 0.2333, 0.2, 0.1667, 0.1333, 0.1, 0.0667, 0.0333, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]}}','2026-11-26 15:42:38');
/*!40000 ALTER TABLE `student_recommendations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `student_test_items`
--

DROP TABLE IF EXISTS `student_test_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `student_test_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `student_id` int NOT NULL,
  `order_no` int NOT NULL,
  `question_code` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `specialization_code` varchar(16) COLLATE utf8mb4_unicode_ci NOT NULL,
  `option_order_json` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `selected_display_index` int DEFAULT NULL,
  `is_correct` tinyint(1) DEFAULT NULL,
  `answered_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_student_order` (`student_id`,`order_no`),
  UNIQUE KEY `uq_student_question` (`student_id`,`question_code`),
  CONSTRAINT `student_test_items_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=61 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `student_test_items`
--

LOCK TABLES `student_test_items` WRITE;
/*!40000 ALTER TABLE `student_test_items` DISABLE KEYS */;
INSERT INTO `student_test_items` VALUES (31,3,1,'REF-SC-02-004','SC-02','[3, 0, 1, 2]',1,0,'2026-11-26 15:42:17'),(32,3,2,'REF-SC-02-005','SC-02','[0, 2, 3, 1]',1,1,'2026-11-26 15:42:19'),(33,3,3,'REF-SC-02-002','SC-02','[1, 0, 2, 3]',1,1,'2026-11-26 15:42:19'),(34,3,4,'REF-SC-02-001','SC-02','[3, 0, 2, 1]',1,0,'2026-11-26 15:42:20'),(35,3,5,'REF-ES-01-008','ES-01','[2, 1, 3, 0]',1,0,'2026-11-26 15:42:21'),(36,3,6,'REF-ES-01-005','ES-01','[0, 3, 1, 2]',1,0,'2026-11-26 15:42:22'),(37,3,7,'REF-ES-01-003','ES-01','[1, 3, 2, 0]',1,0,'2026-11-26 15:42:22'),(38,3,8,'REF-SC-02-006','SC-02','[0, 3, 1, 2]',1,1,'2026-11-26 15:42:23'),(39,3,9,'REF-SC-02-008','SC-02','[0, 3, 1, 2]',1,0,'2026-11-26 15:42:24'),(40,3,10,'REF-JDF-03-008','JDF-03','[1, 3, 0, 2]',1,0,'2026-11-26 15:42:24'),(41,3,11,'REF-ES-01-001','ES-01','[0, 2, 1, 3]',1,0,'2026-11-26 15:42:25'),(42,3,12,'REF-JDF-03-009','JDF-03','[0, 1, 3, 2]',1,1,'2026-11-26 15:42:26'),(43,3,13,'REF-JDF-03-002','JDF-03','[1, 3, 0, 2]',1,0,'2026-11-26 15:42:27'),(44,3,14,'REF-ES-01-004','ES-01','[3, 2, 1, 0]',1,1,'2026-11-26 15:42:27'),(45,3,15,'REF-JDF-03-005','JDF-03','[1, 3, 2, 0]',1,1,'2026-11-26 15:42:28'),(46,3,16,'REF-ES-01-002','ES-01','[2, 1, 0, 3]',1,0,'2026-11-26 15:42:28'),(47,3,17,'REF-SC-02-009','SC-02','[0, 1, 3, 2]',1,0,'2026-11-26 15:42:29'),(48,3,18,'REF-SC-02-003','SC-02','[1, 0, 2, 3]',1,0,'2026-11-26 15:42:29'),(49,3,19,'REF-JDF-03-010','JDF-03','[0, 3, 2, 1]',1,0,'2026-11-26 15:42:30'),(50,3,20,'REF-ES-01-007','ES-01','[3, 1, 0, 2]',1,0,'2026-11-26 15:42:30'),(51,3,21,'REF-JDF-03-006','JDF-03','[2, 1, 3, 0]',1,1,'2026-11-26 15:42:30'),(52,3,22,'REF-JDF-03-007','JDF-03','[1, 2, 3, 0]',1,1,'2026-11-26 15:42:30'),(53,3,23,'REF-JDF-03-003','JDF-03','[3, 1, 0, 2]',1,0,'2026-11-26 15:42:31'),(54,3,24,'REF-JDF-03-001','JDF-03','[3, 1, 0, 2]',1,0,'2026-11-26 15:42:31'),(55,3,25,'REF-SC-02-007','SC-02','[1, 0, 3, 2]',1,1,'2026-11-26 15:42:31'),(56,3,26,'REF-JDF-03-004','JDF-03','[0, 2, 1, 3]',1,0,'2026-11-26 15:42:31'),(57,3,27,'REF-ES-01-006','ES-01','[3, 1, 2, 0]',1,0,'2026-11-26 15:42:32'),(58,3,28,'REF-ES-01-010','ES-01','[2, 1, 0, 3]',1,1,'2026-11-26 15:42:32'),(59,3,29,'REF-SC-02-010','SC-02','[0, 3, 1, 2]',1,1,'2026-11-26 15:42:33'),(60,3,30,'REF-ES-01-009','ES-01','[2, 1, 0, 3]',1,0,'2026-11-26 15:42:34');
/*!40000 ALTER TABLE `student_test_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `student_test_scores`
--

DROP TABLE IF EXISTS `student_test_scores`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `student_test_scores` (
  `id` int NOT NULL AUTO_INCREMENT,
  `student_id` int NOT NULL,
  `specialization_code` varchar(16) COLLATE utf8mb4_unicode_ci NOT NULL,
  `correct_count` int NOT NULL,
  `total_questions` int NOT NULL DEFAULT '10',
  `competency_score` decimal(7,4) NOT NULL,
  `locked_at` datetime NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_student_spec_score` (`student_id`,`specialization_code`),
  CONSTRAINT `student_test_scores_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `student_test_scores`
--

LOCK TABLES `student_test_scores` WRITE;
/*!40000 ALTER TABLE `student_test_scores` DISABLE KEYS */;
INSERT INTO `student_test_scores` VALUES (4,3,'ES-01',2,10,20.0000,'2026-11-26 15:42:38'),(5,3,'SC-02',5,10,50.0000,'2026-11-26 15:42:38'),(6,3,'JDF-03',4,10,40.0000,'2026-11-26 15:42:38');
/*!40000 ALTER TABLE `student_test_scores` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `students`
--

DROP TABLE IF EXISTS `students`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `students` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nim` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `full_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `prodi` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Teknik Komputer',
  `class_name` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `angkatan` int NOT NULL DEFAULT '2025',
  `semester` int NOT NULL DEFAULT '4',
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `has_seen_onboarding` tinyint(1) NOT NULL DEFAULT '0',
  `preferred_specialization_code` varchar(16) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `workflow_status` enum('NOT_STARTED','GRADES_READY','TESTING','COMPLETED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'NOT_STARTED',
  `test_locked` tinyint(1) NOT NULL DEFAULT '0',
  `test_started_at` datetime DEFAULT NULL,
  `test_completed_at` datetime DEFAULT NULL,
  `last_calculated_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT (now()),
  `updated_at` datetime NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  UNIQUE KEY `nim` (`nim`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `students`
--

LOCK TABLES `students` WRITE;
/*!40000 ALTER TABLE `students` DISABLE KEYS */;
INSERT INTO `students` VALUES (1,'250210500014','Asyifa Nur Cahya Kamila','Teknik Komputer','TEKOM A',2025,4,'$argon2id$v=19$m=65536,t=3,p=4$v9WjtyKomGxey4Vh47w5Fw$czhWk4az6tQKmK/UUDQgIoD5cyvEXsHlafyBtXoeyYo',0,NULL,'NOT_STARTED',0,NULL,NULL,NULL,'2026-11-26 23:29:00','2026-11-26 23:29:00'),(2,'250210500034','Warnisyah Armin','Teknik Komputer','TEKOM A',2025,4,'$argon2id$v=19$m=65536,t=3,p=4$Jmm8Dj9KvOzkEZ9YhVreXQ$VPCFfbqYmf4c9oPBGX/E9f8Pn9tNE/A1wFFIppfjutg',0,NULL,'NOT_STARTED',0,NULL,NULL,NULL,'2026-11-26 23:29:00','2026-11-26 23:29:00'),(3,'250210501029','Marshel Andhino S. Gorung','Teknik Komputer','TEKOM B',2025,4,'$argon2id$v=19$m=65536,t=3,p=4$KuMUdnU11PHqpr3UhuALmw$8VpQ71oZhXvYN8BSxb1VN1Ft7KdBJniGLJspHdZktD4',1,'SC-02','COMPLETED',1,'2026-11-26 15:42:14','2026-11-26 15:42:38','2026-11-26 15:42:38','2026-11-26 23:29:00','2026-11-26 23:42:38'),(4,'240210501001','Andi Pratama Putra','Teknik Komputer','TEKOM A',2024,4,'$argon2id$v=19$m=65536,t=3,p=4$HAXtf9WvnmUM7EmGSG/ymQ$3w/woFnVO+rKlBtDiweUb/g9S/cT2PBn6o6rgRL96fc',0,NULL,'NOT_STARTED',0,NULL,NULL,NULL,'2026-11-26 23:29:00','2026-11-26 23:29:00'),(5,'240210501002','Siti Nurhaliza Rahman','Teknik Komputer','TEKOM B',2024,4,'$argon2id$v=19$m=65536,t=3,p=4$9VtmsmY5ljXW/5oiysPQjw$ZaZxEU6DNlELNAFkrWbMocLoPm4VEXDR+XSKc+Cwlu8',0,NULL,'NOT_STARTED',0,NULL,NULL,NULL,'2026-11-26 23:29:00','2026-11-26 23:29:00'),(6,'240210501003','Muh. Rifqi Hidayat','Teknik Komputer','TEKOM C',2024,4,'$argon2id$v=19$m=65536,t=3,p=4$ZOuiTBn84R1te+BAM+/+kQ$YDZ5h29Rd4CtRwY9C5rCZRonL10tnc+Qc2sr7487e5o',0,NULL,'NOT_STARTED',0,NULL,NULL,NULL,'2026-11-26 23:29:00','2026-11-26 23:32:11'),(7,'250209500001','Contoh Akun Prodi Lain (PTIK)','Pendidikan Teknik Informatika & Komputer','PTIK A',2025,4,'$argon2id$v=19$m=65536,t=3,p=4$HlY50RIk1XkqmTf2T/2T5Q$jXJtJF1Zi+WpsPX687xfSwvjpX83bHzp4yRP7F2dnr8',0,NULL,'NOT_STARTED',0,NULL,NULL,NULL,'2026-11-26 23:29:00','2026-11-26 23:29:00');
/*!40000 ALTER TABLE `students` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping routines for database 'db_sipinat_v2'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-27  0:47:03
-- MySQL dump 10.13  Distrib 8.4.13, for Linux (x86_64)
--
-- Host: localhost    Database: db_sipinat_v2
-- ------------------------------------------------------
-- Server version	8.4.13

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `student_sessions`
--

DROP TABLE IF EXISTS `student_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `student_sessions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `student_id` int NOT NULL,
  `token_hash` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expires_at` datetime NOT NULL,
  `revoked_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_hash` (`token_hash`),
  KEY `ix_student_sessions_student_id` (`student_id`),
  CONSTRAINT `student_sessions_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-27  0:47:03
