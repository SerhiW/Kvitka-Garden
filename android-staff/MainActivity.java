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
  static final String AUTH="ua.lviv.kvitka.florist3.camera";
  static java.io.File file(Context context,Uri uri){
    String name=uri.getLastPathSegment();
    if(!AUTH.equals(uri.getAuthority())||name==null||!name.matches("Kvitka-[a-f0-9-]{36}[.]jpg"))throw new IllegalArgumentException();
    return new java.io.File(context.getFilesDir(),name);
  }
  public static class Photos extends ContentProvider {
    public boolean onCreate(){return true;}
    public String getType(Uri uri){return "image/jpeg";}
    public ParcelFileDescriptor openFile(Uri uri,String mode)throws java.io.FileNotFoundException{
      java.io.File f=file(getContext(),uri);
      if(!f.exists())throw new java.io.FileNotFoundException();
      return ParcelFileDescriptor.open(f,ParcelFileDescriptor.parseMode(mode));
    }
    public android.database.Cursor query(Uri uri,String[] projection,String selection,String[] args,String sort){
      java.io.File f=file(getContext(),uri);
      String[] columns=projection==null?new String[]{"_display_name","_size"}:projection;
      android.database.MatrixCursor cursor=new android.database.MatrixCursor(columns);
      android.database.MatrixCursor.RowBuilder row=cursor.newRow();
      for(String column:columns){if("_display_name".equals(column))row.add(f.getName());else if("_size".equals(column))row.add(f.length());else row.add(null);}
      return cursor;
    }
    public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
    public int delete(Uri u,String s,String[] a){return 0;}
    public int update(Uri u,ContentValues v,String s,String[] a){return 0;}
  }
  WebView web;
  Uri pending;
  ValueCallback<Uri[]> result;
  static final String HOST="orders.kvitka.lviv.ua";
  boolean local(Uri u){return u!=null&&"https".equals(u.getScheme())&&HOST.equals(u.getAuthority());}
  void done(Uri[] data){ValueCallback<Uri[]> cb=result;result=null;if(cb!=null)cb.onReceiveValue(data);}
  void toast(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
  @Override public void onCreate(Bundle saved){
    super.onCreate(saved);
    SharedPreferences cache=getSharedPreferences("photos",0);
    for(String name:cache.getAll().keySet())if(name.matches("Kvitka-[a-f0-9-]{36}[.]jpg")){
      java.io.File f=new java.io.File(getFilesDir(),name);
      if(!f.exists()||(System.currentTimeMillis()-f.lastModified()>86400000L&&f.delete()))cache.edit().remove(name).apply();
    }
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
    s.setUserAgentString(s.getUserAgentString()+" KvitkaNative/3");s.setSupportMultipleWindows(false);
    web.setWebViewClient(new WebViewClient(){
      @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
        Uri u=req.getUrl();if(local(u)&&u.getPath()!=null&&u.getPath().startsWith("/app/_camera/")&&!req.isForMainFrame()){
          Uri selected=transfers.get(u.getLastPathSegment());
          if(selected!=null)try{return new WebResourceResponse("image/jpeg",null,200,"OK",Collections.singletonMap("Cache-Control","no-store"),new java.io.FileInputStream(file(MainActivity.this,selected)));}catch(Exception ignored){}
          return new WebResourceResponse("image/jpeg",null,null);
        }return null;
      }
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
            pending=nextPhoto();if(!file(MainActivity.this,pending).createNewFile())throw new java.io.IOException();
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
  Uri preview(Uri uri)throws Exception{
    android.graphics.Bitmap image=android.graphics.ImageDecoder.decodeBitmap(android.graphics.ImageDecoder.createSource(getContentResolver(),uri),(decoder,info,source)->{
      int w=info.getSize().getWidth(),h=info.getSize().getHeight();double k=Math.min(1.0,1600.0/Math.max(w,h));
      decoder.setTargetSize(Math.max(1,(int)Math.round(w*k)),Math.max(1,(int)Math.round(h*k)));decoder.setAllocator(android.graphics.ImageDecoder.ALLOCATOR_SOFTWARE);
    });
    Uri dest=nextPhoto();java.io.File f=file(this,dest);
    try{
      for(int quality:new int[]{86,78,68,56,45}){
        try(java.io.FileOutputStream out=new java.io.FileOutputStream(f)){if(!image.compress(android.graphics.Bitmap.CompressFormat.JPEG,quality,out))throw new java.io.IOException();}
        if(f.length()<640000)break;
      }
    }finally{image.recycle();}
    getSharedPreferences("photos",0).edit().putBoolean(f.getName(),true).apply();return dest;
  }
  Uri nextPhoto(){return Uri.parse("content://"+AUTH+"/Kvitka-"+UUID.randomUUID()+".jpg");}
  final Map<String,Uri> transfers=new java.util.concurrent.ConcurrentHashMap<>();
  void attach(ArrayList<Uri> uris,boolean camera){
    boolean restored=result==null;
    if(restored)web.loadUrl("https://"+HOST+"/app#stock");
    new Thread(()->{
      ArrayList<Uri> copies=new ArrayList<>();
      for(Uri uri:uris){if(copies.size()==6)break;try{copies.add(preview(uri));}catch(Exception ignored){}}
      runOnUiThread(()->{
        if(copies.isEmpty()){done(null);toast("Не вдалося стиснути фото. Перевірте галерею");return;}
        String key=UUID.randomUUID().toString();
        for(int i=0;i<copies.size();i++)transfers.put(key+"-"+i,copies.get(i));
        if(!restored)done(copies.toArray(new Uri[0]));
        web.postDelayed(()->checkImport(key,copies.size(),restored,0),900);
        web.postDelayed(()->{for(int i=0;i<copies.size();i++)transfers.remove(key+"-"+i);},90000);
      });
    }).start();
  }
  void checkImport(String key,int total,boolean restored,int retry){
    if(isDestroyed()||isFinishing())return;
    String target=restored?"document.querySelector('[data-new-camera]')?.closest('[data-kv-count]')":"document.querySelector('[data-kv-target]')";
    String script="(()=>{if(location.origin!=='https://"+HOST+"')return -1;const b="+target+";if(!b||!b.getClientRects().length)return -1;const count=Number(b.dataset.kvCount);if(count>Number(b.dataset.kvStart||0))return 1;if(count>=6)return 2;if(!b.dataset.kvRetry){b.dataset.kvRetry='1';b.dispatchEvent(new CustomEvent('kv-recover',{detail:{key:'"+key+"',total:"+total+"}}))}return 0})()";
    web.evaluateJavascript(script,s->{
      if("1".equals(s)){toast("Стиснене фото додано до картки");return;}
      if("2".equals(s)){toast("У картці вже 6 фото");return;}
      if(retry<20)web.postDelayed(()->checkImport(key,total,restored,retry+1),450);
      else toast("Фото не прикріплено. Виберіть його з альбому Kvitka");
    });
  }
  void discard(){if(pending!=null){try{file(this,pending).delete();}catch(Exception ignored){}pending=null;}}
  @Override protected void onSaveInstanceState(Bundle b){if(pending!=null)b.putString("capture",pending.toString());super.onSaveInstanceState(b);}
  @Override protected void onActivityResult(int code,int status,Intent data){
    super.onActivityResult(code,status,data);
    if(code==1&&pending!=null){
      if(status!=RESULT_OK){discard();done(null);toast("Камера скасувала знімок");return;}
      finishPhoto(data,0);
    }else if(code==2&&status==RESULT_OK&&data!=null){
      ArrayList<Uri> selected=new ArrayList<>();ClipData clip=data.getClipData();
      if(clip!=null){for(int i=0;i<clip.getItemCount();i++)selected.add(clip.getItemAt(i).getUri());}else selected.add(data.getData());
      selected.removeIf(u->u==null||!"content".equals(u.getScheme()));attach(selected,false);
    }else done(null);
  }
  boolean validImage(java.io.File f){
    android.graphics.BitmapFactory.Options opts=new android.graphics.BitmapFactory.Options();opts.inJustDecodeBounds=true;
    android.graphics.BitmapFactory.decodeFile(f.getAbsolutePath(),opts);return opts.outWidth>0&&opts.outHeight>0;
  }
  void finishPhoto(Intent data,int attempt){
    final Uri source=pending;
    final java.io.File original=file(this,source);
    if(!validImage(original)&&attempt<6){web.postDelayed(()->finishPhoto(data,attempt+1),300);return;}
    pending=null;
    new Thread(()->{
      if(!validImage(original)){
        Uri alt=data==null?null:data.getData();
        if(alt!=null&&!alt.equals(source)&&"content".equals(alt.getScheme())){
          try(java.io.InputStream in=getContentResolver().openInputStream(alt);java.io.OutputStream out=new java.io.FileOutputStream(original)){copyBytes(in,out);}catch(Exception ignored){}
        }
      }
      if(!validImage(original)){runOnUiThread(()->{done(null);toast("Камера не повернула повне фото. Виберіть фото з галереї");});return;}
      boolean saved=publish(original);
      runOnUiThread(()->{
        toast(saved?"Оригінал у DCIM/Kvitka. Готуємо копію…":"Оригінал у застосунку. Перевірте місце в галереї");
        attach(new ArrayList<>(Collections.singletonList(source)),true);
      });
    }).start();
  }
  static void copyBytes(java.io.InputStream in,java.io.OutputStream out)throws java.io.IOException{
    byte[] buffer=new byte[65536];int n;while((n=in.read(buffer))!=-1)out.write(buffer,0,n);
  }
  boolean publish(java.io.File original){
    Uri target=null;ContentResolver resolver=getContentResolver();
    try{
      ContentValues meta=new ContentValues();meta.put(MediaStore.Images.Media.DISPLAY_NAME,original.getName());
      meta.put(MediaStore.Images.Media.MIME_TYPE,"image/jpeg");meta.put(MediaStore.Images.Media.RELATIVE_PATH,"DCIM/Kvitka");meta.put(MediaStore.Images.Media.IS_PENDING,1);
      target=resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,meta);if(target==null)return false;
      try(java.io.InputStream in=new java.io.FileInputStream(original);java.io.OutputStream out=resolver.openOutputStream(target,"w")){copyBytes(in,out);}
      try(ParcelFileDescriptor fd=resolver.openFileDescriptor(target,"r")){if(fd==null||fd.getStatSize()!=original.length())throw new java.io.IOException();}
      meta.clear();meta.put(MediaStore.Images.Media.IS_PENDING,0);
      if(resolver.update(target,meta,null,null)!=1)throw new java.io.IOException();
      getSharedPreferences("photos",0).edit().putBoolean(original.getName(),true).apply();
      return true;
    }catch(Exception ex){if(target!=null)try{resolver.delete(target,null,null);}catch(Exception ignored){}return false;}
  }
  @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
}
