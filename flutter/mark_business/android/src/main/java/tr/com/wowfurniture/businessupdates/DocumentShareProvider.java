package tr.com.wowfurniture.businessupdates;

import android.net.Uri;
import android.os.ParcelFileDescriptor;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileNotFoundException;

/** Separate from the updater. No writable or long-lived stream to other apps. */
public final class DocumentShareProvider extends FileProvider {
    static boolean expired(File file) {
        long age = System.currentTimeMillis() - file.lastModified();
        return age < 0 || age >= 60 * 60 * 1000L;
    }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException();
        java.util.List<String> parts = uri.getPathSegments();
        if (getContext() == null || parts.size() != 3 || !"outgoing".equals(parts.get(0))
                || !parts.get(1).matches("[a-f0-9-]{36}") || parts.get(2).contains("/")
                || !parts.get(2).matches(".+\\.(pdf|xlsx)")) throw new FileNotFoundException();
        File file = new File(new File(getContext().getCacheDir(),"wow-share/"+parts.get(1)),parts.get(2));
        if (!file.isFile() || expired(file)) throw new FileNotFoundException();
        return super.openFile(uri,mode);
    }
}
