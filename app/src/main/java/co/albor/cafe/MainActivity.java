package co.albor.cafe;
import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.JavascriptInterface;
import android.database.sqlite.SQLiteOpenHelper;
import android.database.sqlite.SQLiteDatabase;
import android.database.Cursor;
import android.content.ContentValues;
import android.content.Context;

public class MainActivity extends Activity {
 private Store store;
 private WebView web;
 @Override public void onCreate(Bundle b) {
  super.onCreate(b);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  immersive(); store=new Store(this); web=new WebView(this);
  web.getSettings().setJavaScriptEnabled(true);
  web.getSettings().setDomStorageEnabled(true);
  web.getSettings().setAllowFileAccess(false);
  web.getSettings().setAllowContentAccess(false);
  web.getSettings().setAllowFileAccessFromFileURLs(false);
  web.getSettings().setAllowUniversalAccessFromFileURLs(false);
  web.setWebChromeClient(new WebChromeClient());
  web.addJavascriptInterface(new Bridge(), "AlborStore");
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r){ return true; }
   @Override public boolean shouldOverrideUrlLoading(WebView v,String url){return true;}
  });
  setContentView(web); web.loadUrl("file:///android_asset/index.html");
 }
 private void immersive(){getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE);}
 @Override public void onWindowFocusChanged(boolean focused){super.onWindowFocusChanged(focused);if(focused)immersive();}
 @Override protected void onDestroy(){if(web!=null){web.removeJavascriptInterface("AlborStore");web.destroy();}if(store!=null)store.close();super.onDestroy();}
 private class Bridge {
  @JavascriptInterface public synchronized String load(){try(Cursor c=store.getReadableDatabase().rawQuery("SELECT value FROM state WHERE id=1",null)){return c.moveToFirst()?c.getString(0):"";}}
  @JavascriptInterface public synchronized boolean save(String value){try{ContentValues cv=new ContentValues();cv.put("id",1);cv.put("value",value);return store.getWritableDatabase().insertWithOnConflict("state",null,cv,SQLiteDatabase.CONFLICT_REPLACE)!=-1;}catch(Exception e){return false;}}
 }
 private static class Store extends SQLiteOpenHelper {
  Store(Context c){super(c,"albor.db",null,1);}
  @Override public void onCreate(SQLiteDatabase db){db.execSQL("CREATE TABLE state (id INTEGER PRIMARY KEY, value TEXT NOT NULL)");}
  @Override public void onUpgrade(SQLiteDatabase db,int oldV,int newV){}
 }
}
