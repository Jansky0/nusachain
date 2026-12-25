import java.util.Properties
import org.gradle.api.GradleException

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

val keystoreProperties = Properties()
val keystorePropertiesFile = rootProject.file("key.properties")
if (keystorePropertiesFile.exists()) {
    keystorePropertiesFile.inputStream().use { keystoreProperties.load(it) }
}

val requiredSigningKeys = listOf("keyAlias", "keyPassword", "storeFile", "storePassword")
val missingOrBlankKeys = requiredSigningKeys.filter { key ->
    keystoreProperties.getProperty(key).isNullOrBlank()
}
val storeFilePath = keystoreProperties.getProperty("storeFile")?.trim()
val resolvedStoreFile = if (!storeFilePath.isNullOrBlank()) file(storeFilePath) else null
val hasValidReleaseSigning = keystorePropertiesFile.exists() &&
    missingOrBlankKeys.isEmpty() &&
    resolvedStoreFile != null &&
    resolvedStoreFile.exists()

android {
    namespace = "id.nusachain.nusachain_mobile"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        applicationId = "id.nusachain.nusachain_mobile"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        if (hasValidReleaseSigning) {
            create("release") {
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
                storeFile = resolvedStoreFile
                storePassword = keystoreProperties.getProperty("storePassword")
            }
        }
    }

    buildTypes {
        release {
            if (hasValidReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }
}

gradle.taskGraph.whenReady {
    val wantsReleaseBuild = allTasks.any { task ->
        task.path.startsWith(":app:") &&
            task.name.contains("Release", ignoreCase = false) &&
            (task.name.startsWith("assemble") ||
                task.name.startsWith("bundle") ||
                task.name.startsWith("package"))
    }

    if (wantsReleaseBuild && !hasValidReleaseSigning) {
        val reason = when {
            !keystorePropertiesFile.exists() ->
                "android/key.properties tidak ditemukan."
            missingOrBlankKeys.isNotEmpty() ->
                "Properti wajib belum lengkap di android/key.properties: ${missingOrBlankKeys.joinToString(", ")}."
            resolvedStoreFile == null || !resolvedStoreFile.exists() ->
                "File keystore yang dirujuk storeFile tidak ditemukan."
            else ->
                "Konfigurasi signing release tidak valid."
        }
        throw GradleException(
            "Build release diblokir: fallback signing debug telah dinonaktifkan. $reason " +
                "Sediakan keystore resmi dan android/key.properties lengkap (tanpa commit ke Git)."
        )
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
