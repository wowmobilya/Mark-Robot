package tr.com.wowfurniture.markaccounting

import android.Manifest
import android.content.pm.PackageManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import tr.com.wowfurniture.businessupdates.BusinessChannel

class MainActivity : FlutterActivity() {
    private var business: BusinessChannel? = null
    private var cameraResult: MethodChannel.Result? = null
    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        business = BusinessChannel(this, engine.dartExecutor.binaryMessenger)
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

    override fun onResume() {
        super.onResume()
        business?.resume()
    }

    override fun onPause() {
        business?.pause()
        super.onPause()
    }

    override fun cleanUpFlutterEngine(engine: FlutterEngine) {
        business?.close()
        business = null
        super.cleanUpFlutterEngine(engine)
    }

    override fun onRequestPermissionsResult(code: Int, names: Array<out String>, grants: IntArray) {
        super.onRequestPermissionsResult(code, names, grants)
        if (code == 426) {
            cameraResult?.success(grants.firstOrNull() == PackageManager.PERMISSION_GRANTED)
            cameraResult = null
        }
    }
}