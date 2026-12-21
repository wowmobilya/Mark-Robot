package tr.com.wowfurniture.markaccounting

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.MediaStore
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import tr.com.wowfurniture.businessupdates.WowPortalLanguage
import tr.com.wowfurniture.businessupdates.BusinessChannel
import tr.com.wowfurniture.businessupdates.WowTeamLink

class MainActivity : FlutterActivity() {
    private var business: BusinessChannel? = null
    private var cameraResult: MethodChannel.Result? = null
    private var scanChannel: MethodChannel? = null
    private var locationResult: MethodChannel.Result? = null
    private var locationChannel: MethodChannel? = null

    private val portal = WowPortalLanguage()
    override fun onCreate(savedInstanceState: android.os.Bundle?) {
        if (savedInstanceState == null) portal.accept(packageName, intent)
        WowTeamLink.accept(this, intent) { business?.teamApproved() }
        super.onCreate(savedInstanceState)
    }

    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        business = BusinessChannel(this, engine, portal)
        locationChannel = MethodChannel(engine.dartExecutor.binaryMessenger, "mark/location").apply {
            setMethodCallHandler { call, result ->
                val permission = Manifest.permission.ACCESS_COARSE_LOCATION
                when {
                    call.method != "foreground" -> result.notImplemented()
                    !hasWindowFocus() || isFinishing || isDestroyed ||
                        locationResult != null || cameraResult != null -> result.success(false)
                    checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED -> result.success(true)
                    else -> {
                        locationResult = result
                        try {
                            requestPermissions(arrayOf(permission), 427)
                        } catch (_: SecurityException) {
                            locationResult = null
                            result.success(false)
                        }
                    }
                }
            }
        }
        scanChannel = MethodChannel(engine.dartExecutor.binaryMessenger, "mark/scan")
        scanChannel?.setMethodCallHandler { call, result ->
            val employeePhoto = call.method == "employeeCamera" && call.arguments == null
            when {
                !employeePhoto && call.method != "camera" -> result.notImplemented()
                cameraResult != null || locationResult != null -> result.success(false)
                // WebView won't deliver a chooser result when IMAGE_CAPTURE has no handler.
                employeePhoto && (!hasWindowFocus() || isFinishing || isDestroyed ||
                    !packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY) ||
                    Intent(MediaStore.ACTION_IMAGE_CAPTURE).resolveActivity(packageManager) == null) -> result.success(false)
                checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED -> result.success(true)
                else -> {
                    cameraResult = result
                    try {
                        requestPermissions(arrayOf(Manifest.permission.CAMERA), 426)
                    } catch (_: RuntimeException) {
                        cameraResult = null
                        result.success(false)
                    }
                }
            }
        }
    }

    override fun onNewIntent(intent: android.content.Intent) {
        portal.accept(packageName, intent)
        WowTeamLink.accept(this, intent) { business?.teamApproved() }
        super.onNewIntent(intent)
        if (intent.getBooleanExtra("wow.business.history", false)) setIntent(intent)
    }

    override fun onUserInteraction() {
        super.onUserInteraction()
        business?.onInteraction()
    }

    override fun onResume() {
        super.onResume()
        business?.resume()
        WowTeamLink.offer(this) { business?.teamApproved() }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) business?.focused()
    }

    override fun onPause() {
        WowTeamLink.pause(this)
        business?.pause()
        super.onPause()
    }

    override fun cleanUpFlutterEngine(engine: FlutterEngine) {
        scanChannel?.setMethodCallHandler(null)
        scanChannel = null
        cameraResult?.success(false)
        cameraResult = null
        locationChannel?.setMethodCallHandler(null)
        locationChannel = null
        locationResult?.success(false)
        locationResult = null
        business?.close()
        business = null
        super.cleanUpFlutterEngine(engine)
    }

    override fun onRequestPermissionsResult(code: Int, names: Array<out String>, grants: IntArray) {
        super.onRequestPermissionsResult(code, names, grants)
        business?.onPermissionResult(code)
        if (code == 427) {
            val pending = locationResult
            locationResult = null
            pending?.success(
                names.singleOrNull() == Manifest.permission.ACCESS_COARSE_LOCATION &&
                    grants.singleOrNull() == PackageManager.PERMISSION_GRANTED
            )
        }
        if (code == 426) {
            val pending = cameraResult
            cameraResult = null
            pending?.success(
                names.singleOrNull() == Manifest.permission.CAMERA &&
                    grants.singleOrNull() == PackageManager.PERMISSION_GRANTED &&
                    checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
            )
        }
    }
}
