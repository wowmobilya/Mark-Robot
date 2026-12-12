package tr.com.wowfurniture.markaccounting

import android.Manifest
import android.content.pm.PackageManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private var cameraResult: MethodChannel.Result? = null
    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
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

    override fun onRequestPermissionsResult(code: Int, names: Array<out String>, grants: IntArray) {
        super.onRequestPermissionsResult(code, names, grants)
        if (code == 426) {
            cameraResult?.success(grants.firstOrNull() == PackageManager.PERMISSION_GRANTED)
            cameraResult = null
        }
    }
}