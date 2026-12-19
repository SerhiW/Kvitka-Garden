package ua.lviv.kvitka.staff;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.*;

public class MainActivity extends Activity {
  WebView web;
  Uri pending;
  ValueCallback<Uri[]> result;
  static final String HOST="orders.kvitka.lviv.ua";
  boolean local(Uri u){return u!=null&&"https".equals(u.getScheme())&&HOST.equals(u.getAuthority());}
  void done(Uri[] data){ValueCallback<Uri[]> cb=result;result=null;if(cb!=null)cb.onReceiveValue(data);}
  void toast(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
  @Override public void onCreate(Bundle saved){
    super.onCreate(saved);
    if(saved!=null&&saved.getString("capture")!=null)pending=Uri.parse(saved.getString("capture"));
    web=new WebView(this);setContentView(web);
    web.setOnApplyWindowInsetsListener((view,insets)->{view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());return insets;});
    WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    s.setUserAgentString(s.getUserAgentString()+" KvitkaNative/1");s.setSupportMultipleWindows(false);
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
        if(!request.isForMainFrame())return false;
        Uri u=request.getUrl();if(local(u))return false;
        if("https".equals(u.getScheme())||"tel".equals(u.getScheme()))try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){toast("Не вдалося відкрити посилання");}
        return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient(){
      @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
        if(!local(Uri.parse(view.getUrl()))||result!=null){cb.onReceiveValue(null);return true;}
        result=cb;
        try{
          if(params.isCaptureEnabled()){
            ContentValues v=new ContentValues();v.put(MediaStore.Images.Media.DISPLAY_NAME,"Kvitka-"+System.currentTimeMillis()+".jpg");
            v.put(MediaStore.Images.Media.MIME_TYPE,"image/jpeg");v.put(MediaStore.Images.Media.RELATIVE_PATH,"Pictures/Kvitka");v.put(MediaStore.Images.Media.IS_PENDING,1);
            pending=getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,v);
            if(pending==null)throw new IllegalStateException();
            Intent camera=new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT,pending);
            camera.setClipData(ClipData.newRawUri("Kvitka",pending));camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(camera,1);
          }else{
            Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
            pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
            startActivityForResult(pick,2);
          }
        }catch(Exception ex){discard();done(null);toast("Не вдалося відкрити камеру або галерею");}
        return true;
      }
    });
    web.loadUrl("https://"+HOST+"/app");
  }
  void discard(){if(pending!=null){try{getContentResolver().delete(pending,null,null);}catch(Exception ignored){}pending=null;}}
  @Override protected void onSaveInstanceState(Bundle b){if(pending!=null)b.putString("capture",pending.toString());super.onSaveInstanceState(b);}
  @Override protected void onActivityResult(int code,int status,Intent data){
    super.onActivityResult(code,status,data);
    if(code==1&&pending!=null){
      if(status!=RESULT_OK){discard();done(null);return;}
      try{
        try(java.io.InputStream stream=getContentResolver().openInputStream(pending)){if(stream==null||stream.read()<0)throw new java.io.IOException();}
        ContentValues v=new ContentValues();v.put(MediaStore.Images.Media.IS_PENDING,0);
        if(getContentResolver().update(pending,v,null,null)!=1)throw new java.io.IOException();
        Uri photo=pending;pending=null;toast("Оригінал збережено в Pictures/Kvitka");done(new Uri[]{photo});
      }catch(Exception e){toast("Не вдалося підтвердити збереження фото");pending=null;done(null);}
    }else if(code==2&&status==RESULT_OK&&data!=null){
      ArrayList<Uri> selected=new ArrayList<>();ClipData clip=data.getClipData();
      if(clip!=null){for(int i=0;i<clip.getItemCount();i++)selected.add(clip.getItemAt(i).getUri());}else selected.add(data.getData());
      selected.removeIf(u->u==null||!"content".equals(u.getScheme()));done(selected.toArray(new Uri[0]));
    }else done(null);
  }
  @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
}
