/* Editor visual de Isrraj.com 2.0. Se integra al admin.html existente y respeta Supabase Auth/RLS. */
(()=> {
const SUPABASE_URL="https://iakssukbzelvaidoplyd.supabase.co";
const SUPABASE_KEY="sb_publishable_55jp8NepnFmyF4hOPI3dRQ_Ihgad2M7";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let busy=false;
async function openEditor(){
 const {data:{session}}=await db.auth.getSession();
 if(!session){alert("Inicia sesión como administrador.");return}
 const {data:profile,error}=await db.from("profiles").select("role").eq("id",session.user.id).single();
 if(error||profile?.role!=="admin"){alert("No tienes permisos de administrador.");return}
 const {data,error:settingsError}=await db.from("site_settings").select("value").eq("key","v2_theme").maybeSingle();
 if(settingsError){alert("No se pudo leer la configuración: "+settingsError.message);return}
 const v=data?.value||{};
 $("content").innerHTML=`<div class="panel"><div class="sectionhead"><div><h2>Editor visual</h2><p class="muted">Personaliza los colores y el mensaje principal de la portada.</p></div><span class="tag published">Conectado a Supabase</span></div><form id="v2ThemeForm"><div class="cards">
 <article class="item"><h3>Identidad visual</h3>
 <div class="field"><label>Turquesa</label><input name="cyan" type="color" value="${esc(v.cyan||"#57e2d2")}"></div>
 <div class="field"><label>Violeta</label><input name="violet" type="color" value="${esc(v.violet||"#a58bff")}"></div>
 <div class="field"><label>Rosa</label><input name="pink" type="color" value="${esc(v.pink||"#ff75b8")}"></div>
 </article><article class="item"><h3>Portada pública</h3>
 <div class="field"><label>Título principal</label><textarea name="title" maxlength="100">${esc(v.title||"Tu mundo.\\nTu comunidad.")}</textarea></div>
 <div class="field"><label>Descripción</label><textarea name="subtitle" maxlength="240">${esc(v.subtitle||"Descubre juegos, novedades, videos y publicaciones de la comunidad Isrraj.com.")}</textarea></div>
 </article></div><div class="actions"><button type="submit">Guardar cambios</button><button type="button" class="secondary" onclick="loadTab('dashboard')">Volver al resumen</button></div><p class="muted small">Los cambios afectan los colores y textos de la portada integrada. El editor avanzado de código todavía no está habilitado.</p><div id="v2ThemeMsg" class="msg" role="status"></div></form></div>`;
 $("v2ThemeForm").onsubmit=async e=>{
  e.preventDefault();if(busy)return;busy=true;
  const value=Object.fromEntries(new FormData(e.currentTarget).entries());
  const {error}=await db.from("site_settings").upsert({key:"v2_theme",value,updated_at:new Date().toISOString()},{onConflict:"key"});
  $("v2ThemeMsg").textContent=error?"No se pudo guardar: "+error.message:"Cambios guardados. Recarga la portada para verlos.";
  busy=false;
 };
}
function inject(){
 const nav=$("nav");if(!nav||nav.querySelector("[data-v2-editor]"))return;
 const b=document.createElement("button");b.type="button";b.textContent="Editor visual";b.dataset.v2Editor="1";b.addEventListener("click",openEditor);nav.appendChild(b);
}
function start(){inject();const nav=$("nav");if(nav)new MutationObserver(inject).observe(nav,{childList:true});}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
setTimeout(start,700);
})();
