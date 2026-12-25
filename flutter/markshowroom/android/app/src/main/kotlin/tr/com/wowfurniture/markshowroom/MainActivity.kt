package tr.com.wowfurniture.markshowroom

import android.Manifest
import android.content.pm.PackageManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import tr.com.wowfurniture.businessupdates.WowPortalLanguage
import tr.com.wowfurniture.businessupdates.BusinessChannel
import tr.com.wowfurniture.businessupdates.WowTeamLink

class MainActivity : FlutterActivity() {
    private var business: BusinessChannel? = null
    private var cameraResult: MethodChannel.Result? = null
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
        MethodChannel(engine.dartExecutor.binaryMessenger, "mark/scan").setMethodCallHandler { call, result ->
            when {
                call.method != "camera" -> result.notImplemented()
                checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED -> result.success(true)
                cameraResult != null -> result.success(false)
                else -> {
                    cameraResult = result
                    requestPermissions(arrayOf(Manifest.permission.CAMERA), 426)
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
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        business?.resume()
        WowTeamLink.offer(this) { business?.teamApproved() }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) business?.focused()
    }

    override fun onPause() {
        window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WowTeamLink.pause(this)
        business?.pause()
        super.onPause()
    }

    override fun cleanUpFlutterEngine(engine: FlutterEngine) {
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
            cameraResult?.success(grants.firstOrNull() == PackageManager.PERMISSION_GRANTED)
            cameraResult = null
        }
    }
}
