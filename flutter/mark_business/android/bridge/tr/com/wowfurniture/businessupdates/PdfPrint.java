package tr.com.wowfurniture.businessupdates;

import android.app.Activity;
import android.content.Context;
import android.graphics.pdf.PdfRenderer;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** The system previews and prints the original PDF, without a WebView reflow or a public file. */
final class PdfPrint extends PrintDocumentAdapter {
    private final PrintDocumentInfo info;
    private final PrintAttributes defaults;
    private final Runnable finished;
    private byte[] content;

    private PdfPrint(String name, byte[] bytes, int pages, boolean landscape, Runnable finished) {
        this.content = bytes;
        this.finished = finished;
        info = new PrintDocumentInfo.Builder(name)
                .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                .setPageCount(pages).build();
        PrintAttributes.MediaSize paper = PrintAttributes.MediaSize.ISO_A4;
        defaults = new PrintAttributes.Builder()
                .setMediaSize(landscape ? paper.asLandscape() : paper).build();
    }

    // Worker only. PdfRenderer requires a seekable descriptor. Unlink the
    // scratch file before writing anything, including on process termination.
    static PdfPrint prepare(File cache, String name, byte[] bytes, Runnable finished) throws IOException {
        File temp = File.createTempFile("wow-print-", ".tmp", cache);
        try (ParcelFileDescriptor input = ParcelFileDescriptor.open(temp, ParcelFileDescriptor.MODE_READ_ONLY)) {
            try (FileOutputStream out = new FileOutputStream(temp)) {
                if (!temp.delete()) throw new IOException();
                out.write(bytes);
            }
            try (PdfRenderer pdf = new PdfRenderer(input)) {
                if (pdf.getPageCount() < 1) throw new IOException();
                try (PdfRenderer.Page first = pdf.openPage(0)) {
                    return new PdfPrint(name, bytes, pdf.getPageCount(),
                            first.getWidth() > first.getHeight(), finished);
                }
            }
        } finally {
            if (temp.exists()) temp.delete();
        }
    }

    boolean open(Activity activity) {
        try {
            PrintManager manager = (PrintManager) activity.getSystemService(Context.PRINT_SERVICE);
            return manager != null && manager.print(info.getName(), this, defaults) != null;
        } catch (RuntimeException unavailable) {
            return false;
        }
    }

    @Override public void onLayout(PrintAttributes oldAttrs, PrintAttributes newAttrs,
            CancellationSignal signal, LayoutResultCallback callback, Bundle extras) {
        if (signal.isCanceled() || content == null) callback.onLayoutCancelled();
        else callback.onLayoutFinished(info, false);
    }

    @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor destination,
            CancellationSignal signal, WriteResultCallback callback) {
        byte[] bytes = content;
        new Thread(() -> {
            boolean failed = false;
            try (OutputStream out = new ParcelFileDescriptor.AutoCloseOutputStream(destination)) {
                signal.setOnCancelListener(() -> {
                    try { out.close(); } catch (IOException ignored) { }
                });
                if (bytes != null) {
                    for (int pos = 0; pos < bytes.length && !signal.isCanceled(); pos += 65536) {
                        out.write(bytes, pos, Math.min(65536, bytes.length - pos));
                    }
                }
            } catch (IOException | RuntimeException error) {
                failed = true;
            } finally {
                signal.setOnCancelListener(null);
            }
            if (signal.isCanceled() || bytes == null) callback.onWriteCancelled();
            else if (failed) callback.onWriteFailed(null);
            // As with Android's file adapter, declare the actual pages supplied.
            // The spooler applies the user's page selection from the original PDF.
            else callback.onWriteFinished(new PageRange[]{PageRange.ALL_PAGES});
        }, "WOW-PDF-print").start();
    }

    @Override public void onFinish() {
        content = null;
        finished.run();
    }
}
