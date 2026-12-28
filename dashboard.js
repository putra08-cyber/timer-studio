(()=>{
const $=id=>document.getElementById(id);
let uid,rooms=[],activities=[],toastT,dbReady=false,channel,activityChannel;
const sb=window.supabase.createClient("https://icuusxgmzboneqlpiopv.supabase.co","sb_publishable_73AJ7MGX0Vdeq5hxn8zApw_hNJF0Fgq");
const toast=s=>{const t=$("toast");t.textContent=s;t.classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("show"),2600)};
const fmt=n=>{n=Math.max(0,Math.ceil(n));return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")};
const left=r=>r.status==="running"?Math.max(0,Math.ceil((new Date(r.endsAt).getTime()-Date.now())/1000)):Math.max(0,r.remaining);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const status=r=>r.status==="running"?"Sedang berjalan":r.status==="paused"?"Dijeda":r.status==="finished"||left(r)===0?"Waktu habis":"Siap digunakan";
const key=()=>"timerstudio.rooms."+uid;
const accessKey=id=>"timerstudio.access."+uid+"."+id;
const makeToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
async function stableTokens(roomId){
let tokens;try{tokens=JSON.parse(localStorage.getItem(accessKey(roomId))||"null")}catch{}
if(tokens?.displayToken&&tokens?.remoteToken){
  // Verify cached tokens against the database before reusing them. A stale local
  // cache must not repeatedly produce a "Token Display tidak valid" link.
  const [displayCheck,remoteCheck]=await Promise.all([
    sb.rpc("get_timer_room_display",{p_token:tokens.displayToken}),
    sb.rpc("get_timer_room_remote",{p_token:tokens.remoteToken})
  ]);
  if(!displayCheck.error&&!remoteCheck.error&&
     displayCheck.data?.some(row=>row.id===roomId)&&
     remoteCheck.data?.some(row=>row.id===roomId))return tokens;
  console.warn("Cached room access tokens are stale or invalid; rotating tokens.",{
    displayError:displayCheck.error?.message,remoteError:remoteCheck.error?.message
  });
}
tokens={displayToken:makeToken(),remoteToken:makeToken()};
const {error}=await sb.rpc("set_timer_room_access_tokens",{p_room_id:roomId,p_display_token:tokens.displayToken,p_remote_token:tokens.remoteToken});
if(error)throw error;
localStorage.setItem(accessKey(roomId),JSON.stringify(tokens));
return tokens;
}
const toRow=r=>({id:r.id,owner_id:uid,name:r.name,duration_seconds:r.duration*60,remaining_seconds:left(r),status:r.status,ends_at:r.endsAt,color:r.color,activity_id:r.activityId||null,updated_at:new Date().toISOString()});
const fromRow=r=>({id:r.id,name:r.name,duration:Math.round(r.duration_seconds/60),remaining:r.remaining_seconds,status:r.status,endsAt:r.ends_at,color:r.color||"mint-bg",activityId:r.activity_id||null});
const cache=()=>{try{localStorage.setItem(key(),JSON.stringify(rooms))}catch(e){}};
async function persist(r){cache();if(!dbReady)return;const {error}=await sb.from("timer_rooms").upsert(toRow(r));if(error){console.error("Supabase room save:",error);toast("Perubahan tersimpan lokal, tetapi sinkronisasi gagal: "+error.message)}}
async function removeRemote(id){if(!dbReady)return;const {error}=await sb.from("timer_rooms").delete().eq("id",id).eq("owner_id",uid);if(error){console.error(error);toast("Ruang dihapus lokal, sinkronisasi server gagal.")}}
function renderActivities(){const sel=$("activityFilter"),roomSel=$("roomActivity"),old=sel.value;sel.innerHTML='<option value="">Semua aktivitas</option><option value="__none">Tanpa aktivitas</option>'+activities.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join("");if(activities.some(a=>a.id===old)||old==="__none")sel.value=old;roomSel.innerHTML='<option value="">Tanpa aktivitas</option>'+activities.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join("");$("activityList").innerHTML=activities.map(a=>'<button class="activity-chip" data-activity="'+esc(a.id)+'"><strong>'+esc(a.name)+'</strong><span>'+rooms.filter(r=>r.activityId===a.id).length+' ruang timer</span></button>').join("");}
function render(){renderActivities();
 $("roomGrid").innerHTML=rooms.map(r=>'<article class="room-card" data-id="'+esc(r.id)+'" data-name="'+esc(r.name)+'"><div class="room-top"><span class="room-icon '+esc(r.color)+'">◷</span><div class="room-menu"><button class="edit-room" data-act="edit" aria-label="Edit ruang">✎</button><button class="edit-room operator-shortcut" data-act="operators" aria-label="Manajemen operator" title="Manajemen operator">♙</button><button class="dots" data-act="delete" aria-label="Hapus ruang">···</button></div></div><div class="room-name">'+esc(r.name)+'</div><p class="room-desc">Timer untuk sesi Anda.</p><div class="room-time"><strong class="clock">'+fmt(left(r))+'</strong><span>'+r.duration+' menit</span></div><div class="timer-adjust"><span>Sesuaikan waktu</span><button data-act="adjust" data-delta="-60" aria-label="Kurangi satu menit">−1 mnt</button><button data-act="adjust" data-delta="60" aria-label="Tambah satu menit">+1 mnt</button></div><div class="room-meta"><span class="room-status"><i></i><span class="state">'+status(r)+'</span></span><span>Personal</span></div><div class="room-actions"><button class="display-btn" data-act="display">↗ Display</button><a class="remote-btn" data-act="remote" href="remote.html?room='+encodeURIComponent(r.id)+'" target="_blank" rel="noopener">⌁ Remote</a><button class="qr-btn" data-act="access">🔗 Akses</button><button class="qr-btn" data-act="revoke">Cabut link</button><button class="control-btn" data-act="toggle">'+(r.status==="running"?"Jeda Ⅱ":r.status==="paused"?"Lanjut ▶":"Mulai ▶")+'</button><button class="control-btn" data-act="reset">Reset ↺</button></div></article>').join("");
 $("statRooms").textContent=rooms.length;$("navCount").textContent=rooms.length;$("statRunning").textContent=rooms.filter(r=>r.status==="running").length;filter();
}
function filter(){const q=$("searchRooms").value.trim().toLowerCase(),activity=$("activityFilter").value;let shown=0;document.querySelectorAll(".room-card").forEach(c=>{const r=rooms.find(x=>x.id===c.dataset.id);c.hidden=!c.dataset.name.toLowerCase().includes(q)||(activity==="__none"?!!r?.activityId:activity? r?.activityId!==activity:false)||(readyOnly&&r?.status!=="ready");if(!c.hidden)shown++});$("emptyState").hidden=shown>0}
$("roomGrid").addEventListener("click",async e=>{const b=e.target.closest("[data-act]");if(!b)return;const card=b.closest(".room-card"),r=rooms.find(x=>x.id===card.dataset.id);if(!r)return;const a=b.dataset.act;
 if(a==="edit"){editingId=r.id;$("modalTitle").textContent="Edit ruang timer.";$("roomName").value=r.name;$("roomDuration").value=r.duration;$("roomColor").value=r.color||"mint-bg";$("roomActivity").value=r.activityId||"";$("roomForm").querySelector('button[type="submit"]').innerHTML='Simpan perubahan <span>→</span>';$("createModal").querySelector(".eyebrow").textContent="EDIT TIMER ROOM";$("createModal").querySelector(".create-modal>p").textContent="Perbarui nama atau durasi ruang timer Anda." ;open();return}
 if(a==="operators"){operatorRoomId=r.id;$("operatorRoomLabel").textContent="Ruang: "+r.name;$("operatorEmail").value="";$("operatorRole").value="operator";operatorModal.classList.add("open");operatorModal.setAttribute("aria-hidden","false");await loadOperators(r.id);return}
 if(a==="display"){const tab=window.open("about:blank","_blank");if(!tab){toast("Izinkan pop-up untuk membuka Display.");return}try{const tokens=await stableTokens(r.id);tab.location=location.origin+"/display.html?token="+encodeURIComponent(tokens.displayToken)}catch(error){tab.close();console.error(error);toast("Gagal membuat link Display. Periksa migrasi SQL.")}return}
 if(a==="remote"){const tab=window.open("about:blank","_blank");if(!tab){toast("Izinkan pop-up untuk membuka Remote.");return}try{const tokens=await stableTokens(r.id);tab.location=location.origin+"/remote.html?token="+encodeURIComponent(tokens.remoteToken)}catch(error){tab.close();console.error(error);toast("Gagal membuat link Remote. Pastikan migrasi SQL token akses sudah dijalankan.")}return}
 if(a==="access"){let tokens;try{tokens=await stableTokens(r.id)}catch(error){console.error(error);toast("Gagal membuat link akses. Jalankan migrasi SQL terbaru terlebih dahulu.");return}const displayToken=tokens.displayToken,remoteToken=tokens.remoteToken;const displayUrl=location.origin+"/display.html?token="+encodeURIComponent(displayToken),remoteUrl=location.origin+"/remote.html?token="+encodeURIComponent(remoteToken);$("qrRoomName").textContent="Remote akses tanpa login: "+r.name;$("qrUrl").textContent=remoteUrl;$("qrCode").innerHTML="";$("qrModal").classList.add("open");$("qrModal").setAttribute("aria-hidden","false");if(window.QRCode){new QRCode($("qrCode"),{text:remoteUrl,width:320,height:320,colorDark:"#000000",colorLight:"#ffffff",correctLevel:QRCode.CorrectLevel.M})}else{$("qrCode").textContent="QR belum termuat. Salin tautan di bawah."}window.prompt("Salin LINK DISPLAY (publik, hanya menampilkan timer):",displayUrl);window.prompt("Salin LINK REMOTE (dapat mengontrol timer):",remoteUrl);return}
 if(a==="revoke"){if(!confirm("Cabut link Display dan Remote untuk ruang "+r.name+"? Link lama langsung tidak berlaku."))return;const {error}=await sb.rpc("revoke_timer_room_access",{p_room_id:r.id});if(error){console.error(error);toast("Gagal mencabut link. Pastikan migrasi SQL telah dijalankan.");return}localStorage.removeItem(accessKey(r.id));toast("Link Display dan Remote telah dicabut.");return}
 if(a==="delete"){if(!confirm('Hapus ruang "'+r.name+'"?'))return;rooms=rooms.filter(x=>x.id!==r.id);cache();render();await removeRemote(r.id);toast("Ruang timer dihapus.");return}
 if(a==="adjust"){const next=Math.max(0,left(r)+Number(b.dataset.delta||0));r.remaining=next;if(r.status==="running"){if(next===0){r.status="finished";r.endsAt=null}else{r.endsAt=new Date(Date.now()+next*1000).toISOString()}}else if(r.status==="finished"&&next>0){r.status="paused";r.endsAt=null}render();await persist(r);toast(Number(b.dataset.delta)>0?"Waktu ditambah 1 menit.":"Waktu dikurangi 1 menit.");return}
 if(a==="reset"){r.status="ready";r.remaining=r.duration*60;r.endsAt=null}
 else if(a==="toggle"){if(r.status==="running"){r.remaining=left(r);r.status="paused";r.endsAt=null}else{if(left(r)<=0){r.remaining=r.duration*60}r.status="running";r.endsAt=new Date(Date.now()+r.remaining*1000).toISOString()}}
 render();await persist(r);toast(a==="reset"?"Timer direset.":r.status==="running"?"Timer berjalan.":"Timer dijeda.");
});
setInterval(()=>{let changed=[];rooms.forEach(r=>{if(r.status==="running"&&left(r)===0){r.status="finished";r.remaining=0;r.endsAt=null;changed.push(r)}});if(changed.length){cache();changed.forEach(persist)}document.querySelectorAll(".room-card").forEach(c=>{const r=rooms.find(x=>x.id===c.dataset.id);if(!r)return;c.querySelector(".clock").textContent=fmt(left(r));c.querySelector(".state").textContent=status(r);c.querySelector('[data-act="toggle"]').textContent=r.status==="running"?"Jeda Ⅱ":r.status==="paused"?"Lanjut ▶":"Mulai ▶"});$("statRunning").textContent=rooms.filter(r=>r.status==="running").length},250);
let editingId=null;const back=$("createModal"),open=()=>{back.classList.add("open");back.setAttribute("aria-hidden","false");setTimeout(()=>$("roomName").focus(),100)},close=()=>{back.classList.remove("open");back.setAttribute("aria-hidden","true")},resetModal=()=>{editingId=null;$("modalTitle").textContent="Buat ruang timer.";$("roomForm").querySelector('button[type="submit"]').innerHTML='Buat ruang <span>→</span>';back.querySelector(".eyebrow").textContent="NEW TIMER ROOM";back.querySelector(".create-modal>p").textContent="Mulai dengan nama sesi dan durasi yang Anda butuhkan.";};
$("createRoom").addEventListener("click",()=>{resetModal();$("roomForm").reset();$("roomDuration").value=10;open()});$("closeModal").addEventListener("click",()=>{close();resetModal()});$("cancelCreate").addEventListener("click",()=>{close();resetModal()});back.addEventListener("click",e=>{if(e.target===back){close();resetModal()}});document.addEventListener("keydown",e=>{if(e.key==="Escape")close()});
$("roomForm").addEventListener("submit",async e=>{e.preventDefault();const name=$("roomName").value.trim(),duration=Math.min(180,Math.max(1,Math.round(Number($("roomDuration").value)||1))),color=$("roomColor").value,activityId=$("roomActivity").value||null;if(!name)return;if(editingId){const r=rooms.find(x=>x.id===editingId);if(!r)return;r.name=name;r.duration=duration;r.color=color;r.activityId=activityId;r.remaining=duration*60;r.status="ready";r.endsAt=null;render();close();resetModal();await persist(r);toast(dbReady?"Perubahan ruang disimpan ke Supabase.":"Perubahan ruang disimpan pada browser.");return}const r={id:crypto.randomUUID(),name,duration,remaining:duration*60,status:"ready",endsAt:null,color:color,activityId:activityId};rooms.unshift(r);render();close();resetModal();$("roomForm").reset();$("roomDuration").value=10;await persist(r);toast(dbReady?"Timer room dibuat dan disimpan ke Supabase.":"Timer room dibuat pada browser.")});
$("searchRooms").addEventListener("input",filter);$("activityFilter").addEventListener("change",filter);$("activityList").addEventListener("click",e=>{const b=e.target.closest("[data-activity]");if(b){$("activityFilter").value=b.dataset.activity;filter();$("rooms").scrollIntoView({behavior:"smooth"})}});let readyOnly=false;$("filterBtn").addEventListener("click",()=>{readyOnly=!readyOnly;$("filterBtn").textContent=readyOnly?"Status: Siap ⌄":"Semua ruang⌄";filter()});
let activityModal=$("activityModal"),activityOpen=()=>{activityModal.classList.add("open");activityModal.setAttribute("aria-hidden","false");setTimeout(()=>$("activityName").focus(),100)},activityClose=()=>{activityModal.classList.remove("open");activityModal.setAttribute("aria-hidden","true")};
$("createActivity").addEventListener("click",activityOpen);$("closeActivityModal").addEventListener("click",activityClose);$("cancelActivity").addEventListener("click",activityClose);activityModal.addEventListener("click",e=>{if(e.target===activityModal)activityClose()});
$("activityForm").addEventListener("submit",async e=>{e.preventDefault();const name=$("activityName").value.trim(),description=$("activityDescription").value.trim();if(!name||!dbReady){toast("Aktivitas memerlukan koneksi database.");return}const {data,error}=await sb.from("activities").insert({owner_id:uid,name,description}).select("*").single();if(error){console.error(error);toast("Aktivitas gagal dibuat: "+error.message);return}activities.unshift(data);renderActivities();$("activityFilter").value=data.id;filter();$("activityForm").reset();activityClose();toast("Aktivitas berhasil dibuat.");});
const qrModal=$("qrModal");$("closeQr").addEventListener("click",()=>{qrModal.classList.remove("open");qrModal.setAttribute("aria-hidden","true")});qrModal.addEventListener("click",e=>{if(e.target===qrModal){qrModal.classList.remove("open");qrModal.setAttribute("aria-hidden","true")}});$("copyQrUrl").addEventListener("click",async()=>{const url=$("qrUrl").textContent;try{await navigator.clipboard.writeText(url);toast("Tautan Remote disalin.")}catch(e){toast("Salin tautan secara manual dari teks di bawah QR.")}});
let operatorRoomId=null;
const operatorModal=$("operatorModal");
async function loadOperators(roomId){
 const box=$("operatorMembers");box.innerHTML="<p>Memuat daftar akses…</p>";
 const {data,error}=await sb.from("timer_room_members").select("id,member_user_id,role,created_at").eq("owner_id",uid).eq("room_id",roomId).order("created_at",{ascending:true});
 if(error){console.error(error);box.innerHTML='<p class="operator-error">Gagal memuat: '+esc(error.message)+'</p>';return}
 if(!data?.length){box.innerHTML="<p>Belum ada operator atau viewer yang ditambahkan.</p>";return}
 box.innerHTML=data.map(m=>'<div class="operator-member"><div><strong>'+esc(m.member_user_id)+'</strong><small>'+esc(m.role==="operator"?"Operator":"Viewer")+'</small></div><button type="button" data-member-revoke="'+esc(m.member_user_id)+'">Cabut</button></div>').join("");
}
const closeOperatorModal=()=>{operatorModal.classList.remove("open");operatorModal.setAttribute("aria-hidden","true");operatorRoomId=null};
$("closeOperator").addEventListener("click",closeOperatorModal);
operatorModal.addEventListener("click",e=>{if(e.target===operatorModal)closeOperatorModal()});
$("operatorForm").addEventListener("submit",async e=>{
 e.preventDefault();if(!operatorRoomId)return;
 const email=$("operatorEmail").value.trim().toLowerCase(),role=$("operatorRole").value;
 const submit=$("operatorForm").querySelector('button[type="submit"]');submit.disabled=true;
 const {error}=await sb.rpc("grant_timer_room_access",{p_room_id:operatorRoomId,p_email:email,p_role:role});
 submit.disabled=false;
 if(error){console.error(error);toast("Gagal memberi akses: "+error.message);return}
 toast("Akses "+role+" berhasil diberikan.");$("operatorEmail").value="";await loadOperators(operatorRoomId);
});
$("operatorMembers").addEventListener("click",async e=>{
 const b=e.target.closest("[data-member-revoke]");if(!b||!operatorRoomId)return;
 const memberId=b.dataset.memberRevoke;if(!confirm("Cabut akses pengguna ini dari ruang timer?"))return;
 const {data,error}=await sb.rpc("revoke_timer_room_access_for_member",{p_room_id:operatorRoomId,p_member_user_id:memberId});
 if(error||!data){console.error(error);toast("Gagal mencabut akses"+(error?": "+error.message:"."));return}
 toast("Akses pengguna dicabut.");await loadOperators(operatorRoomId);
});
document.querySelectorAll("[data-toast]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();toast(b.dataset.toast)}));
sb.auth.getSession().then(async({data,error})=>{if(error||!data.session){location.replace("index.html");return}const u=data.session.user;uid=u.id;const n=u.user_metadata?.full_name||u.email||"Pengguna",p=document.querySelector(".profile-text");if(p){p.querySelector("strong").textContent=n;p.querySelector("small").textContent=u.email||"Akun aktif"}const av=document.querySelector(".avatar");if(av)av.textContent=n.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase();const w=document.querySelector(".welcome p");if(w)w.textContent="Workspace Anda, "+n+". Kelola timer dan siapkan sesi acara berikutnya.";
const {data:actRows,error:actError}=await sb.from("activities").select("*").eq("owner_id",uid).order("created_at",{ascending:true});if(actError){console.error("Activities load:",actError);toast("Gagal memuat aktivitas: "+actError.message)}else activities=actRows||[];
const {data:rows,error:loadError}=await sb.from("timer_rooms").select("*").eq("owner_id",uid).order("created_at",{ascending:true});
if(loadError){console.error("Supabase load:",loadError);const local=localStorage.getItem(key());rooms=local?JSON.parse(local):[];toast("Database belum siap. Periksa konfigurasi tabel/RLS Supabase.");render();return}
dbReady=true;const badge=document.querySelector(".status-value"),note=document.querySelector(".stat-highlight small");if(badge)badge.textContent="Terhubung";if(note)note.textContent="Data tersimpan di Supabase";
rooms=(rows||[]).map(fromRow);
if(!rooms.length){rooms=[{id:crypto.randomUUID(),name:"Presentasi Utama",duration:15,remaining:900,status:"ready",endsAt:null,color:"mint-bg"},{id:crypto.randomUUID(),name:"Sesi Tanya Jawab",duration:5,remaining:300,status:"ready",endsAt:null,color:"purple-bg"}];const {error:seedError}=await sb.from("timer_rooms").insert(rooms.map(toRow));if(seedError){console.error(seedError);toast("Gagal membuat ruang awal: "+seedError.message)}}
cache();render();
activityChannel=sb.channel("timer-activities-"+uid).on("postgres_changes",{event:"*",schema:"public",table:"activities",filter:"owner_id=eq."+uid},payload=>{if(payload.eventType==="DELETE")activities=activities.filter(a=>a.id!==payload.old.id);else if(payload.new?.owner_id===uid){const i=activities.findIndex(a=>a.id===payload.new.id);if(i>=0)activities[i]=payload.new;else activities.push(payload.new)}renderActivities();filter()}).subscribe();
channel=sb.channel("timer-rooms-"+uid).on("postgres_changes",{event:"*",schema:"public",table:"timer_rooms",filter:"owner_id=eq."+uid},payload=>{if(payload.eventType==="DELETE"){rooms=rooms.filter(r=>r.id!==payload.old.id)}else if(payload.new?.owner_id===uid){const updated=fromRow(payload.new),i=rooms.findIndex(r=>r.id===updated.id);if(i>=0)rooms[i]=updated;else rooms.push(updated)}cache();render()}).subscribe();
}).catch(e=>{console.error(e);toast("Tidak dapat memuat akun. Muat ulang halaman.")});
sb.auth.onAuthStateChange((ev,s)=>{if(ev==="SIGNED_OUT"||!s)location.replace("index.html")});
document.querySelector(".profile-menu").addEventListener("click",async()=>{const{error}=await sb.auth.signOut();if(error)toast(error.message);else location.replace("index.html")});
window.addEventListener("storage",e=>{if(uid&&e.key===key()&&e.newValue){rooms=JSON.parse(e.newValue);render()}});
})();