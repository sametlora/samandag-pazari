import {createClient} from "npm:@supabase/supabase-js@2.49.4";
import {Buffer} from "node:buffer";
import {createECDH} from "node:crypto";
import webpush from "npm:web-push@3.6.7";
Deno.serve(async req=>{
 const headers={"Access-Control-Allow-Origin":"https://samandagpazari.com","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return reply({error:"method"},405);
 try{
 const url=Deno.env.get("SUPABASE_URL")!, key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return reply({error:"unauthorized"},401);
 const client=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
 const {data:{user},error}=await client.auth.getUser(auth.slice(7));
 if(error||!user)return reply({error:"unauthorized"},401);
 const check=await client.rpc("admin_is_authorized");
 if(check.error||check.data!==true)return reply({error:"forbidden"},403);
 const privateKey=Deno.env.get("VAPID_PRIVATE_KEY")!;
 const ecdh=createECDH("prime256v1");ecdh.setPrivateKey(Buffer.from(privateKey,"base64url"));
 const publicKey=ecdh.getPublicKey().toString("base64url");
 const body=await req.json().catch(()=>({}));
 if(body.action==="public-key")return reply({publicKey});
 const db=createClient(url,key,{auth:{persistSession:false}});
 const devices=await db.from("push_subscriptions").select("endpoint,subscription").eq("user_id",user.id).eq("active",true).limit(5);
 if(devices.error)return reply({error:"device lookup"},500);
 if(!devices.data?.length)return reply({error:"Telefon kaydı bulunamadı"},404);
 const limit=await db.rpc("claim_push_send",{p_user_id:user.id});
 if(limit.error||!limit.data)return reply({error:"rate limit"},429);
 webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!,publicKey,privateKey);
 let sent=0;
 for(const d of devices.data){
 try{
 const u=new URL(d.endpoint),h=u.hostname;
 if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash||!(h==="fcm.googleapis.com"||h==="updates.push.services.mozilla.com"||h==="web.push.apple.com"||h.endsWith(".push.apple.com")||h==="notify.windows.com"||h.endsWith(".notify.windows.com"))||d.subscription?.endpoint!==d.endpoint)continue;
 await webpush.sendNotification(d.subscription,JSON.stringify({title:"Samandağ Pazarı — Yönetici",body:"Deneme bildirimi",url:"https://samandagpazari.com/"}),{TTL:60,timeout:5000});sent++;
 }catch{ /* No subscription secrets in logs. */ }
 }
 return reply({sent,success:sent>0},sent?200:502);
 }catch{return reply({error:"Bildirim gönderilemedi"},500);}
});