(()=>{
const $=id=>document.getElementById(id);
let uid,rooms=[],toastT,dbReady=false,channel;
const sb=window.supabase.createClient("https://icuusxgmzboneqlpiopv.supabase.co","sb_publishable_73AJ7MGX0Vdeq5hxn8zApw_hNJF0Fgq");
const toast=s=>{const t=$("toast");t.textContent=s;t.classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("show"),2600)};
const fmt=n=>{n=Math.max(0,Math.ceil(n));return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")};
const left=r=>r.status==="running"?Math.max(0,Math.ceil((new Date(r.endsAt).getTime()-Date.now())/1000)):Math.max(0,r.remaining);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const status=r=>r.status==="running"?"Sedang berjalan":r.status==="paused"?"Dijeda":r.status==="finished"||left(r)===0?"Waktu habis":"Siap digunakan";
const key=()=>"timerstudio.rooms."+uid;
const toRow=r=>({id:r.id,owner_id:uid,name:r.name,duration_seconds:r.duration*60,remaining_seconds:left(r),status:r.status,ends_at:r.endsAt,color:r.color,updated_at:new Date().toISOString()});
const fromRow=r=>({id:r.id,name:r.name,duration:Math.round(r.duration_seconds/60),remaining:r.remaining_seconds,status:r.status,endsAt:r.ends_at,color:r.color||"mint-bg"});
const cache=()=>{try{localStorage.setItem(key(),JSON.stringify(rooms))}catch(e){}};
async function persist(r){cache();if(!dbReady)return;const {error}=await sb.from("timer_rooms").upsert(toRow(r));if(error){console.error("Supabase room save:",error);toast("Perubahan tersimpan lokal, tetapi sinkronisasi gagal: "+error.message)}}
async function removeRemote(id){if(!dbReady)return;const {error}=await sb.from("timer_rooms").delete().eq("id",id).eq("owner_id",uid);if(error){console.error(error);toast("Ruang dihapus lokal, sinkronisasi server gagal.")}}
function render(){
 $("roomGrid").innerHTML=rooms.map(r=>'<article class="room-card" data-id="'+esc(r.id)+'" data-name="'+esc(r.name)+'"><div class="room-top"><span class="room-icon '+esc(r.color)+'">◷</span><button class="dots" data-act="delete" aria-label="Hapus ruang">···</button></div><div class="room-name">'+esc(r.name)+'</div><p class="room-desc">Timer untuk sesi Anda.</p><div class="room-time"><strong class="clock">'+fmt(left(r))+'</strong><span>'+r.duration+' menit</span></div><div class="room-meta"><span class="room-status"><i></i><span class="state">'+status(r)+'</span></span><span>Personal</span></div><div class="room-actions"><button class="display-btn" data-act="display">↗ Display</button><button class="control-btn" data-act="toggle">'+(r.status==="running"?"Jeda Ⅱ":r.status==="paused"?"Lanjut ▶":"Mulai ▶")+'</button><button class="control-btn" data-act="reset">Reset ↺</button></div></article>').join("");
 $("statRooms").textContent=rooms.length;$("navCount").textContent=rooms.length;$("statRunning").textContent=rooms.filter(r=>r.status==="running").length;filter();
}
function filter(){const q=$("searchRooms").value.trim().toLowerCase();let shown=0;document.querySelectorAll(".room-card").forEach(c=>{c.hidden=!c.dataset.name.toLowerCase().includes(q);if(!c.hidden)shown++});$("emptyState").hidden=shown>0}
$("roomGrid").addEventListener("click",async e=>{const b=e.target.closest("[data-act]");if(!b)return;const card=b.closest(".room-card"),r=rooms.find(x=>x.id===card.dataset.id);if(!r)return;const a=b.dataset.act;
 if(a==="display"){window.open("display.html?room="+encodeURIComponent(r.id),"_blank","noopener");return}
 if(a==="delete"){if(!confirm('Hapus ruang "'+r.name+'"?'))return;rooms=rooms.filter(x=>x.id!==r.id);cache();render();await removeRemote(r.id);toast("Ruang timer dihapus.");return}
 if(a==="reset"){r.status="ready";r.remaining=r.duration*60;r.endsAt=null}
 else if(a==="toggle"){if(r.status==="running"){r.remaining=left(r);r.status="paused";r.endsAt=null}else{if(left(r)<=0){r.remaining=r.duration*60}r.status="running";r.endsAt=new Date(Date.now()+r.remaining*1000).toISOString()}}
 render();await persist(r);toast(a==="reset"?"Timer direset.":r.status==="running"?"Timer berjalan.":"Timer dijeda.");
});
setInterval(()=>{let changed=[];rooms.forEach(r=>{if(r.status==="running"&&left(r)===0){r.status="finished";r.remaining=0;r.endsAt=null;changed.push(r)}});if(changed.length){cache();changed.forEach(persist)}document.querySelectorAll(".room-card").forEach(c=>{const r=rooms.find(x=>x.id===c.dataset.id);if(!r)return;c.querySelector(".clock").textContent=fmt(left(r));c.querySelector(".state").textContent=status(r);c.querySelector('[data-act="toggle"]').textContent=r.status==="running"?"Jeda Ⅱ":r.status==="paused"?"Lanjut ▶":"Mulai ▶"});$("statRunning").textContent=rooms.filter(r=>r.status==="running").length},250);
const back=$("createModal"),open=()=>{back.classList.add("open");back.setAttribute("aria-hidden","false");setTimeout(()=>$("roomName").focus(),100)},close=()=>{back.classList.remove("open");back.setAttribute("aria-hidden","true")};
$("createRoom").addEventListener("click",open);$("closeModal").addEventListener("click",close);$("cancelCreate").addEventListener("click",close);back.addEventListener("click",e=>{if(e.target===back)close()});document.addEventListener("keydown",e=>{if(e.key==="Escape")close()});
$("roomForm").addEventListener("submit",async e=>{e.preventDefault();const name=$("roomName").value.trim(),duration=Math.min(180,Math.max(1,Math.round(Number($("roomDuration").value)||1)));if(!name)return;const r={id:crypto.randomUUID(),name,duration,remaining:duration*60,status:"ready",endsAt:null,color:rooms.length%2?"purple-bg":"mint-bg"};rooms.unshift(r);render();close();$("roomForm").reset();$("roomDuration").value=10;await persist(r);toast(dbReady?"Timer room dibuat dan disimpan ke Supabase.":"Timer room dibuat pada browser.")});
$("searchRooms").addEventListener("input",filter);let readyOnly=false;$("filterBtn").addEventListener("click",()=>{readyOnly=!readyOnly;$("filterBtn").textContent=readyOnly?"Status: Siap ⌄":"Semua ruang⌄";document.querySelectorAll(".room-card").forEach(c=>{const r=rooms.find(x=>x.id===c.dataset.id);c.hidden=(readyOnly&&r.status!=="ready")||!c.dataset.name.toLowerCase().includes($("searchRooms").value.trim().toLowerCase())})});
document.querySelectorAll("[data-toast]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();toast(b.dataset.toast)}));
sb.auth.getSession().then(async({data,error})=>{if(error||!data.session){location.replace("index.html");return}const u=data.session.user;uid=u.id;const n=u.user_metadata?.full_name||u.email||"Pengguna",p=document.querySelector(".profile-text");if(p){p.querySelector("strong").textContent=n;p.querySelector("small").textContent=u.email||"Akun aktif"}const av=document.querySelector(".avatar");if(av)av.textContent=n.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase();const w=document.querySelector(".welcome p");if(w)w.textContent="Workspace Anda, "+n+". Kelola timer dan siapkan sesi acara berikutnya.";
const {data:rows,error:loadError}=await sb.from("timer_rooms").select("*").eq("owner_id",uid).order("created_at",{ascending:true});
if(loadError){console.error("Supabase load:",loadError);const local=localStorage.getItem(key());rooms=local?JSON.parse(local):[];toast("Database belum siap. Periksa konfigurasi tabel/RLS Supabase.");render();return}
dbReady=true;const badge=document.querySelector(".status-value"),note=document.querySelector(".stat-highlight small");if(badge)badge.textContent="Terhubung";if(note)note.textContent="Data tersimpan di Supabase";
rooms=(rows||[]).map(fromRow);
if(!rooms.length){rooms=[{id:crypto.randomUUID(),name:"Presentasi Utama",duration:15,remaining:900,status:"ready",endsAt:null,color:"mint-bg"},{id:crypto.randomUUID(),name:"Sesi Tanya Jawab",duration:5,remaining:300,status:"ready",endsAt:null,color:"purple-bg"}];const {error:seedError}=await sb.from("timer_rooms").insert(rooms.map(toRow));if(seedError){console.error(seedError);toast("Gagal membuat ruang awal: "+seedError.message)}}
cache();render();
channel=sb.channel("timer-rooms-"+uid).on("postgres_changes",{event:"*",schema:"public",table:"timer_rooms",filter:"owner_id=eq."+uid},payload=>{if(payload.eventType==="DELETE"){rooms=rooms.filter(r=>r.id!==payload.old.id)}else if(payload.new?.owner_id===uid){const updated=fromRow(payload.new),i=rooms.findIndex(r=>r.id===updated.id);if(i>=0)rooms[i]=updated;else rooms.push(updated)}cache();render()}).subscribe();
}).catch(e=>{console.error(e);toast("Tidak dapat memuat akun. Muat ulang halaman.")});
sb.auth.onAuthStateChange((ev,s)=>{if(ev==="SIGNED_OUT"||!s)location.replace("index.html")});
document.querySelector(".profile-menu").addEventListener("click",async()=>{const{error}=await sb.auth.signOut();if(error)toast(error.message);else location.replace("index.html")});
window.addEventListener("storage",e=>{if(uid&&e.key===key()&&e.newValue){rooms=JSON.parse(e.newValue);render()}});
})();