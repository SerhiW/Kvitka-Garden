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
    FrameLayout frame=new FrameLayout(this);
    frame.setBackgroundColor(0xfff8f6ef);
    web=new WebView(this);frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
    if(Build.VERSION.SDK_INT>=30)getWindow().setDecorFitsSystemWindows(false);
    frame.setOnApplyWindowInsetsListener((view,insets)->{
      android.graphics.Insets bars=Build.VERSION.SDK_INT>=30?insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime()):insets.getSystemWindowInsets();
      view.setPadding(bars.left,bars.top+Math.round(6*getResources().getDisplayMetrics().density),bars.right,bars.bottom);
      return Build.VERSION.SDK_INT>=30?WindowInsets.CONSUMED:insets.consumeSystemWindowInsets();
    });
    setContentView(frame);frame.requestApplyInsets();
    WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    s.setUserAgentString(s.getUserAgentString()+" KvitkaNative/2");s.setSupportMultipleWindows(false);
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
            boolean many=params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE;
            Intent pick=new Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*");
            if(many)pick.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX,6);
            try{startActivityForResult(pick,2);}catch(ActivityNotFoundException|IllegalArgumentException missing){
              Intent gallery=new Intent(Intent.ACTION_PICK,MediaStore.Images.Media.EXTERNAL_CONTENT_URI);
              gallery.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,many);startActivityForResult(gallery,2);
            }
          }
        }catch(Exception ex){discard();done(null);toast("Не вдалося відкрити камеру або галерею");}
        return true;
      }
    });
    web.loadUrl("https://"+HOST+"/app");
  }
  void attach(ArrayList<Uri> uris, boolean camera){
    boolean restored=result==null;
    done(null);
    if(uris.isEmpty()){toast("Не отримано фото");return;}
    if(restored) web.loadUrl("https://"+HOST+"/app#stock");
    new Thread(()->{
      ArrayList<String> photos=new ArrayList<>();
      for(Uri uri:uris){
        if(photos.size()>=6)break;
        try{
          android.graphics.Bitmap bitmap=android.graphics.ImageDecoder.decodeBitmap(android.graphics.ImageDecoder.createSource(getContentResolver(),uri),(decoder,info,source)->{
            int w=info.getSize().getWidth(),h=info.getSize().getHeight();
            double k=Math.min(1.0,1600.0/Math.max(w,h));
            decoder.setTargetSize(Math.max(1,(int)Math.round(w*k)),Math.max(1,(int)Math.round(h*k)));
            decoder.setAllocator(android.graphics.ImageDecoder.ALLOCATOR_SOFTWARE);
          });
          java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();
          try{if(!bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG,91,out))continue;}finally{bitmap.recycle();}
          photos.add(android.util.Base64.encodeToString(out.toByteArray(),android.util.Base64.NO_WRAP));
        }catch(Exception ignored){}
      }
      runOnUiThread(()->{if(photos.isEmpty())toast(camera?"Оригінал у Pictures/Kvitka. Виберіть його з галереї":"Не вдалося прочитати зображення");else deliver(photos,0,restored,0,uris.size());});
    }).start();
  }
  void deliver(ArrayList<String> photos,int i,boolean restored,int retry,int requested){
    if(isDestroyed()||isFinishing())return;
    if(i==photos.size()){toast("До букета додано фото: "+i+" із "+requested);return;}
    String url=web.getUrl();
    if(url==null||!local(Uri.parse(url))){toast("Поверніться до форми й виберіть фото з галереї");return;}
    String target=restored?"document.querySelector('[data-new-camera]')?.closest('[data-kv-count]')":"document.querySelector('[data-kv-target]')";
    String script="(()=>{if(location.origin!=='https://"+HOST+"')return -1;const box="+target+";if(!box||!box.getClientRects().length)return -1;const count=Number(box.dataset.kvCount);if(count>=6)return -2;const input=box.querySelector('input[type=file][multiple]');if(!input)return -1;const raw=atob('"+photos.get(i)+"'),a=new Uint8Array(raw.length);for(let n=0;n<a.length;n++)a[n]=raw.charCodeAt(n);const dt=new DataTransfer();dt.items.add(new File([a],'Kvitka-'+Date.now()+'.jpg',{type:'image/jpeg'}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));box.scrollIntoView({block:'start'});return count})()";
    web.evaluateJavascript(script,value->{
      if("-1".equals(value)&&retry<24){web.postDelayed(()->deliver(photos,i,restored,retry+1,requested),300);return;}
      if("-2".equals(value)){toast("У букеті вже 6 фото");return;}
      if(value==null||!value.matches("[0-5]")){toast("Не вдалося додати фото. Виберіть його з галереї");return;}
      web.postDelayed(()->web.evaluateJavascript("(()=>{const b="+target+";return !!b&&Number(b.dataset.kvCount)>"+value+"})()",ok->{
        if("true".equals(ok))deliver(photos,i+1,restored,0,requested);else toast("Перевірте фото у формі. Якщо його немає, виберіть із галереї");
      }),350);
    });
  }
  void discard(){if(pending!=null){try{getContentResolver().delete(pending,null,null);}catch(Exception ignored){}pending=null;}}
  @Override protected void onSaveInstanceState(Bundle b){if(pending!=null)b.putString("capture",pending.toString());super.onSaveInstanceState(b);}
  @Override protected void onActivityResult(int code,int status,Intent data){
    super.onActivityResult(code,status,data);
    if(code==1&&pending!=null){
      if(status!=RESULT_OK){discard();done(null);return;}
      finishPhoto(data,0);
    }else if(code==2&&status==RESULT_OK&&data!=null){
      ArrayList<Uri> selected=new ArrayList<>();ClipData clip=data.getClipData();
      if(clip!=null){for(int i=0;i<clip.getItemCount();i++)selected.add(clip.getItemAt(i).getUri());}else selected.add(data.getData());
      selected.removeIf(u->u==null||!"content".equals(u.getScheme()));attach(selected,false);
    }else done(null);
  }
  void finishPhoto(Intent data,int attempt){
      try{
        try(java.io.InputStream stream=getContentResolver().openInputStream(pending)){if(stream==null||stream.read()<0)throw new java.io.IOException();}
        ContentValues v=new ContentValues();v.put(MediaStore.Images.Media.IS_PENDING,0);
        if(getContentResolver().update(pending,v,null,null)!=1)throw new java.io.IOException();
        Uri photo=pending;pending=null;toast("Оригінал збережено в Pictures/Kvitka");attach(new ArrayList<>(Collections.singletonList(photo)),true);
      }catch(Exception e){
        if(attempt<5){web.postDelayed(()->finishPhoto(data,attempt+1),250);return;}
        Uri alt=data==null?null:data.getData();
        if(alt!=null&&!alt.equals(pending)&&"content".equals(alt.getScheme())){toast("Камера повернула інший файл. Перевірте оригінал у галереї");pending=null;attach(new ArrayList<>(Collections.singletonList(alt)),true);return;}
        toast("Камера не підтвердила запис у Pictures/Kvitka. Зробіть фото ще раз");pending=null;done(null);
      }
  }
  @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
}
