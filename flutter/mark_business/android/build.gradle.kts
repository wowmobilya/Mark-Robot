plugins {
    id("com.android.library")
}

android {
    namespace = "tr.com.wowfurniture.businessupdates"
    compileSdk = 36
    defaultConfig { minSdk = 24 }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.core:core:1.17.0")
    implementation("androidx.webkit:webkit:1.14.0")
}

// A single indexed asset keeps the signed Flutter bootstrap independent of the
// network. Regenerate on every Android build, including runs from the IDE.
val wowAssets = layout.buildDirectory.dir("generated/wowStartup")
val assembleWowStartup = tasks.register<Exec>("assembleWowStartup") {
    val script = project.file("../../../scripts/build-business-startup.mjs")
    commandLine("node", script.absolutePath, wowAssets.get().asFile.absolutePath)
    if (rootProject.projectDir.parentFile.name == "markaccounting") args("accounting")
    outputs.dir(wowAssets)
    outputs.upToDateWhen { false }
}
androidComponents.onVariants { variant ->
    variant.sources.assets?.addStaticSourceDirectory(wowAssets.get().asFile.absolutePath)
}
tasks.named("preBuild") { dependsOn(assembleWowStartup) }
